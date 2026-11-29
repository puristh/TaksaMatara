import { describe, expect, it } from 'vitest';
import css from './theme.css?raw';

/**
 * ข้อความไทยห้ามมี letter-spacing / text-transform: uppercase (สระและวรรณยุกต์แตก — theme ข้อ 2)
 * รายการจากการตรวจในเบราว์เซอร์ (ทุกหน้าหลัก 1280/390px): กฎ CSS ที่ครอบข้อความไทยอยู่
 * eyebrow ละตินล้วน (.eyebrow) คงเดิม — เฉพาะ .birthday-compat-eyebrow ("Taksa · ทักษา") ยกเลิก
 */
const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
function bodiesOf(selector: string): string[] {
  const out: string[] = [];
  for (const m of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].split(',').map((x) => x.trim()).includes(selector)) out.push(m[2]);
  }
  return out;
}
const THAI_RULES = [
  '.field label', '.verdict', '.auction-tag', '.popular-tag', '.detail-box .mode-label', '.dominant-badge', '.nav-brand',
  '.ranking-table th', '.five-element-plate', '.five-element-section-title', '.ayatana6-plate', '.ayatana6-section-title',
  '.birthday-compat-section-title', '.compare-slot-label', '.compare-supplementary-title',
];

describe('ข้อความไทยไม่มี letter-spacing/uppercase', () => {
  it.each(THAI_RULES)('%s', (sel) => {
    const bodies = bodiesOf(sel);
    expect(bodies.length, sel).toBeGreaterThan(0);
    for (const b of bodies) {
      expect(b).not.toMatch(/letter-spacing/);
      expect(b).not.toMatch(/text-transform:\s*uppercase/);
    }
  });
  it('.birthday-compat-eyebrow ยกเลิกค่าจาก .eyebrow · .eyebrow (ละติน) คงเดิม', () => {
    const b = bodiesOf('.birthday-compat-eyebrow').join('');
    expect(b).toMatch(/letter-spacing:\s*normal/);
    expect(b).toMatch(/text-transform:\s*none/);
    expect(bodiesOf('.eyebrow').join('')).toMatch(/letter-spacing:\s*0\.14em[\s\S]*text-transform:\s*uppercase/);
  });
});
