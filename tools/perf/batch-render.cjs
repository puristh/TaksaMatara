#!/usr/bin/env node
/*
 * เครื่องมือ dev: วัดเวลา render หน้า #batch (1 กข Top 30) บนเบราว์เซอร์จริง — ไม่ใช่เทสต์ ไม่ผูกกับ vitest/CI
 * (ตัวเลขแกว่งตามเครื่อง จึงไม่ใส่ในเทสต์ที่รันทุกครั้ง)
 *
 * ไม่เพิ่ม dependency: ใช้ playwright-core + Chromium ที่มีอยู่ในเครื่อง ระบุผ่าน env
 *   PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core  CHROME=/path/to/chrome
 * ขั้นตอน: npm run build → npx vite preview --port 4188 --strictPort (เปิดค้างไว้อีกหน้าต่าง)
 *          → node tools/perf/batch-render.cjs [baseUrl=http://localhost:4188/] [runs=5]
 * (ห้ามใช้พอร์ต 8765)
 *
 * ทุกรอบเป็น cold load: context ใหม่ (ไม่มี cache/localStorage) → เปิดหน้า → กรอก 1 กข → กด "30"
 * กรณี: ความกว้าง 1280 / 390 × โหมดทั่วไป / โหมดคัดเข้ม (?strict=1)
 *
 * สิ่งที่วัด (ms, นาฬิกา performance.now ในหน้า):
 *  - fcp:        First Contentful Paint ของการโหลดหน้า (PerformanceObserver 'paint')
 *  - top10Commit: กรอกอักษรตัวที่ 2 (event input) → DOM มีแถวผลลัพธ์ครบ 10 แถว (MutationObserver)
 *                รวมเวลาคำนวณ engine ทุกเลขท้าย 2/3/4 หลัก + React commit
 *  - top30Commit: คลิกปุ่ม "30" (event click) → DOM มีแถวครบ 30 แถว (MutationObserver) = คำนวณใหม่ + React commit
 *  - top30Paint:  คลิก "30" → เฟรมถัดไปหลัง commit (rAF ซ้อน 2 ชั้น ≈ เฟรมที่วาดแถวครบแล้ว)
 *  - longTasks:   ผลรวม long task (>50ms) ระหว่างคลิก "30" ถึง top30Paint
 */
const path = require('path');
const pwPath = process.env.PLAYWRIGHT_CORE;
const chrome = process.env.CHROME;
if (!pwPath || !chrome) {
  console.error('ต้องตั้ง env PLAYWRIGHT_CORE และ CHROME (ดูคอมเมนต์หัวไฟล์)');
  process.exit(2);
}
const { chromium } = require(path.resolve(pwPath));
const base = process.argv[2] || 'http://localhost:4188/';
const runs = Number(process.argv[3] || 5);

const INIT = `
  window.__perf = { fcp: null, longTasks: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__perf.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.longTasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  window.__waitRows = (n, t0) => new Promise((resolve) => {
    const done = () => {
      const commit = performance.now() - t0;
      requestAnimationFrame(() => requestAnimationFrame(() => resolve({ commit, paint: performance.now() - t0 })));
    };
    if (document.querySelectorAll('[data-ranking-row]').length === n) return done();
    const mo = new MutationObserver(() => {
      if (document.querySelectorAll('[data-ranking-row]').length === n) { mo.disconnect(); done(); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  });
`;

async function once(browser, width, strict) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const p = await ctx.newPage();
  await p.addInitScript(INIT);
  await p.goto(`${base}${strict ? '?strict=1' : ''}#batch`, { waitUntil: 'load' });
  await p.waitForSelector('#rankLetter2');
  await p.fill('#rankFrontDigit', '1');
  await p.fill('#rankLetter1', 'ก');
  // อักษรตัวที่ 2 → แถว Top 10
  const top10 = await p.evaluate(() => {
    const el = document.getElementById('rankLetter2');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const t0 = performance.now();
    const w = window.__waitRows(10, t0);
    setter.call(el, 'ข');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return w;
  });
  await p.waitForTimeout(300);
  const top30 = await p.evaluate(async () => {
    const btn = [...document.querySelectorAll('.limit-buttons button')].find((b) => b.textContent.trim() === '30');
    const t0 = performance.now();
    const w = window.__waitRows(30, t0);
    btn.click();
    const r = await w;
    const long = window.__perf.longTasks.filter(([s]) => s >= t0 - 1).reduce((a, [, d]) => a + d, 0);
    return { ...r, long, start: t0 };
  });
  const fcp = await p.evaluate(() => window.__perf.fcp);
  const strictOn = await p.evaluate(() => !!document.querySelector('.strict-mode-pill'));
  const layout = await p.evaluate(() => (document.querySelector('.ranking-table') ? 'table' : 'compact'));
  await ctx.close();
  return { fcp, top10Commit: top10.commit, top30Commit: top30.commit, top30Paint: top30.paint, longTasks: top30.long, strictOn, layout };
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (xs) => `median ${median(xs).toFixed(1)} (ช่วง ${Math.min(...xs).toFixed(1)}–${Math.max(...xs).toFixed(1)})`;

(async () => {
  const browser = await chromium.launch({ executablePath: chrome });
  const out = [];
  for (const width of [1280, 390]) for (const strict of [false, true]) {
    const rs = [];
    for (let i = 0; i < runs; i++) rs.push(await once(browser, width, strict));
    const row = { width, mode: strict ? 'strict (?strict=1)' : 'ทั่วไป', layout: rs[0].layout, modeOk: rs.every((r) => r.strictOn === strict) /* ป้าย "โหมดคัดเข้ม" ตรงกับกรณีที่วัด */ };
    for (const k of ['fcp', 'top10Commit', 'top30Commit', 'top30Paint', 'longTasks']) row[k] = fmt(rs.map((r) => r[k]));
    row.raw = rs.map((r) => Math.round(r.top30Paint));
    out.push(row);
    console.log(JSON.stringify(row));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
