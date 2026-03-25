const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/AppError');
const mailSettingService = require('./mailSetting.service');
const { resolveMasterAdminUser } = require('./auth.service');

const EMAIL_OTP_TTL_MS = 15 * 60 * 1000;
const EMAIL_OTP_RESEND_COOLDOWN_MS = 60 * 1000;

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Premium görünüşlü HTML şablon — cədvəl + inline stillər (Gmail / Apple Mail / çox Outlook).
 */
function buildVerificationEmailHtml({ code, recipientName }) {
  const safeName = escapeHtml(recipientName || 'İstifadəçi');
  const safeCode = escapeHtml(code);

  return `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Hesab təhlükəsizliyi</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eef2f7;padding:40px 16px;">
    <tr>
      <td align="center">
        <!-- Xarici kart -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 25px 50px -12px rgba(15,23,42,0.12);">
          <!-- Üst: brend zolağı -->
          <tr>
            <td bgcolor="#0c4a6e" style="background:linear-gradient(145deg,#0e7490 0%,#0c4a6e 45%,#082f49 100%);padding:0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:36px 40px 32px;text-align:center;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto 16px;">
                      <tr>
                        <td style="width:56px;height:56px;border-radius:16px;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.25);text-align:center;vertical-align:middle;font-size:26px;line-height:56px;color:#ffffff;font-weight:700;">W</td>
                      </tr>
                    </table>
                    <p style="margin:0 0 6px;font-size:11px;font-weight:600;letter-spacing:0.2em;text-transform:uppercase;color:rgba(255,255,255,0.75);">Hesab təhlükəsizliyi</p>
                    <h1 style="margin:0;font-size:26px;font-weight:700;color:#ffffff;letter-spacing:-0.03em;line-height:1.25;">Email ünvanınızı təsdiqləyin</h1>
                    <p style="margin:14px 0 0;font-size:15px;color:rgba(255,255,255,0.88);line-height:1.55;max-width:420px;margin-left:auto;margin-right:auto;">
                      Panelə girişinizi tamamlamaq üçün tək istifadəlik təsdiq kodu göndərilir. Bu addım hesabınızı əlavə qoruyur.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Orta: salamlama -->
          <tr>
            <td style="padding:36px 40px 8px;">
              <p style="margin:0;font-size:17px;color:#0f172a;line-height:1.6;">
                Salam, <strong style="color:#0c4a6e;font-weight:600;">${safeName}</strong>
              </p>
              <p style="margin:16px 0 0;font-size:15px;color:#64748b;line-height:1.65;">
                Aşağıdakı kodu admin panelindəki təsdiq pəncərəsinə daxil edin. Kod fərdi saxlanılmalıdır.
              </p>
            </td>
          </tr>
          <!-- Kod blok: sol aksent zolağı -->
          <tr>
            <td style="padding:8px 40px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;background:#f8fafc;">
                <tr>
                  <td width="6" bgcolor="#0d9488" style="background:linear-gradient(180deg,#14b8a6,#0d9488);font-size:0;line-height:0;">&nbsp;</td>
                  <td style="padding:28px 24px 26px;text-align:center;">
                    <p style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#94a3b8;">Təsdiq kodu</p>
                    <p style="margin:0;font-size:40px;font-weight:800;letter-spacing:0.42em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0f766e;line-height:1.1;">${safeCode}</p>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:20px auto 0;">
                      <tr>
                        <td style="height:1px;width:120px;background:linear-gradient(90deg,transparent,#cbd5e1,transparent);font-size:0;line-height:0;">&nbsp;</td>
                      </tr>
                    </table>
                    <p style="margin:16px 0 0;font-size:13px;color:#64748b;line-height:1.5;">Kodu daxil etdikdən sonra email təsdiqlənmiş sayılacaq.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Xəbərdarlıq zolağı -->
          <tr>
            <td style="padding:0 40px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#fffbeb;border:1px solid #fcd34d;border-radius:12px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                      <tr>
                        <td width="36" valign="top" style="font-size:18px;line-height:1.3;color:#b45309;">⏱</td>
                        <td valign="top">
                          <p style="margin:0;font-size:13px;color:#78350f;line-height:1.55;">
                            <strong style="color:#92400e;">Müddət:</strong> kod yalnız <strong>15 dəqiqə</strong> üçündür. Vaxt bitərsə, paneldən yenidən sorğuya göndərin.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Alt -->
          <tr>
            <td style="padding:0 40px 36px;border-top:1px solid #f1f5f9;">
              <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;line-height:1.65;text-align:center;">
                Bu əməliyyatı siz etməmisinizsə, bu məktubu nəzərə almayın — hesabınız dəyişməyəcək.
              </p>
              <p style="margin:12px 0 0;font-size:11px;color:#cbd5e1;line-height:1.5;text-align:center;">
                Avtomatik sistem məktubu · cavab tələb olunmur
              </p>
            </td>
          </tr>
        </table>
        <!-- Alt mətn (kartdan kənar) -->
        <p style="margin:24px 0 0;font-size:11px;color:#94a3b8;text-align:center;max-width:480px;line-height:1.5;">
          Təhlükəsizlik üçün kodu heç kimlə (dəstək komandası ilə belə) paylaşmayın.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildVerificationEmailText({ code, recipientName }) {
  const name = recipientName || 'İstifadəçi';
  return [
    '━━━━━━━━━━━━━━━━━━━━━━━━',
    '  Hesab təhlükəsizliyi — Panel',
    '━━━━━━━━━━━━━━━━━━━━━━━━',
    '',
    `Salam, ${name}`,
    '',
    'Email ünvanınızı təsdiqləmək üçün tək istifadəlik kod:',
    '',
    `     ${code}`,
    '',
    'Bu kodu admin panelində «Email təsdiqi» pəncərəsinə yazın.',
    'Kod 15 dəqiqə keçərlidir. Vaxt bitərsə, yenidən göndərin.',
    '',
    'Bu əməliyyatı siz etməmisinizsə, bu məktubu nəzərə almayın.',
    '',
    '— Avtomatik bildiriş'
  ].join('\n');
}

async function sendVerificationCode(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('İstifadəçi tapılmadı', 404);
  if (user.isMasterAdmin) {
    throw new AppError('Bu hesab üçün email təsdiqi tələb olunmur', 400);
  }
  if (user.emailVerifiedAt) throw new AppError('Email artıq təsdiqlənib', 400);

  const master = await resolveMasterAdminUser();
  if (!master?.id) {
    throw new AppError('Master admin tapılmadı — SMTP konfiqurasiyası üçün sistem hesabı lazımdır.', 503);
  }

  const setting = await mailSettingService.getMailSetting(master.id);

  if (user.emailOtpHash && user.emailOtpExpiresAt && new Date() < user.emailOtpExpiresAt) {
    const remaining = user.emailOtpExpiresAt.getTime() - Date.now();
    if (remaining > EMAIL_OTP_TTL_MS - EMAIL_OTP_RESEND_COOLDOWN_MS) {
      throw new AppError('Bir dəqiqədən sonra kodu yenidən göndərə bilərsiniz', 429);
    }
  }

  const code = String(crypto.randomInt(1000, 10000));
  const hash = await bcrypt.hash(code, 10);
  const expires = new Date(Date.now() + EMAIL_OTP_TTL_MS);

  await prisma.user.update({
    where: { id: userId },
    data: { emailOtpHash: hash, emailOtpExpiresAt: expires }
  });

  await mailSettingService.sendEmail(setting, {
    toEmail: user.email,
    subject: 'Hesab təhlükəsizliyi — email təsdiqi',
    text: buildVerificationEmailText({ code, recipientName: user.name }),
    html: buildVerificationEmailHtml({ code, recipientName: user.name })
  });

  return { ok: true };
}

async function verifyEmailCode(userId, code) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('İstifadəçi tapılmadı', 404);
  if (user.emailVerifiedAt) throw new AppError('Email artıq təsdiqlənib', 400);
  if (!user.emailOtpHash || !user.emailOtpExpiresAt) {
    throw new AppError('Əvvəlcə «Kodu göndər» ilə kodu alın', 400);
  }
  if (new Date() > user.emailOtpExpiresAt) {
    throw new AppError('Kodun müddəti bitib — yenidən göndərin', 400);
  }
  const ok = await bcrypt.compare(String(code).trim(), user.emailOtpHash);
  if (!ok) throw new AppError('Yanlış kod', 400);

  return prisma.user.update({
    where: { id: userId },
    data: {
      emailVerifiedAt: new Date(),
      emailOtpHash: null,
      emailOtpExpiresAt: null
    }
  });
}

module.exports = {
  sendVerificationCode,
  verifyEmailCode
};
