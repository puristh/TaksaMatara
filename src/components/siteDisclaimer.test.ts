import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SITE_DISCLAIMER_TEXT, SiteDisclaimer } from './SiteDisclaimer';
import appSource from '../App.tsx?raw';
import css from '../styles/theme.css?raw';

/**
 * ข้อความปฏิเสธความรับผิดชอบที่มองเห็นได้ (ร่าง รอตรวจ — ยังไม่ผ่านการตรวจทางกฎหมาย)
 * - ข้อความตรงตามร่างทุกตัวอักษร · คอมโพเนนต์เดียว ไม่มีสำเนาที่อื่น
 * - อยู่ใน <footer> ของ App นอกเงื่อนไขเลือก view → แสดงทุกหน้า (หน้าแรก, #single, #batch, เปรียบเทียบ, วันเกิด, ธาตุจีน, อายตนะ6, ใบอนุญาตฟอนต์)
 */
const DRAFT =
  'ผลการวิเคราะห์ในเว็บไซต์นี้จัดทำตามหลักเลขศาสตร์และความเชื่อส่วนบุคคล เพื่อเป็นข้อมูลประกอบการตัดสินใจและเพื่อความบันเทิงเท่านั้น ไม่ใช่การรับรองโชคลาภ มูลค่า หรือราคาซื้อขายของป้ายทะเบียน "คะแนนประเมินตามเกณฑ์ตลาด" สะท้อนหลักที่นิยมใช้กันในตลาด ไม่ใช่ราคาประเมิน ผู้ใช้ควรใช้วิจารณญาณของตนเองก่อนซื้อขาย ผู้พัฒนาไม่รับผิดชอบต่อความเสียหายใด ๆ ที่เกิดจากการใช้ข้อมูลนี้';

const sources = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('SiteDisclaimer', () => {
  it('ข้อความตรงตามร่างทุกตัวอักษร และ render เป็นย่อหน้า .site-disclaimer', () => {
    expect(SITE_DISCLAIMER_TEXT).toBe(DRAFT);
    expect(renderToStaticMarkup(createElement(SiteDisclaimer))).toBe(
      `<p class="site-disclaimer">${DRAFT.replace(/"/g, '&quot;')}</p>`,
    );
  });

  it('ข้อความอยู่ในไฟล์เดียว (SiteDisclaimer.tsx) — ไม่ก๊อปหลายที่', () => {
    const files = Object.entries(sources)
      .filter(([f, src]) => !f.endsWith('.test.ts') && src.includes('ไม่ใช่ราคาประเมิน'))
      .map(([f]) => f);
    expect(files).toEqual(['./SiteDisclaimer.tsx']);
  });

  it('source มีคอมเมนต์ "ร่าง รอตรวจ"', () => {
    expect(sources['./SiteDisclaimer.tsx']).toContain('ร่าง รอตรวจ');
  });

  it('ใช้ใน <footer className="app-footer"> ซึ่งอยู่หลังเงื่อนไขเลือก view ทั้งหมด → ทุกหน้า', () => {
    const footer = appSource.indexOf('<footer className="app-footer">');
    const footerEnd = appSource.indexOf('</footer>', footer);
    const lastView = appSource.lastIndexOf(') : null}');
    expect(footer).toBeGreaterThan(lastView);
    expect(appSource.slice(footer, footerEnd)).toContain('<SiteDisclaimer />');
    expect(appSource.match(/<SiteDisclaimer \/>/g)).toHaveLength(1);
    for (const v of ['landing', 'single', 'batch', 'five-element', 'ayatana6', 'birthday-compat', 'compare']) {
      expect(appSource.indexOf(`view === '${v}'`), v).toBeLessThan(footer);
    }
  });

  it('CSS: ตัวเล็ก ไม่มี letter-spacing ใช้ --ink-soft (contrast บน --paper ธีมมืด ≥ 4.5)', () => {
    const body = css.slice(css.indexOf('.site-disclaimer {'), css.indexOf('}', css.indexOf('.site-disclaimer {')));
    expect(body).toMatch(/font-size:\s*0\.75rem/);
    expect(body).not.toMatch(/letter-spacing|text-transform/);
    expect(body).toMatch(/color:\s*var\(--ink-soft\)/);
    const dark = css.slice(css.indexOf("[data-theme='dark'] {"));
    const v = (k: string) => dark.match(new RegExp(`${k}:\\s*(#[0-9a-fA-F]{6})`))![1];
    const lum = (h: string) => {
      const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const [a, b] = [lum(v('--ink-soft')), lum(v('--paper'))].sort((x, y) => y - x);
    expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
