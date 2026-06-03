# BT2 Backend

Express.js API with **Neon Postgres**, **Cloudflare R2** storage, Socket.IO chat, and JWT auth.

## Setup

See **[NEON_R2_SETUP.md](./NEON_R2_SETUP.md)** for Neon + R2 credentials and SQL migrations.

Quick start:

```powershell
cd backend
cp .env.example .env   # then edit .env
npm install
npm run check:db
npm run seed
npm start
```

## Environment variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_DRIVER` | `postgres` (default) or `json` |
| `DATABASE_URL` | Neon connection string |
| `R2_*` | Cloudflare R2 credentials + `R2_PUBLIC_URL` |
| `JWT_SECRET` | Auth token signing |
| `ADMIN_KEY` | Admin panel / legacy API key |
| `GMAIL_*` | Lead notification email |

## SQL migrations

1. `schema.sql` — base schema  
2. `schema-extras.sql` — testimonials, bank details, payments, package fields  

## Default admin (after seed)

- Email: `admin@bt2.com`  
- Password: `admin123` (change immediately)

## Admin panel

The admin dashboard lives in the **frontend** at `http://localhost:5173/admin` (requires a user with `role: admin`).

Set `FRONTEND_URL` on the backend so legacy `/admin.html` redirects correctly in production.
