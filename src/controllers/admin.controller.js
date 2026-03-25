const { asyncHandler } = require('../middleware/asyncHandler');
const { AppError } = require('../utils/AppError');
const adminService = require('../services/admin.service');
const { isReady, waSessionKeyForUser } = require('../services/whatsapp.service');

const listUsers = asyncHandler(async (req, res) => {
  const users = await adminService.listAllUsers();
  res.json({ success: true, data: users });
});

const verifyUserEmail = asyncHandler(async (req, res) => {
  const user = await adminService.verifyUserEmailByAdmin(req.params.id);
  res.json({ success: true, data: { user } });
});

const verifyUserPhone = asyncHandler(async (req, res) => {
  const user = await adminService.verifyUserPhoneByAdmin(req.params.id);
  res.json({ success: true, data: { user } });
});

const deleteUser = asyncHandler(async (req, res) => {
  await adminService.deleteUserByAdmin(req.params.id, req.user.id);
  res.json({ success: true, data: { ok: true } });
});

const broadcast = asyncHandler(async (req, res) => {
  const adminId = req.user.id;
  const sessionKey = waSessionKeyForUser(adminId);
  if (!isReady(sessionKey)) {
    throw new AppError(
      'Öz WhatsApp hesabınız qoşulmayıb. Əvvəl Dashboard-da QR ilə qoşunun.',
      503,
      'WA_NOT_READY'
    );
  }
  const { message, phones } = req.body;
  const result = await adminService.broadcastFromAdmin(adminId, message, phones);
  res.json({
    success: true,
    data: result
  });
});

module.exports = { listUsers, verifyUserEmail, verifyUserPhone, deleteUser, broadcast };
