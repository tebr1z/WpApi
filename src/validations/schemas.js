const { z } = require('zod');

const authRegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(5),
  password: z.string().min(6)
});

const authLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const authVerifyPhoneSchema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(8)
});

const authResendPhoneOtpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const authVerifyEmailSchema = z.object({
  code: z.string().regex(/^\d{4}$/, '4 rəqəmli kod daxil edin')
});

const subscriptionCreateSchema = z
  .object({
    userId: z.string().min(1),
    phone: z.string().min(5),
    emailEnabled: z.boolean().optional().default(false),
    recipientEmail: z.union([z.string().email(), z.null()]).optional(),
    startDate: z.coerce.date(),
    endDate: z.union([z.coerce.date(), z.null()]).optional(),
    status: z.enum(['active', 'expired', 'cancelled']).optional(),
    reminderDays: z.coerce.number().int().min(0).max(365).optional().default(3),
    reminderMessage: z.string().optional().default(''),
    reminderMessage1: z.string().optional().default(''),
    reminderMessage2: z.string().optional().default(''),
    reminderMessage3: z.string().optional().default(''),
    reminder1DaysBefore: z.coerce.number().int().min(0).max(365).optional().default(3),
    reminder1Time: z.string().optional().default('09:00'),
    reminder2DaysBefore: z.coerce.number().int().min(0).max(365).optional().default(1),
    reminder2Time: z.string().optional().default('12:00'),
    reminder3DaysBefore: z.coerce.number().int().min(0).max(365).optional().default(0),
    reminder3Time: z.string().optional().default('22:00'),
    staggeredMonthlyFromStart: z.boolean().optional(),
    endingSoon531: z.boolean().optional(),
    monthlyReminderDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
    maxReminders: z.coerce.number().int().min(1).max(3).optional().default(3)
  })
  .superRefine((data, ctx) => {
    const hasMonthly = data.monthlyReminderDay != null;
    const hasEnd = data.endDate != null;
    const staggered = data.staggeredMonthlyFromStart !== false;
    if (hasEnd || staggered || hasMonthly) return;
    if (!hasMonthly && !hasEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Bitmə tarixi və ya hər ayın gününü (1–31) göstərin',
        path: ['monthlyReminderDay']
      });
    }
  });

const subscriptionUpdateSchema = z
  .object({
    userId: z.string().min(1).optional(),
    phone: z.string().min(5).optional(),
    emailEnabled: z.boolean().optional(),
    recipientEmail: z.union([z.string().email(), z.null()]).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.union([z.coerce.date(), z.null()]).optional(),
    status: z.enum(['active', 'expired', 'cancelled']).optional(),
    reminderDays: z.coerce.number().int().min(0).max(365).optional(),
    reminderMessage: z.string().optional(),
    reminderMessage1: z.string().optional(),
    reminderMessage2: z.string().optional(),
    reminderMessage3: z.string().optional(),
    reminder1DaysBefore: z.coerce.number().int().min(0).max(365).optional(),
    reminder1Time: z.string().optional(),
    reminder2DaysBefore: z.coerce.number().int().min(0).max(365).optional(),
    reminder2Time: z.string().optional(),
    reminder3DaysBefore: z.coerce.number().int().min(0).max(365).optional(),
    reminder3Time: z.string().optional(),
    staggeredMonthlyFromStart: z.boolean().optional(),
    endingSoon531: z.boolean().optional(),
    monthlyReminderDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
    maxReminders: z.coerce.number().int().min(1).max(3).optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ən azı bir sahə göndərin'
  });

const subscriptionIdParamsSchema = z.object({
  id: z.string().uuid()
});

const sendMessageSchema = z.object({
  userId: z.string().min(1),
  phone: z.string().min(5),
  message: z.string().min(1)
});

const sendEmailSchema = z.object({
  toEmail: z.string().email(),
  subject: z.string().min(1),
  message: z.string().min(1)
});

const scheduleMessageSchema = z.object({
  phone: z.string().min(5),
  message: z.string().min(1),
  sendDate: z.coerce.date()
});

const messagesQuerySchema = z.object({
  userId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional()
});

const expiringQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(30).optional()
});

const scheduledListQuerySchema = z.object({
  status: z.enum(['pending', 'sent']).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional()
});

const scheduledMessageIdParamsSchema = z.object({
  id: z.string().uuid()
});

const mailSettingUpdateSchema = z
  .object({
    enabled: z.boolean().optional(),
    host: z.string().optional(),
    port: z.coerce.number().int().min(1).max(65535).optional(),
    secure: z.boolean().optional(),
    user: z.string().optional(),
    pass: z.string().optional(),
    fromName: z.string().optional(),
    fromEmail: z.union([z.string().email(), z.literal('')]).optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ən azı bir sahə göndərin'
  });

const mailTestSchema = z.object({
  toEmail: z.string().email()
});

const adminBroadcastSchema = z.object({
  message: z.string().min(1),
  phones: z.array(z.string().min(5)).min(1).max(2000)
});

const adminUserIdParamsSchema = z.object({
  id: z.string().uuid()
});

module.exports = {
  authRegisterSchema,
  authLoginSchema,
  authVerifyPhoneSchema,
  authResendPhoneOtpSchema,
  authVerifyEmailSchema,
  subscriptionCreateSchema,
  subscriptionUpdateSchema,
  subscriptionIdParamsSchema,
  sendMessageSchema,
  sendEmailSchema,
  scheduleMessageSchema,
  messagesQuerySchema,
  expiringQuerySchema,
  scheduledListQuerySchema,
  scheduledMessageIdParamsSchema,
  mailSettingUpdateSchema,
  mailTestSchema,
  adminBroadcastSchema,
  adminUserIdParamsSchema
};
