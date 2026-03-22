const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcodeTerminal = require('qrcode-terminal');
const QRCode = require('qrcode');
const path = require('path');
const { formatWhatsAppChatId } = require('../utils/phone');

let client = null;
let isClientReady = false;
let qrDataUrl = null;
let loadingMessage = null;

function getClient() {
  return client;
}

function isReady() {
  return isClientReady;
}

function getQrState() {
  return { ready: isClientReady, qr: qrDataUrl, loading: loadingMessage };
}

function createClient() {
  return new Client({
    authStrategy: new LocalAuth({ dataPath: path.join(process.cwd(), '.wwebjs_auth') }),
    puppeteer: {
      headless: process.env.SHOW_BROWSER === '1' ? false : 'new',
      timeout: 120000,
      protocolTimeout: 120000,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--window-size=1280,720'
      ]
    }
  });
}

function attachEvents(wa) {
  wa.on('loading_screen', (percent) => {
    loadingMessage = percent ? `Yüklənir ${percent}%` : 'Yüklənir...';
    console.log(loadingMessage);
  });

  wa.on('qr', async (qr) => {
    loadingMessage = null;
    console.log('\n--- QR hazır ---\n');
    qrcodeTerminal.generate(qr, { small: true });
    try {
      qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
    } catch (e) {
      qrDataUrl = null;
    }
  });

  wa.on('ready', () => {
    isClientReady = true;
    qrDataUrl = null;
    console.log('WhatsApp client hazırdır.');
  });

  wa.on('authenticated', () => console.log('Hesab doğrulandı.'));
  wa.on('auth_failure', (msg) => {
    console.error('Giriş uğursuz:', msg);
    isClientReady = false;
  });
  wa.on('disconnected', (reason) => {
    isClientReady = false;
    console.log('WhatsApp bağlandı:', reason);
  });
}

function initWhatsAppClient() {
  if (client) return client;
  client = createClient();
  attachEvents(client);
  client.initialize().catch((err) => console.error('WhatsApp initialize xətası:', err));
  return client;
}

/**
 * @param {string} phone
 * @param {string} message
 * @returns {Promise<{ chatId: string }>}
 */
async function sendWhatsAppMessage(phone, message) {
  if (!client || !isClientReady) {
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
    await client.sendMessage(chatId, text);
    return { chatId };
  } catch (e) {
    const err = new Error(e.message || 'WhatsApp göndərmə xətası');
    err.code = 'WA_SEND_FAILED';
    err.cause = e;
    throw err;
  }
}

async function sendWhatsAppMedia(phone, fileUrl, caption = '') {
  if (!client || !isClientReady) {
    const err = new Error('WhatsApp client hazır deyil.');
    err.code = 'WA_NOT_READY';
    throw err;
  }
  const chatId = formatWhatsAppChatId(phone);
  const media = await MessageMedia.fromUrl(fileUrl);
  await client.sendMessage(chatId, media, { caption: caption || '' });
  return { chatId };
}

async function requestNewQr() {
  if (!client) {
    initWhatsAppClient();
    return;
  }
  try {
    if (isClientReady) {
      isClientReady = false;
      qrDataUrl = null;
      loadingMessage = 'Çıxış edilir...';
      await client.logout();
    }
    loadingMessage = 'Yeni QR hazırlanır...';
    await client.initialize();
  } catch (err) {
    console.error('Yeni QR xətası:', err);
    loadingMessage = null;
    try {
      if (client) await client.destroy();
    } catch (_) {}
    client = createClient();
    attachEvents(client);
    await client.initialize();
  }
}

module.exports = {
  initWhatsAppClient,
  getClient,
  isReady,
  getQrState,
  sendWhatsAppMessage,
  sendWhatsAppMedia,
  requestNewQr,
  formatWhatsAppChatId
};
