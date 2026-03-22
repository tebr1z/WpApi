/**
 * Nömrəni WhatsApp chat id formatına çevirir (Azərbaycan default 994).
 */
function formatWhatsAppChatId(phone) {
  let num = String(phone).replace(/\D/g, '');
  if (num.startsWith('0')) num = '994' + num.slice(1);
  if (!num.startsWith('994')) num = '994' + num;
  return num + '@c.us';
}

module.exports = { formatWhatsAppChatId };
