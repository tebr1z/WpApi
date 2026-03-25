const express = require('express');
const store = require('../../data/store');
const { requireAuth, requireEmailVerified } = require('../middleware/auth.middleware');
const {
  isReady,
  getQrState,
  listSessions,
  initWhatsAppClient,
  waSessionKeyForUser,
  sendWhatsAppMessage,
  sendWhatsAppMedia,
  requestNewQr
} = require('../services/whatsapp.service');

const router = express.Router();
router.use(requireAuth);
const CAMPAIGN_DELAY_MS = parseInt(process.env.CAMPAIGN_DELAY_MS || '2000', 10);

router.get('/qr', requireEmailVerified, (req, res) => {
  const sessionKey = waSessionKeyForUser(req.user.id);
  initWhatsAppClient(sessionKey);
  const state = getQrState(sessionKey);
  if (state.ready) {
    return res.json({ ready: true, qr: null, qrRaw: null, loading: null });
  }
  res.json({ ready: false, qr: state.qr, qrRaw: state.qrRaw, loading: state.loading });
});

router.get('/status', requireEmailVerified, (req, res) => {
  const sessionKey = waSessionKeyForUser(req.user.id);
  initWhatsAppClient(sessionKey);
  res.json({ ready: isReady(sessionKey) });
});

router.get('/wa/sessions', requireEmailVerified, async (req, res) => {
  const data = await listSessions(req.user.id);
  res.json({ ok: true, data });
});

router.post('/wa/sessions', requireEmailVerified, (req, res) => {
  const key = waSessionKeyForUser(req.user.id);
  initWhatsAppClient(key);
  res.status(201).json({ ok: true });
});

router.post('/send', requireEmailVerified, async (req, res) => {
  const sessionKey = waSessionKeyForUser(req.user.id);
  if (!isReady(sessionKey)) {
    return res.status(503).json({ ok: false, error: 'WhatsApp hələ hazır deyil.' });
  }
  const { number, message } = req.body;
  if (!number || !message) {
    return res.status(400).json({ ok: false, error: 'number və message tələb olunur' });
  }
  try {
    const { chatId } = await sendWhatsAppMessage(number, message, sessionKey);
    res.json({ ok: true, message: 'Mesaj göndərildi.', to: chatId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/new-qr', requireEmailVerified, async (req, res) => {
  res.json({ ok: true, message: 'Yeni QR hazırlanır.' });
  requestNewQr(waSessionKeyForUser(req.user.id)).catch(console.error);
});

router.post('/send-file', requireEmailVerified, async (req, res) => {
  const sessionKey = waSessionKeyForUser(req.user.id);
  if (!isReady(sessionKey)) {
    return res.status(503).json({ ok: false, error: 'WhatsApp hələ hazır deyil.' });
  }
  const { number, caption, fileUrl } = req.body;
  if (!number || !fileUrl) {
    return res.status(400).json({ ok: false, error: 'number və fileUrl tələb olunur' });
  }
  try {
    const { chatId } = await sendWhatsAppMedia(number, fileUrl, caption, sessionKey);
    res.json({ ok: true, message: 'Fayl göndərildi.', to: chatId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/customers', async (req, res) => {
  try {
    const categoryId = req.query.categoryId || null;
    const list = await store.getCustomers(categoryId);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/customers', async (req, res) => {
  try {
    const customer = await store.addCustomer(req.body);
    res.status(201).json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/customers/:id', async (req, res) => {
  const c = await store.getCustomer(req.params.id);
  if (!c) return res.status(404).json({ error: 'Müştəri tapılmadı' });
  res.json(c);
});

router.put('/customers/:id', async (req, res) => {
  const c = await store.updateCustomer(req.params.id, req.body);
  if (!c) return res.status(404).json({ error: 'Müştəri tapılmadı' });
  res.json(c);
});

router.delete('/customers/:id', async (req, res) => {
  const ok = await store.deleteCustomer(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Müştəri tapılmadı' });
  res.json({ ok: true });
});

router.get('/categories', async (req, res) => {
  try {
    const list = await store.getCategories();
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const name = req.body.name || req.body;
    const cat = await store.addCategory(name);
    res.status(201).json(cat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/categories/:id', async (req, res) => {
  const name = req.body.name || req.body;
  const c = await store.updateCategory(req.params.id, name);
  if (!c) return res.status(404).json({ error: 'Kateqoriya tapılmadı' });
  res.json(c);
});

router.delete('/categories/:id', async (req, res) => {
  const ok = await store.deleteCategory(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Kateqoriya tapılmadı' });
  res.json({ ok: true });
});

router.post('/campaign/send', requireEmailVerified, async (req, res) => {
  const sessionKey = waSessionKeyForUser(req.user.id);
  if (!isReady(sessionKey)) {
    return res.status(503).json({ ok: false, error: 'WhatsApp hələ hazır deyil.' });
  }
  const { categoryId, customerIds, message } = req.body;
  if (!message || (!categoryId && (!customerIds || !customerIds.length))) {
    return res.status(400).json({ ok: false, error: 'Mesaj və hədəf tələb olunur' });
  }

  let customers = [];
  if (customerIds && customerIds.length) {
    const all = await store.getCustomers();
    customers = all.filter((c) => customerIds.includes(c.id));
  } else if (categoryId) {
    customers = await store.getCustomers(categoryId);
  }
  customers = customers.filter((c) => c.number && c.number.length >= 9);

  if (!customers.length) {
    return res.status(400).json({ ok: false, error: 'Müştəri tapılmadı.' });
  }

  res.json({
    ok: true,
    message: `${customers.length} nömrəyə göndəriləcək.`,
    total: customers.length
  });

  (async () => {
    for (const c of customers) {
      try {
        await sendWhatsAppMessage(c.number, message, sessionKey);
      } catch (err) {
        console.error(`Kampaniya xəta ${c.number}:`, err.message);
      }
      if (CAMPAIGN_DELAY_MS > 0) await new Promise((r) => setTimeout(r, CAMPAIGN_DELAY_MS));
    }
  })();
});

module.exports = router;
