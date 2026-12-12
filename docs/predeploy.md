# เช็กลิสต์ก่อน deploy (chore/predeploy-checks)

ฐาน: main `29262dc` · ตรวจด้วย axe-core 4.12 (ผ่าน Playwright บน `vite preview`, ธีมมืด, 1280px และ 360px) + อ่านโค้ด ·
ยังไม่ได้ deploy และยังไม่ได้ทดสอบบน Cloudflare Pages จริง

## ที่แก้ใน branch นี้ (เสี่ยงต่ำ)

| รายการ | ไฟล์ | หมายเหตุ |
|---|---|---|
| landmark: `<header>`, `<nav aria-label="เมนูหลัก">`, `<main>` (+ `<footer>` เดิม) | `src/App.tsx` | axe: `landmark-one-main` + `region` (16/16 หน้า) หายหมด · ไม่เปลี่ยน class/CSS/ข้อความ (เทสต์ 1796 ผ่านเท่าเดิม) |
| `<title>`, `meta description`, `theme-color`, `og:type/site_name/locale/title/description` | `index.html` | `theme-color` = `--paper` ของธีมมืด (`#080604`) ไม่เพิ่มสีใหม่ · ข้อความ description ใช้กรอบ "ความเชื่อส่วนบุคคล/ประกอบการตัดสินใจ/ความบันเทิง" ตาม disclaimer |
| `preconnect` ไป `fonts.gstatic.com` (crossorigin) | `index.html` | ไฟล์ฟอนต์ Google โหลดจากโดเมนนี้ |
| `<noscript>` | `index.html` | แจ้งว่าต้องเปิด JavaScript (ตอนนี้หน้าจะว่างเปล่า) |
| `public/_headers` | `public/_headers` | `/assets/*` แคช 1 ปี + immutable (ไฟล์มี hash) · `nosniff`, `Referrer-Policy`, `Permissions-Policy` ทั้งเว็บ |

## ผลตรวจ accessibility

