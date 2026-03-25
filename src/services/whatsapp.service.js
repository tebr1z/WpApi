const fs = require('fs');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcodeTerminal = require('qrcode-terminal');
const QRCode = require('qrcode');
const path = require('path');
const { prisma } = require('../lib/prisma');
const { formatWhatsAppChatId } = require('../utils/phone');

const DEFAULT_SESSION_KEY = 'default';
const sessions = new Map();

/**
 * Hər panel hesabı üçün yalnız bir WhatsApp sessiyası — açar yalnız user id-dir (köhnə user__default yox).
 */
function waSessionKeyForUser(ownerUserId) {
  if (!ownerUserId) return DEFAULT_SESSION_KEY;
  return normalizeSessionKey(String(ownerUserId));
}

function normalizeSessionKey(value) {
  const raw = String(value || DEFAULT_SESSION_KEY).trim().toLowerCase();
  const safe = raw.replace(/[^a-z0-9_-]/g, '-');
  return safe || DEFAULT_SESSION_KEY;
}

function getSessionState(sessionKey = DEFAULT_SESSION_KEY) {
  const key = normalizeSessionKey(sessionKey);
  if (!sessions.has(key)) {
    sessions.set(key, {
      key,
      client: null,
      isReady: false,
      phoneNumber: null,
      qrDataUrl: null,
      /** WhatsApp-dan gələn xam QR mətni (veb üçün PNG uğursuz olsa belə istifadə) */
      qrRaw: null,
      loadingMessage: null,
      /** @type {Promise<void> | null} aktiv initialize() — təkrarlanan initialize qarşısı */
      initPromise: null
    });
  }
  return sessions.get(key);
}

function getClient(sessionKey = DEFAULT_SESSION_KEY) {
  return getSessionState(sessionKey).client;
}

function isReady(sessionKey = DEFAULT_SESSION_KEY) {
  return getSessionState(sessionKey).isReady;
}

function getQrState(sessionKey = DEFAULT_SESSION_KEY) {
  const state = getSessionState(sessionKey);
  return {
    ready: state.isReady,
    qr: state.qrDataUrl,
    qrRaw: state.qrRaw,
    loading: state.loadingMessage
  };
}

/**
 * JWT çıxışından sonra da DB-də son nömrə göstərilir; tokenlər diskdə qalır.
 */
async function listSessions(ownerUserId) {
  if (!ownerUserId) return [];
  const key = waSessionKeyForUser(ownerUserId);
  const s = sessions.get(key);
  let phoneNumber = s?.phoneNumber ?? null;
  let ready = s?.isReady ?? false;
  if (!phoneNumber && !ready) {
    const row = await prisma.user
      .findUnique({
        where: { id: ownerUserId },
        select: { whatsappPhoneE164: true }
      })
      .catch(() => null);
    if (row?.whatsappPhoneE164) phoneNumber = row.whatsappPhoneE164;
  }
  return [
    {
      key: 'wa',
      ready,
      phoneNumber,
      qr: s?.qrDataUrl ?? null,
      loading: s?.loadingMessage ?? null
    }
  ];
}

function authBasePath() {
  return path.resolve(process.env.WWEBJS_AUTH_ROOT || path.join(process.cwd(), '.wwebjs_auth'));
}

/** Hər user üçün ayrıca qovluq — tək clientId `wa` */
function userAuthDataPath(userSessionKey) {
  return path.join(authBasePath(), 'users', userSessionKey);
}

/** Köhnə `.wwebjs_auth/session-<id>` → `users/<id>/session-wa` */
function migrateLegacySessionIfNeeded(userSessionKey) {
  const legacyDir = path.join(authBasePath(), `session-${userSessionKey}`);
  const newDir = path.join(userAuthDataPath(userSessionKey), 'session-wa');
  try {
    if (fs.existsSync(newDir)) return;
    if (!fs.existsSync(legacyDir)) return;
    fs.mkdirSync(path.dirname(newDir), { recursive: true });
    fs.cpSync(legacyDir, newDir, { recursive: true });
    console.log(`[wa] Sessiya köçürüldü: ${legacyDir} → ${newDir}`);
  } catch (e) {
    console.warn('[wa] Legacy sessiya köçürmə:', e.message);
  }
}

async function persistWhatsAppLinked(userId, phoneDigits) {
  if (!userId || userId === DEFAULT_SESSION_KEY) return;
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        whatsappLinkedAt: new Date(),
        whatsappPhoneE164: phoneDigits != null ? String(phoneDigits) : null
      }
    });
  } catch (e) {
    console.warn(`[wa:${userId}] DB whatsapp yazılmadı:`, e.message);
  }
}

