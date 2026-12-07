import { describe, expect, it } from 'vitest';
import appSource from '../App.tsx?raw';
import { SITE_DISCLAIMER_TEXT } from './SiteDisclaimer';

/**
 * copy/remove-duplicate-note: หน้า #single ไม่มีหมายเหตุเดิม "หมายเหตุ: ผลลัพธ์ทั้งหมดอ้างอิงจากความเชื่อเลขศาสตร์ไทย…"
 * อีกแล้ว (ซ้ำกับ disclaimer ใน footer ที่แสดงทุกหน้า) · หมายเหตุอื่น (.section-note ของหน้าเปรียบเทียบ) ไม่เกี่ยว
 */
describe('หมายเหตุซ้ำกับ disclaimer', () => {
  it('App.tsx ไม่มีหมายเหตุเดิมของหน้า #single', () => {
    expect(appSource).not.toContain('ผลลัพธ์ทั้งหมดอ้างอิงจากความเชื่อเลขศาสตร์ไทยที่รวบรวมจากหลายแหล่ง');
    expect(appSource).not.toContain('className="section-note"');
  });
  it('disclaimer ใน footer ยังอยู่ (ครั้งเดียว) และมีข้อความ', () => {
    expect(appSource.match(/<SiteDisclaimer \/>/g)).toHaveLength(1);
    expect(SITE_DISCLAIMER_TEXT).toContain('เพื่อความบันเทิงเท่านั้น');
  });
});
