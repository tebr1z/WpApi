const nodemailer = require('nodemailer');
const dns = require('node:dns').promises;
const crypto = require('node:crypto');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/AppError');

function normalizeSmtpPassword(raw) {
  const pass = String(raw || '').trim();
  if (!pass) return null;
  // Google app password is often shown as 4-char groups with spaces.
  if (/^([a-zA-Z0-9]{4}\s+){3}[a-zA-Z0-9]{4}$/.test(pass)) {
    return pass.replace(/\s+/g, '');
  }
  return pass;
}

function toPublic(setting) {
  if (!setting) {
    return {
      enabled: true,
      host: '',
      port: 587,
      secure: false,
      user: '',
      fromName: '',
      fromEmail: '',
      hasPassword: false
    };
  }
  return {
    enabled: Boolean(setting.enabled),
    host: setting.host || '',
    port: setting.port || 587,
    secure: Boolean(setting.secure),
    user: setting.user || '',
    fromName: setting.fromName || '',
    fromEmail: setting.fromEmail || '',
    hasPassword: Boolean(setting.pass)
  };
}

function normalizePayload(payload = {}) {
  const out = {};
  if (payload.enabled !== undefined) out.enabled = Boolean(payload.enabled);
  if (payload.host !== undefined) out.host = String(payload.host || '').trim() || null;
  if (payload.port !== undefined) out.port = Number(payload.port) || null;
  if (payload.secure !== undefined) out.secure = Boolean(payload.secure);
  if (payload.user !== undefined) out.user = String(payload.user || '').trim() || null;
  if (payload.fromName !== undefined) out.fromName = String(payload.fromName || '').trim() || null;
  if (payload.fromEmail !== undefined) out.fromEmail = String(payload.fromEmail || '').trim() || null;
  return out;
}

async function getMailSetting(ownerUserId) {
  return prisma.mailSetting.findUnique({ where: { ownerUserId } });
}

async function updateMailSetting(ownerUserId, payload = {}) {
  const existing = await getMailSetting(ownerUserId);
  const data = normalizePayload(payload);
  if (payload.pass !== undefined) {
    data.pass = normalizeSmtpPassword(payload.pass);
  } else if (existing) {
    data.pass = existing.pass;
  }
  const row = await prisma.mailSetting.upsert({
    where: { ownerUserId },
    create: { id: crypto.randomUUID(), ownerUserId, ...data },
    update: data
  });
  return row;
}

function requireConfigured(setting) {
  if (!setting || !setting.enabled) {
    throw new AppError('SMTP aktiv deyil', 400);
  }
  const required = [
    ['host', setting.host],
    ['port', setting.port],
    ['user', setting.user],
    ['pass', setting.pass],
    ['fromEmail', setting.fromEmail]
  ];
  for (const [name, value] of required) {
    if (!value) throw new AppError(`SMTP ayarında ${name} boşdur`, 400);
  }
}

function createTransport(setting) {
  return nodemailer.createTransport({
    host: setting.host,
    port: Number(setting.port),
    secure: Boolean(setting.secure),
    auth: {
      user: setting.user,
      pass: setting.pass
    }
  });
}

function createTransportWithOverrides(setting, overrides = {}) {
  const secure = overrides.secure ?? Boolean(setting.secure);
  const port = Number(overrides.port ?? setting.port);
  const host = overrides.host ?? setting.host;
  const servername = overrides.servername ?? setting.host;
  return nodemailer.createTransport({
    host,
    port,
    secure,
    // 587 + secure=false is the usual STARTTLS flow.
    requireTLS: !secure,
    auth: {
      user: setting.user,
      pass: setting.pass
    },
    tls: {
      servername
    }
  });
}

function isWrongVersionError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return msg.includes('wrong version number');
}

function isIpv6Unreachable(err) {
  const msg = String(err?.message || '').toLowerCase();
  const addr = String(err?.address || '');
  return (
    err?.code === 'ESOCKET' &&
    msg.includes('eneturnreach') &&
    addr.includes(':')
  );
}

async function withSmtpFallbacks(setting, runner) {
  const base = createTransportWithOverrides(setting);
  try {
    return await runner(base);
  } catch (err) {
    // Common misconfig: secure=true on port 587.
    if (isWrongVersionError(err) && Number(setting.port) === 587 && setting.secure) {
      const retry = createTransportWithOverrides(setting, { secure: false });
      return runner(retry);
    }

    // Network stack with no IPv6 route: retry via IPv4.
    if (isIpv6Unreachable(err)) {
      try {
        const ips = await dns.resolve4(setting.host);
        if (ips && ips.length > 0) {
          const retry = createTransportWithOverrides(setting, {
            host: ips[0],
            servername: setting.host
          });
          return runner(retry);
        }
      } catch (_) {
        // ignore and throw original error below
      }
    }
    throw err;
  }
}

async function verifyMailSetting(setting) {
  requireConfigured(setting);
  try {
    await withSmtpFallbacks(setting, (transport) => transport.verify());
  } catch (err) {
    if (isWrongVersionError(err)) {
      throw new AppError('SMTP TLS xətası: 587 üçün secure söndürün (STARTTLS) və ya 465+secure istifadə edin.', 400);
    }
    if (isIpv6Unreachable(err)) {
      throw new AppError('SMTP IPv6 bağlantısı mümkün deyil. Şəbəkədə IPv6 açın və ya serverdə IPv4 marşrutu istifadə edin.', 400);
    }
    throw err;
  }
}

async function sendTestEmail(setting, toEmail) {
  requireConfigured(setting);
  const from = setting.fromName ? `${setting.fromName} <${setting.fromEmail}>` : setting.fromEmail;
  try {
    await withSmtpFallbacks(setting, (transport) =>
      transport.sendMail({
        from,
        to: toEmail,
        subject: 'SMTP test message',
        text: 'SMTP settings are working.',
        html: '<b>SMTP settings are working.</b>'
      })
    );
  } catch (err) {
    if (isWrongVersionError(err)) {
      throw new AppError('SMTP TLS xətası: 587 üçün secure söndürün (STARTTLS) və ya 465+secure istifadə edin.', 400);
    }
    if (isIpv6Unreachable(err)) {
      throw new AppError('SMTP IPv6 bağlantısı mümkün deyil. Şəbəkədə IPv6 açın və ya serverdə IPv4 marşrutu istifadə edin.', 400);
    }
    throw err;
  }
}

async function sendEmail(setting, payload) {
  requireConfigured(setting);
  const from = setting.fromName ? `${setting.fromName} <${setting.fromEmail}>` : setting.fromEmail;
  const text = String(payload.text || '').trim();
  const html = payload.html || undefined;
  try {
    await withSmtpFallbacks(setting, (transport) =>
      transport.sendMail({
        from,
        to: payload.toEmail,
        subject: payload.subject,
        text,
        ...(html ? { html } : {})
      })
    );
  } catch (err) {
    if (isWrongVersionError(err)) {
      throw new AppError('SMTP TLS xətası: 587 üçün secure söndürün (STARTTLS) və ya 465+secure istifadə edin.', 400);
    }
    if (isIpv6Unreachable(err)) {
      throw new AppError('SMTP IPv6 bağlantısı mümkün deyil. Şəbəkədə IPv6 açın və ya serverdə IPv4 marşrutu istifadə edin.', 400);
    }
    throw err;
  }
}

module.exports = {
  toPublic,
  getMailSetting,
  updateMailSetting,
  verifyMailSetting,
  sendTestEmail,
  sendEmail
};
