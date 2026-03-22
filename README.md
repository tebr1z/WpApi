# WhatsApp Kampaniya API

**Express + PostgreSQL (Prisma) + WhatsApp Web** — modul arxitektura, cron işləri, mesaj logları.

## Tələblər

- Node.js 18+
- PostgreSQL
- WhatsApp üçün telefonda QR skan (WhatsApp Web)

## Quraşdırma

```bash
cd "C:\Users\hasim\Desktop\Real Project\Whatsapp"
npm install
```

**PostgreSQL** işləməlidir. `.env` yoxdursa, default bağlantı:

`postgresql://postgres:1234@localhost:5432/whatsapp?schema=public`

- İstifadəçi: **postgres**  
- Parol: **1234**  
- Host: **localhost**, port: **5432**  
- Verilənlər bazası: **whatsapp** (bir dəfə yaradın)

```sql
-- psql və ya pgAdmin ilə:
CREATE DATABASE whatsapp;
```

Sxema tətbiqi:

```bash
npm run prisma:push
```

və ya:

```bash
npx prisma migrate dev --name init
```

### React admin panel (Vite)

```bash
cd admin
npm install
npm run dev
```

Açılır: **http://localhost:5173** — API üçün backend-in işləməsi lazımdır (port 3000, proxy). İsteğe bağlı: `.env`-də `CORS_ORIGIN=http://localhost:5173`.

İşə salma (backend):

```bash
npm start
```

## Layihə strukturu

```
prisma/
  schema.prisma
src/
  server.js
  app.js
  config/env.js
  lib/prisma.js
  controllers/
  services/
  routes/
  cron/
  middleware/
  validations/
  utils/
public/          # veb panel (köhnə UI)
data/store.js  # köhnə müştəri/kateqoriya (JSON)
```

## REST API (PostgreSQL / Prisma)

| Metod | Yol | Təsvir |
|--------|-----|--------|
| `POST` | `/api/subscriptions` | Yeni abunəlik |
| `GET` | `/api/subscriptions` | Bütün abunəliklər |
| `GET` | `/api/subscriptions/expiring?days=3` | Növbəti N gün ərzində bitəcəklər |
| `POST` | `/api/send-message` | Əl ilə mesaj + `MessageLog` |
| `POST` | `/api/schedule-message` | Planlaşdırılmış mesaj |
| `GET` | `/api/scheduled-messages` | Planlaşdırılmış siyahı (`?status=pending|sent`) |
| `GET` | `/api/messages` | Mesaj logları (`?userId=&limit=&offset=`) |
| `GET` | `/api/health` və ya `/health` | Sağlamlıq yoxlaması |

### Nümunələr

**Abunəlik yaratmaq**

```http
POST /api/subscriptions
Content-Type: application/json

{
  "userId": "user-001",
  "phone": "994501234567",
  "startDate": "2025-01-01T00:00:00.000Z",
  "endDate": "2026-01-01T00:00:00.000Z",
  "reminderDays": 3
}
```

**Əl ilə mesaj**

```http
POST /api/send-message
Content-Type: application/json

{
  "userId": "user-001",
  "phone": "994501234567",
  "message": "Salam"
}
```

**Planlaşdırılmış mesaj**

```http
POST /api/schedule-message
Content-Type: application/json

{
  "phone": "994501234567",
  "message": "Xatırlatma",
  "sendDate": "2026-03-20T15:00:00.000Z"
}
```

## Köhnə veb panel (JSON fayl müştərilər)

UI: `http://localhost:3000/`  
API prefiksi: `/api/...` (məs: `GET /api/status`, `POST /api/send`)

## Cron

- **Günlük** (`SUBSCRIPTION_CRON`, default `0 8 * * *`): bitmiş abunəlikləri `expired` edir; bitməsinə tam `reminderDays` gün qalanlara WhatsApp ilə xatırlatma göndərir və `MessageLog` (`type: auto`) yazır.
- **Hər dəqiqə**: `sendDate <= indi` olan planlaşdırılmış mesajları göndərir, `ScheduledMessage` → `sent`, `MessageLog` (`type: scheduled`).

## Diqqət

- WhatsApp Web qeyri-rəsmi API-dir; çox mesaj hesab məhdudlaşdırmasına səbəb ola bilər.
- `DATABASE_URL` olmadan server başlamır.
