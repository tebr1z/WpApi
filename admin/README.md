# WhatsApp Admin (React + Vite)

## İşə salma

Backend əvvəlcə işləməlidir (`npm start` layihə kökündə, port 3000).

```bash
cd admin
npm install
npm run dev
```

Brauzer: **http://localhost:5173**

## Konfiqurasiya

- **Development:** yalnız `/api/*` sorğuları backendə (`localhost:3000`) gedir — `/messages`, `/subscriptions` kimi səhifələri **yeniləyəndə** (F5) React açılır, API ilə toqquşma olmur.
- **Production build:** `VITE_API_URL=https://api.example.com` (backend kökü; sorğular `/api/...` olacaq) və `CORS_ORIGIN`.

```bash
npm run build
npm run preview
```

## WhatsApp QR

**Dashboard** səhifəsində ən üstdə QR kod göstərilir (brauzerdə) — backend `http://localhost:3000` işləməlidir. Terminalda QR göstərməyə ehtiyac yoxdur.

## Səhifələr

| Route | Təsvir |
|-------|--------|
| `/` | Dashboard — **WhatsApp QR**, aktiv say, 3 gün bitənlər |
| `/subscriptions` | Abunəlik cədvəli + form |
| `/messages` | Manual və planlaşdırılmış mesaj |
| `/logs` | Mesaj logları (yenilə + avtomatik polling) |
