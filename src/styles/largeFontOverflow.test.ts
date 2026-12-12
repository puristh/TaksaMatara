import { describe, expect, it } from 'vitest';
import css from './theme.css?raw';

/** กัน regression ของ horizontal overflow ที่ฟอนต์ 150–175% (ดู docs/overflow-check.md) — CSS only */
describe('large-font overflow guards', () => {
  it('.font-license dl: คอลัมน์ค่าหดได้ (minmax(0, 1fr)) และ dd ตัดคำยาว', () => {
    expect(css).toMatch(/\.font-license dl \{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.font-license dd \{[^}]*min-width:\s*0[^}]*overflow-wrap:\s*anywhere/);
  });
  it('.compare-grid: item หดได้ และกล่องรายละเอียดเรียงตามความกว้าง', () => {
    expect(css).toMatch(/\.compare-grid > \* \{\s*min-width:\s*0;/);
    expect(css).toMatch(/\.compare-column \.detail-grid \{\s*grid-template-columns:\s*repeat\(auto-fit, minmax\(min\(100%, 9rem\), 1fr\)\)/);
  });
});
