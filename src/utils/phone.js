/**
 * Müqayisə üçün rəqəmləri vahid formata (994…).
 */
function normalizeAzPhoneDigits(input) {
  let d = String(input ?? '').replace(/\D/g, '');
  if (d.startsWith('0') && d.length >= 9) d = '994' + d.slice(1);
  if (!d.startsWith('994')) d = '994' + d;
  return d;
}

/**
 * Nömrəni WhatsApp chat id formatına çevirir (Azərbaycan default 994).
 */
function formatWhatsAppChatId(phone) {
  const num = normalizeAzPhoneDigits(phone);
  return num + '@c.us';
}

module.exports = { formatWhatsAppChatId, normalizeAzPhoneDigits };
