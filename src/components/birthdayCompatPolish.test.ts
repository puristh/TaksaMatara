import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BirthdayCompatPage,
  birthdayBackToSingleLabel,
  resolveBackPlate,
} from './BirthdayCompatPage';
import { PlateForm, resolvePlateFormInitial, PLATE_FORM_DEFAULTS } from './PlateForm';
import pageSource from './BirthdayCompatPage.tsx?raw';
import cssSource from '../styles/theme.css?raw';
import appSource from '../App.tsx?raw';

const plate = { frontDigit: 8, thaiLetters: ['ก', 'ก'] as [string, string], tailDigits: '9999' };
const noop = () => {};
const render = (props: object) =>
  renderToStaticMarkup(
    createElement(BirthdayCompatPage, { onBack: noop, backLabel: '← กลับไปวิเคราะห์เลขทะเบียน', ...props } as never),
  );

describe('#birthday-compat — ลิงก์กลับ #single ต้องมีทะเบียน', () => {
  it('เข้าตรงๆ (ไม่มีทะเบียน) ไม่แสดงลิงก์กลับ', () => {
    const html = render({ initialInput: null, plateAwareBack: true });
    expect(html).not.toContain('detail-page-back-link');
  });
  it('มาจาก #single พร้อมทะเบียน: แสดงข้อความมีทะเบียน', () => {
    const html = render({ initialInput: plate, plateAwareBack: true });
    expect(html).toContain('← ไปหน้าวิเคราะห์เลขทะเบียน เพื่อวิเคราะห์เลขทะเบียน 8 กก 9999 ต่อ');
  });
  it('ต้นทาง Batch (plateAwareBack ปิด) คงลิงก์เดิม', () => {
    const html = render({ initialInput: null, backLabel: '← กลับไปหน้า Batch ranking' });
    expect(html).toContain('← กลับไปหน้า Batch ranking');
  });
  it('resolveBackPlate: กรอกเองต้องครบทะเบียน+วันเกิด (canCompute) · มี initialInput ใช้ได้ทันที · ทะเบียนไม่ถูกต้อง = null', () => {
    const fields = { frontDigit: '8', letter1: 'ก', letter2: 'ก', tailDigits: '9999' };
    expect(resolveBackPlate({ hasInitialInput: false, isPlateValid: true, canCompute: false, fields })).toBeNull();
    expect(resolveBackPlate({ hasInitialInput: false, isPlateValid: true, canCompute: true, fields })).toEqual(plate);
    expect(resolveBackPlate({ hasInitialInput: true, isPlateValid: true, canCompute: false, fields })).toEqual(plate);
    expect(resolveBackPlate({ hasInitialInput: true, isPlateValid: false, canCompute: false, fields })).toBeNull();
  });
  it('ข้อความใช้ formatPlateText ไม่เติมเว้นวรรคเอง', () => {
    expect(birthdayBackToSingleLabel(plate)).toBe('← ไปหน้าวิเคราะห์เลขทะเบียน เพื่อวิเคราะห์เลขทะเบียน 8 กก 9999 ต่อ');
  });
  it('ลิงก์ของหน้าธาตุจีน/อายตนะ6 ไม่ถูกแตะ (ยังใช้ BACK_LABEL เดิม ไม่ผ่าน plateAwareBack)', () => {
    expect(appSource.match(/plateAwareBack/g)?.length).toBe(1);
  });
});

describe('PlateForm — prefill ทะเบียนที่ส่งกลับมา', () => {
  it('ไม่มี initialInput = ว่างเหมือนเดิม', () => {
    expect(resolvePlateFormInitial(null)).toEqual(PLATE_FORM_DEFAULTS);
    expect(resolvePlateFormInitial(undefined)).toEqual(PLATE_FORM_DEFAULTS);
  });
  it('มี initialInput = ช่องมีทะเบียนนั้น', () => {
    expect(resolvePlateFormInitial({ ...plate, province: 'กรุงเทพมหานคร' })).toEqual({
      frontDigit: '8', letter1: 'ก', letter2: 'ก', tailDigits: '9999', province: 'กรุงเทพมหานคร',
    });
    const html = renderToStaticMarkup(createElement(PlateForm, { onSubmit: noop, initialInput: plate }));
    expect(html).toContain('value="9999"');
  });
});

describe('#birthday-compat — ข้อความ/หัวหมวด (copy/birthday-compat-polish)', () => {
  it('ไม่มี eyebrow "Taksa · ทักษา"', () => {
    expect(render({ initialInput: null })).not.toContain('Taksa · ทักษา');
  });
  it('ข้อความหมายเหตุใหม่ และไม่มีข้อความเดิม', () => {
    const html = render({ initialInput: null });
    expect(html).toContain('ประเมินความสอดคล้องของตัวอักษรและตัวเลขบนป้ายทะเบียนตามหลักทักษาปกรณ์และพลังเงา');
    expect(html).toContain('ธาตุจีน หรืออายตนะ 6');
    // ค่าเดิม: "ระบบทักษา/พลังเงาเป็นศาสตร์สายเดียวกับเลขศาสตร์ไทย (Mode 1-3) …"
    expect(html).not.toContain('ระบบทักษา/พลังเงาเป็นศาสตร์สายเดียวกัน');
    expect(html).not.toContain('Mode 1-3');
  });
  it('หัวหมวดไม่มี "Mode 6 ·" / "Mode 7 ·" และใช้ขนาดเดียวกับ "ผลรวมค่าพลัง:"', () => {
    expect(pageSource).toContain('>ทักษาปกรณ์/กาลกิณี</div>');
    expect(pageSource).toContain('>พลังเงา</div>');
    expect(pageSource).not.toMatch(/Mode [67] ·/);
    const body = (sel: string) => cssSource.match(new RegExp(`${sel.replace('.', '\\.')} \\{([^}]*)\\}`))![1];
    const size = (b: string) => b.match(/font-size:\s*([^;]+);/)![1];
    expect(size(body('.birthday-compat-section-title'))).toBe(size(body('.birthday-compat-total-power')));
  });
});
