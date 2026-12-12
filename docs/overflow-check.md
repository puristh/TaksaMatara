# ตรวจ horizontal overflow ที่ฟอนต์ใหญ่ (fix/large-font-overflow)

วิธีตรวจ: Playwright (Chromium) เปิด build ผ่าน `vite preview` ตั้ง `localStorage.fontScale` แล้ววัด `documentElement.scrollWidth > clientWidth`

- ฟอนต์: 100% (normal), 150% (xxlarge), 175% (xxxlarge)
- viewport: 360 / 768 / 1280 px
- หน้า/สถานะที่ตรวจ (12 รายการ x 9 ชุดเงื่อนไข = 108 เคส):
  `#landing`, `#single` (ว่าง + มีผลวิเคราะห์), `#batch` (ว่าง + กรอกหมวดแล้วมีผลจัดอันดับ), `#five-element`, `#ayatana6`, `#birthday-compat`, `#compare` (ว่าง + กรอกครบ 2 ใบมีผลเปรียบเทียบ), `#font-licenses`
  (`#five-element` / `#ayatana6` เปิดตรงโดยไม่มี input จึงเป็นสถานะว่าง; หน้าผลของสองหน้านี้ไม่ได้ตรวจ)

## ก่อนแก้ (main 29262dc)

ล้น 7 จาก 108 เคส

| หน้า | ฟอนต์ | viewport | scrollWidth / clientWidth | ตัวที่ล้น |
|---|---|---|---|---|
| #compare+filled | 100% | 768 | 928 / 768 | DIV.compare-column winner |
| #font-licenses | 150% | 360 | 438 / 360 | DT. |
| #compare+filled | 150% | 768 | 1199 / 768 | DIV.compare-column winner |
| #compare+filled | 150% | 1280 | 1399 / 1280 | DIV.compare-column winner |
| #font-licenses | 175% | 360 | 493 / 360 | DT. |
| #compare+filled | 175% | 768 | 1338 / 768 | DIV.compare-column winner |
| #compare+filled | 175% | 1280 | 1538 / 1280 | DIV.compare-column winner |

## หลังแก้

ล้น 0 จาก 108 เคส

## สาเหตุและวิธีแก้ (CSS ใน `src/styles/theme.css` เท่านั้น)

- `#font-licenses` / `#about` (360px, 150–175%): `.font-license dl` ใช้คอลัมน์ `1fr` ซึ่งหดต่ำกว่า min-content ไม่ได้ → ใช้ `minmax(0, 1fr)` + `min-width: 0` + `overflow-wrap: anywhere` ที่ dt/dd
- `#compare` (ผลเปรียบเทียบ, 768/1280): `.compare-grid` คอลัมน์ `1fr` ถูกดันกว้างโดยกล่อง 3 ช่อง (`.detail-grid`) ในการ์ด → ให้ item ของกริดหดได้ (`min-width: 0`) และให้ `.compare-column .detail-grid` เรียงช่องตามความกว้างด้วย `auto-fit/minmax(min(100%, 9rem), 1fr)` (หน่วย rem: ที่ 100% ยังเป็น 3 ช่องเท่าเดิม ฟอนต์ใหญ่แล้วซ้อนเป็นแถว)
- ไม่แตะ `src/engine/` และไม่เปลี่ยนข้อความ/ผลคำนวณ
