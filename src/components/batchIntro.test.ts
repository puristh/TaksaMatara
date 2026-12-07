import { describe, expect, it } from 'vitest';
import appSource from '../App.tsx?raw';

describe('#batch — หัวหน้าหน้า (copy/batch-intro)', () => {
  // ตัด comment ค่าเดิมใน JSX ออกก่อนตรวจ
  const batch = appSource
    .slice(appSource.indexOf("view === 'batch'"), appSource.indexOf('<RankingPanel'))
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  it('ไม่มี eyebrow "BATCH RANKING" แล้ว', () => {
    expect(batch).not.toMatch(/BATCH RANKING/i);
    expect(batch).toContain('<h1>คัดเลขเด่นประจำหมวด</h1>');
  });
  it('ประโยคอธิบายใหม่ และไม่มีข้อความเดิม', () => {
    expect(batch).toContain('ค้นหาและจัดอันดับป้ายทะเบียนที่น่าจองในหมวดเป้าหมาย แยกตามรูปแบบ 2, 3 และ 4 หลัก');
    expect(batch).toContain('เรียงจากสูงไปต่ำ');
    // ค่าเดิม: "สแกนหาและจัดอันดับเลขทะเบียนที่ลงตัวที่สุดในหมวดเป้าหมาย แยกตามความยาว 2, 3 และ 4 หลัก"
    expect(batch.replace(/\s+/g, ' ')).not.toContain('สแกนหาและจัดอันดับเลขทะเบียนที่ลงตัวที่สุด');
    expect(batch).not.toContain('น้ำหนักสูงสุด');
  });
});