async function clearWhatsAppLinkedInDb(userId) {
  if (!userId || userId === DEFAULT_SESSION_KEY) return;
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { whatsappLinkedAt: null, whatsappPhoneE164: null }
    });
  } catch (e) {
    console.warn(`[wa:${userId}] DB whatsapp təmizlənmədi:`, e.message);
  }
}

function createClient(sessionKey) {
  const key = normalizeSessionKey(sessionKey);
  migrateLegacySessionIfNeeded(key);
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || undefined;
  return new Client({
    authStrategy: new LocalAuth({
      dataPath: userAuthDataPath(key),
      clientId: 'wa'
    }),
    puppeteer: {
      headless: process.env.SHOW_BROWSER === '1' ? false : 'new',
      ...(executablePath ? { executablePath } : {}),
      timeout: 120000,
      protocolTimeout: 120000,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--window-size=1280,720',
        '--disable-features=RendererCodeIntegrity'
      ]
    }
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** whatsapp-web.js inject() bəzən səhifə naviqasiyasından sonra bu xətanı verir — keçicidir */
function isRetryableInitError(err) {
  const msg = `${err?.message || err || ''}`;
  return /execution context was destroyed|Target closed|Navigation|detached frame|Session closed|Protocol error|Frame tree/i.test(
    msg
  );
}

/**
 * client.initialize() uğursuz olanda brauzeri məhv edib yenidən yaradır, bir neçə dəfə cəhd edir.
 */
async function initializeWithRetries(state) {
  const max = Math.min(10, Math.max(2, parseInt(process.env.WA_INIT_RETRIES || '5', 10)));
  let lastErr;
  for (let attempt = 1; attempt <= max; attempt += 1) {
    try {
      if (!state.client) {
        state.client = createClient(state.key);
        attachEvents(state.client, state.key);
      }
      if (attempt > 1) {
        state.loadingMessage = `WhatsApp yenidən başladılır (${attempt}/${max})...`;
      }
      await state.client.initialize();
      return;
    } catch (err) {
      lastErr = err;
      const msg = err?.message || String(err);
      console.error(`[wa:${state.key}] initialize cəhd ${attempt}/${max}:`, msg);
      try {
        if (state.client) await state.client.destroy();
      } catch (_) {}
      state.client = null;
      state.isReady = false;
      if (!isRetryableInitError(err) || attempt >= max) {
        throw err;
      }
      await sleep(2000 + attempt * 1500);
    }
  }
  throw lastErr;
}

function attachEvents(wa, sessionKey) {
  const state = getSessionState(sessionKey);
  wa.on('loading_screen', (percent) => {
    state.loadingMessage = percent ? `Yüklənir ${percent}%` : 'Yüklənir...';
    console.log(`[wa:${state.key}] ${state.loadingMessage}`);
  });

  wa.on('qr', async (qr) => {
    state.loadingMessage = null;
    state.qrRaw = typeof qr === 'string' ? qr : String(qr);
    console.log(`\n--- QR hazır (${state.key}) ---\n`);
    qrcodeTerminal.generate(qr, { small: true });
    try {
      state.qrDataUrl = await QRCode.toDataURL(qr, {
        width: 280,
        margin: 2,
        errorCorrectionLevel: 'M'
      });
    } catch (e) {
      console.error(`[wa:${state.key}] QRCode.toDataURL xətası (veb üçün SVG fallback):`, e?.message || e);
      try {
        const svg = await QRCode.toString(qr, { type: 'svg', width: 280, margin: 2 });
        state.qrDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
      } catch (e2) {
        console.error(`[wa:${state.key}] QRCode.toString svg xətası:`, e2?.message || e2);
        state.qrDataUrl = null;
      }
    }
  });

  wa.on('ready', () => {
    state.isReady = true;
    state.phoneNumber = wa.info?.wid?.user || null;
    state.qrDataUrl = null;
    state.qrRaw = null;
    console.log(`[wa:${state.key}] WhatsApp client hazırdır.`);
    persistWhatsAppLinked(state.key, state.phoneNumber);
  });

  wa.on('authenticated', () => console.log(`[wa:${state.key}] Hesab doğrulandı.`));
  wa.on('auth_failure', (msg) => {
    console.error(`[wa:${state.key}] Giriş uğursuz:`, msg);
    state.isReady = false;
    state.phoneNumber = null;
    clearWhatsAppLinkedInDb(state.key);
  });
  wa.on('disconnected', (reason) => {
    state.isReady = false;
    state.phoneNumber = null;
    console.log(`[wa:${state.key}] WhatsApp bağlandı:`, reason);
  });
}

function initWhatsAppClient(sessionKey = DEFAULT_SESSION_KEY) {
  const state = getSessionState(sessionKey);
  if (state.client) return state.client;
  state.client = createClient(state.key);
  attachEvents(state.client, state.key);
  state.loadingMessage = state.loadingMessage || 'Brauzer açılır (ilk dəfə 45–90 saniyə ola bilər)...';
  state.initPromise = initializeWithRetries(state)
    .catch((err) => {
      console.error(`[wa:${state.key}] WhatsApp initialize son xətası:`, err);
      throw err;
    })
    .finally(() => {
      state.initPromise = null;
    });
  return state.client;
}

/**
 * @param {string} phone
 * @param {string} message
 * @param {string} [sessionKey]
 * @returns {Promise<{ chatId: string }>}
 */
async function sendWhatsAppMessage(phone, message, sessionKey = DEFAULT_SESSION_KEY) {
  const state = getSessionState(sessionKey);
  if (!state.client) initWhatsAppClient(state.key);
  if (!state.client || !state.isReady) {
    const err = new Error('WhatsApp client hazır deyil. QR kodu skan edin.');
    err.code = 'WA_NOT_READY';
    throw err;
  }
  const text = String(message ?? '').trim();
  if (!text) {
    const err = new Error('Mesaj boş ola bilməz');
    err.code = 'EMPTY_MESSAGE';
    throw err;
  }
  const chatId = formatWhatsAppChatId(phone);
  try {
    await state.client.sendMessage(chatId, text);
    return { chatId };
  } catch (e) {
    const err = new Error(e.message || 'WhatsApp göndərmə xətası');
    err.code = 'WA_SEND_FAILED';
    err.cause = e;
    throw err;
  }
}

async function sendWhatsAppMedia(phone, fileUrl, caption = '', sessionKey = DEFAULT_SESSION_KEY) {
  const state = getSessionState(sessionKey);
  if (!state.client) initWhatsAppClient(state.key);
  if (!state.client || !state.isReady) {
    const err = new Error('WhatsApp client hazır deyil.');
    err.code = 'WA_NOT_READY';
    throw err;
  }
  const chatId = formatWhatsAppChatId(phone);
  const media = await MessageMedia.fromUrl(fileUrl);
  await state.client.sendMessage(chatId, media, { caption: caption || '' });
  return { chatId };
}

async function requestNewQr(sessionKey = DEFAULT_SESSION_KEY) {
  const state = getSessionState(sessionKey);
  if (!state.client) {
    initWhatsAppClient(state.key);
    return;
  }
  try {
    if (state.isReady) {
      state.isReady = false;
      state.qrDataUrl = null;
      state.qrRaw = null;
      state.loadingMessage = 'Çıxış edilir...';
      await state.client.logout();
      state.phoneNumber = null;
      await clearWhatsAppLinkedInDb(state.key);
    } else if (state.initPromise) {
      /** İlk initialize() hələ bitməyibsə ikinci dəfə çağırma — ikinci hesab QR sıradan çıxmasının əsas səbəbi */
      state.loadingMessage = 'QR gözlənilir...';
      await state.initPromise;
      return;
    }
    state.loadingMessage = 'Yeni QR hazırlanır...';
    state.initPromise = initializeWithRetries(state)
      .catch((err) => {
        console.error(`[wa:${state.key}] Yeni QR initialize xətası:`, err);
        throw err;
      })
      .finally(() => {
        state.initPromise = null;
      });
    await state.initPromise;
  } catch (err) {
    console.error(`[wa:${state.key}] Yeni QR xətası:`, err);
    state.loadingMessage = null;
    state.initPromise = null;
    try {
      if (state.client) await state.client.destroy();
    } catch (_) {}
    state.client = createClient(state.key);
    attachEvents(state.client, state.key);
    state.initPromise = initializeWithRetries(state)
      .catch((e2) => {
        console.error(`[wa:${state.key}] Yeni QR təkrar cəhd xətası:`, e2);
        throw e2;
      })
      .finally(() => {
        state.initPromise = null;
      });
    await state.initPromise;
  }
}

module.exports = {
  DEFAULT_SESSION_KEY,
  waSessionKeyForUser,
  initWhatsAppClient,
  getClient,
  isReady,
  getQrState,
  listSessions,
  normalizeSessionKey,
  sendWhatsAppMessage,
  sendWhatsAppMedia,
  requestNewQr,
  formatWhatsAppChatId
};