- **คอนทราสต์**: axe ไม่พบ `color-contrast` ใน 8 หน้า/สถานะ × 2 ขนาดจอ (landing, single + ผล, batch + ผล, compare + ผล, five-element, ayatana6, birthday-compat, font-licenses) · มีเทสต์อัตราส่วนของ disclaimer อยู่แล้ว
- **label ฟอร์ม**: ทุก input มี `<label htmlFor>` · ไม่พบ `label`/`button-name`/`aria-*` ผิดจาก axe
- **alt / รูป**: ไม่มี `<img>` · ภาพป้ายเป็น SVG `role="img"` + `aria-label` (มีชื่อจังหวัด) · โลโก้เป็น `aria-hidden`
- **ลำดับ focus** (กด Tab บน #single, #compare): ปุ่มปรับขนาดตัวอักษร → เมนู → ฟอร์มตามลำดับบนจอ → ปุ่มส่ง → ตัวกรอง; ทุกตัวมี focus ring · ปุ่มลดขนาดตัวอักษรถูก disable ที่ 100% จึงข้าม (ถูกต้อง)
- **zoom**: viewport ไม่ห้าม zoom (`user-scalable` ไม่ถูกตั้ง) · ฟอนต์ 100–175% ดู `docs/overflow-check.md` (branch `fix/large-font-overflow`)

## ที่เหลือ (ไม่ได้แก้ — ต้องตัดสินใจ/เสี่ยงกว่า)

### ต้องการข้อมูลหรือการตัดสินใจจากเจ้าของ
- **`og:image`, `og:url`, `<link rel="canonical">`**: ต้องมีภาพ 1200×630 และโดเมนจริง (`taksamatara.infinqura.com` ตาม `docs/DEPLOY.md`) — ไม่ได้ใส่เพื่อไม่ให้เดา URL
- **การจัดทำดัชนี (SEO)**: ยังไม่มี `robots.txt`/sitemap · ถ้าอยากซ่อนจนกว่าจะพร้อม ให้ใส่ `<meta name="robots" content="noindex">` หรือ header `X-Robots-Tag` ชั่วคราว
- **ฟอนต์จาก Google Fonts** (Sarabun, IBM Plex Mono, Cormorant Garamond): โหลดจากภายนอก → ผู้ใช้ถูกส่งไปยัง Google (ประเด็นความเป็นส่วนตัว/PDPA) และบล็อกการ render · ทางเลือก: self-host (ฟอนต์ทั้งสามเป็น OFL) — ถ้า self-host ต้องเพิ่มลงรายการใบอนุญาตฟอนต์ด้วย
- **Content-Security-Policy**: ยังไม่ตั้ง เพราะมี inline script ใน `index.html` (ตั้ง font scale ก่อน paint) และโหลด Google Fonts · ตั้งได้หลังตัดสินเรื่องฟอนต์ (ใช้ hash ของ inline script หรือย้ายเป็นไฟล์)
- **ข้อความที่ต้องตรวจก่อนเปิด**: ดู `docs/copy-audit.md` (branch `audit/thai-copy`) โดยเฉพาะข้อความที่อ่านเป็นสัญญา/สุขภาพ

### Bundle / code splitting
- ตอนนี้: `index.js` 244.85 kB (gzip 83.21 kB), `index.css` 40.08 kB (gzip 7.71 kB), ฟอนต์ป้าย (woff2) รวม ~58 kB โหลดเมื่อใช้ — ชิ้นเดียว ไม่แยก
- ทำได้ง่าย: `React.lazy` + `Suspense` สำหรับหน้าที่เข้าน้อย (`FiveElementPage`, `Ayatana6Page`, `BirthdayCompatPage`, `FontLicensesPage`, `ComparePage`) · **ยังไม่ได้ทำ/ไม่ได้วัดผลประหยัด** เพราะเทสต์หลายไฟล์อ่านซอร์ส `App.tsx` ตรง ๆ (regex ของ import/JSX) ต้องแก้เทสต์คู่กัน และเว็บเล็กอยู่แล้ว (83 kB gzip) — แนะนำทำเมื่อมีหน้าใหม่เพิ่ม

### Cloudflare Pages: 404 / redirect
- เว็บใช้ hash routing ทุกหน้าอยู่ที่ `/` → ไม่ต้องมี `_redirects` · hash ที่ไม่รู้จักตกไปหน้า landing (`viewFromHash`)
- ไม่มี `404.html` → ตามเอกสาร Pages จะตอบ `index.html` (200, โหมด SPA) กับ path ที่ไม่มีไฟล์ (เช่น `/abc`) จึงเห็นหน้า landing แทน 404 จริง · **ยังไม่ได้ทดสอบบน Pages จริง** — ถ้าต้องการ 404 จริง ให้เพิ่ม `public/404.html` (ข้อความไทย + ลิงก์กลับ `/`) แต่ต้องตัดสินใจเรื่อง copy
- ถ้ามี `www` หรือโดเมนอื่น ให้ตั้ง redirect ที่ Cloudflare (Bulk Redirects) ไม่ใช่ใน repo

### Accessibility (เล็กน้อย / ควรทดสอบเพิ่ม)
- `th[aria-label="การดำเนินการ"]` ว่างในตาราง Batch → axe `empty-table-header` (minor) · แก้ได้ด้วยข้อความ visually-hidden (ต้องมี class ใหม่ใน CSS)
- เนื้อหาใน `<main>` (`App.tsx`) ยังไม่ได้ย่อหน้าเพิ่ม 1 ระดับ เพื่อลด diff — ถ้าต้องการจัดรูปแบบให้รัน prettier ในไฟล์นั้น
- ไม่ได้ตรวจ: ธีมสว่าง (โค้ดยังอยู่ แต่ `data-theme="dark"` ถูกล็อกใน `index.html`), `prefers-reduced-motion` (ไม่พบ media query ใน CSS — มีเฉพาะ transition เล็ก ๆ), ขนาด touch target ที่ 360px, การทดสอบกับ screen reader จริง, หน้า #five-element / #ayatana6 / #birthday-compat ในสถานะที่มีผลลัพธ์

### อื่น ๆ
- `npm audit`: 6 รายการ (vitest/vite/esbuild — dev dependency ไม่ได้ส่งไปกับ dist) แก้ต้องอัปเกรด major ของ vitest/vite
- `npm ci` เตือน install-scripts ของ `wrangler` (`workerd`, `esbuild`) ที่ npm ไม่ได้รันให้ — `wrangler pages deploy` ควรทำงานได้ แต่ยังไม่ได้ลอง deploy จริง
- ไม่มี `manifest.webmanifest` (ไม่จำเป็นถ้าไม่ทำ PWA) · ไอคอน favicon/apple-touch/192 มีครบ
- ไม่มี analytics/ตัวติดตามใด ๆ ในโค้ด
