# Cloudflare R2 setup (package images)

Image uploads from the admin panel use **Cloudflare R2** (S3-compatible API).

## 1. Create bucket

1. Cloudflare Dashboard → **R2** → **Create bucket**
2. Name: `bt2-images` (or match `R2_BUCKET_NAME` in `.env`)

## 2. API token

1. R2 → **Manage R2 API tokens** → **Create API token**
2. Permissions: **Object Read & Write** on your bucket
3. Copy **Access Key ID** and **Secret Access Key**

## 3. Environment variables

```env
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=bt2-images
R2_PUBLIC_URL=https://pub-xxxx.r2.dev
```

`R2_ACCOUNT_ID` is on the R2 overview page (right column).

## 4. Public access

Uploaded images must be readable by the browser:

- Bucket **Settings** → **Public access** → allow and copy the `https://pub-....r2.dev` URL into `R2_PUBLIC_URL`, **or**
- Attach a **custom domain** to the bucket and set `R2_PUBLIC_URL` to that domain.

## 5. Test upload

1. Start backend: `npm start`
2. Open `http://localhost:4000/admin.html`
3. Upload a package image — the returned URL should load in a new tab.

## Limits

- Max upload size: 10 MB (configured in `index.js` multer limits)

Full stack setup: [NEON_R2_SETUP.md](./NEON_R2_SETUP.md)
