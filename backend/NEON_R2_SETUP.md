# Neon Postgres + Cloudflare R2 setup

The backend uses **Neon** for PostgreSQL and **Cloudflare R2** for image uploads (replacing Supabase).

## 1. Neon database

1. Create a project at [https://neon.tech](https://neon.tech)
2. Open **SQL Editor** and run, in order:
   - `schema.sql` — base tables
   - `schema-extras.sql` — testimonials, bank details, payment fields, package columns
3. Copy the **pooled connection string** (Dashboard → Connect → Node.js / `pg`)
4. Add to `backend/.env`:

```env
DATABASE_DRIVER=postgres
DATABASE_URL=postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
```

5. Verify:

```powershell
cd backend
npm run check:db
npm run seed
```

## 2. Cloudflare R2 storage

1. Cloudflare Dashboard → **R2** → **Create bucket** (e.g. `bt2-images`)
2. **Manage R2 API tokens** → Create token with Object Read & Write for that bucket
3. Note your **Account ID** (R2 overview page)
4. Add to `backend/.env`:

```env
R2_ACCOUNT_ID=your_account_id
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=bt2-images
```

### Public image URLs

Admin uploads need a URL the browser can load. Choose one:

**Option A — R2.dev public URL (simplest)**  
R2 → bucket → **Settings** → enable **Public access** → copy the `r2.dev` base URL:

```env
R2_PUBLIC_URL=https://pub-xxxxxxxx.r2.dev
```

**Option B — Custom domain**  
Attach a domain to the bucket in R2 settings, then:

```env
R2_PUBLIC_URL=https://cdn.yourdomain.com
```

## 3. Local dev without cloud services

```env
DATABASE_DRIVER=json
```

Skip R2 vars until you test uploads; `npm run seed` fills `data.json`.

## 4. Render deployment

Set these environment variables on the backend Web Service:

| Variable | Value |
|----------|--------|
| `DATABASE_DRIVER` | `postgres` |
| `DATABASE_URL` | Neon pooled connection string |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 token |
| `R2_SECRET_ACCESS_KEY` | R2 token secret |
| `R2_BUCKET_NAME` | `bt2-images` |
| `R2_PUBLIC_URL` | Public bucket or CDN base URL |
| `JWT_SECRET` | Strong random string |
| `ADMIN_KEY` | Strong random string |

Remove old Supabase variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) if still present.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `Missing DATABASE_URL` | Set Neon connection string; `DATABASE_DRIVER=postgres` |
| `relation "packages" does not exist` | Run `schema.sql` + `schema-extras.sql` in Neon |
| Upload works but images 404 | Set `R2_PUBLIC_URL` and enable public access or custom domain |
| API 500 after migration | Restart backend; run `npm run check:db` |
