# BT2

Travel booking platform: React + Vite frontend and Express backend (Neon Postgres + Cloudflare R2).

## Project structure

```
DT2/
├── frontend/     # Vite + React + Tailwind (port 5173)
├── backend/      # Express API + Socket.IO (port 4000)
└── package.json  # Root scripts to run either app
```

## Getting started

### Install dependencies

From the repository root:

```powershell
npm run install:all
```

Or install each app separately:

```powershell
npm install --prefix frontend
npm install --prefix backend
```

### Environment

1. Copy `backend/.env.example` to `backend/.env` and configure **Neon** + **R2** — see **[backend/NEON_R2_SETUP.md](./backend/NEON_R2_SETUP.md)**.
2. Run `schema.sql` and `schema-extras.sql` in the Neon SQL Editor, then `npm run check:db --prefix backend` and `npm run seed --prefix backend`.
3. Quick local dev without cloud DB:
   ```env
   DATABASE_DRIVER=json
   ```
4. Optionally create `frontend/.env` with `VITE_API_BASE=http://localhost:4000` (default if unset).

### Run locally

**Frontend** (from root):

```powershell
npm run dev
```

**Backend** (separate terminal):

```powershell
npm run dev:backend
```

Or run from each folder:

```powershell
cd frontend
npm run dev
```

```powershell
cd backend
npm run start
```

### Build & test

```powershell
npm run build          # frontend production build → frontend/dist
npm run test           # frontend unit tests (Vitest)
```

## Deployment

- Frontend (Render static site): see [RENDER_DEPLOYMENT.md](./RENDER_DEPLOYMENT.md) — **Root Directory:** `frontend`
- Backend (Render web service): see [RENDER_BACKEND_DEPLOYMENT.md](./RENDER_BACKEND_DEPLOYMENT.md) — **Root Directory:** `backend`

## Notes

- Site images (logo, hero, about photo): `frontend/public/images/` (served at `/images/...`).
- Package placeholder images: `frontend/public/assets/`.
- Admin panel: `/admin` on the frontend (requires login with `role: admin`). Legacy `backend/admin.html` redirects to the frontend.
