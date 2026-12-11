# Deploy ขึ้น Cloudflare Pages

โปรเจกต์ Pages: **taksamatara** · โดเมน: **taksamatara.infinqura.com**

## เตรียมครั้งแรก (บนเครื่อง/เซิร์ฟเวอร์ที่จะ deploy)

1. `npm ci` (ติดตั้ง `wrangler` ซึ่งเป็น devDependency)
2. ตั้ง environment variable สองตัว (ห้ามเขียนลงไฟล์ในรีโป ห้าม commit):
   - `CLOUDFLARE_API_TOKEN` — API token ที่มีสิทธิ์ **Account → Cloudflare Pages → Edit**
   - `CLOUDFLARE_ACCOUNT_ID` — Account ID ของบัญชี Cloudflare

   ```bash
   export CLOUDFLARE_API_TOKEN=...   # ใส่ใน shell profile หรือ secret manager ของเซิร์ฟเวอร์
   export CLOUDFLARE_ACCOUNT_ID=...
   ```
3. ถ้ายังไม่มีโปรเจกต์ `taksamatara` บน Pages: สร้างผ่าน Dashboard (Workers & Pages → Create → Pages → Direct Upload) ด้วยชื่อ `taksamatara` หรือรัน `npx wrangler pages project create taksamatara --production-branch main`

## Deploy

```bash
npm run deploy
```

สคริปต์นี้รัน `npm run build` (tsc + vite build → `dist/`) แล้ว `wrangler pages deploy dist --project-name taksamatara --branch main`
(`--branch main` = deploy เป็น Production)

## ผูก custom domain

Cloudflare Dashboard → **Workers & Pages → taksamatara → Custom domains → Set up a custom domain** → ใส่ `taksamatara.infinqura.com`
(ถ้าโซน `infinqura.com` อยู่ใน Cloudflare บัญชีเดียวกัน ระบบเพิ่ม DNS record ให้เอง ไม่เช่นนั้นเพิ่ม CNAME ไปที่ `taksamatara.pages.dev`)

## หมายเหตุเรื่อง routing

เว็บใช้ **hash routing** (`/#single`, `/#batch` …) ทุกหน้าอยู่ที่ path `/` จึง **ไม่ต้องมี `public/_redirects`** (ไม่มี path จริงให้ fallback)
ถ้าวันหนึ่งเปลี่ยนเป็น path routing ต้องเพิ่ม `public/_redirects` ว่า `/* /index.html 200`

## ความปลอดภัย

- ห้าม commit token/secret · `.gitignore` กัน `.env*`, `.dev.vars` และ `.wrangler/` ไว้แล้ว
- โฟลเดอร์ `ref/` (ภาพป้ายจริง) ถูก ignore และไม่อยู่ใน `dist/` — ห้ามย้ายเข้า `public/`
