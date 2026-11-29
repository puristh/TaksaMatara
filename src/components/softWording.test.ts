import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ModeDetailPanel, patternTag, TIER4_SOFT_NAME } from './ModeDetailPanel';
import { RankingStrategyContext } from './RankingStrategyContext';
import { calculateMode1 } from '../engine/mode1';
import { calculateMode2 } from '../engine/mode2';
import { calculateMode3 } from '../engine/mode3';
import type { PlateInput, RankingStrategy } from '../engine/types';
import appSource from '../App.tsx?raw';

/**
 * fix/soft-wording — ถ้อยคำที่ UI เป็นเจ้าของ (ไม่แตะคำแปลคู่เลข/MODE1_TIER_EXPLANATION ซึ่งเป็นข้อมูล)
 * - ป้าย Tier 4 ในกล่อง Pattern: โหมดทั่วไป = "มีองค์ประกอบที่ควรระวัง" สีกลาง (--mid) · โหมดคัดเข้มคงเดิม ("Tier 4" สีแดง)
 * - หน้าเลขเดี่ยว (ซ่อนเลขประมูล): "ติดกลุ่มเลขที่ควรพิจารณา" · โหมดคัดเข้มคง "ติดกลุ่มเลขเสีย"
 */
const plate = (tailDigits: string): PlateInput => ({ frontDigit: 1, thaiLetters: ['ก', 'ข'], tailDigits });
const panel = (strategy: RankingStrategy, tail: string) => {
  const input = plate(tail);
  return renderToStaticMarkup(
    createElement(
      RankingStrategyContext.Provider,
      { value: strategy },
      createElement(ModeDetailPanel, { input, mode1: calculateMode1(input), mode2: calculateMode2(tail), mode3: calculateMode3(input) }),
    ),
  );
};
const patternBox = (html: string) => html.slice(html.indexOf('วิเคราะห์คู่เลขที่ปรากฏ'), html.indexOf('สรุปพลังผลรวมเฉพาะชุดตัวเลข'));

describe('ป้าย Tier 4 ในกล่อง Pattern', () => {
  it('patternTag: ทั่วไป = ชื่อนุ่มนวล + สีกลาง · คัดเข้ม = "Tier 4" สีแดง · Tier อื่นไม่เปลี่ยน', () => {
    expect(patternTag('tier4', 'market-first')).toEqual({ text: TIER4_SOFT_NAME, tone: 'mid' });
    expect(patternTag('tier4', 'strict')).toEqual({ text: 'Tier 4', tone: 'bad' });
    expect(patternTag('tier1', 'market-first')).toEqual({ text: 'Tier 1', tone: 'good' });
    expect(TIER4_SOFT_NAME).toBe('มีองค์ประกอบที่ควรระวัง');
  });

  it('1 กข 4512 (คู่หลัก 12 = Tier 4) โหมดทั่วไป: ไม่มีคำว่า เสีย/ไม่ดี ในกล่อง Pattern และป้ายใช้สีกลาง', () => {
    const box = patternBox(panel('market-first', '4512'));
    expect(box).toContain('12 = Tier 4 (มีองค์ประกอบที่ควรระวัง)');
    expect(box).toContain('background:var(--mid-bg);color:var(--mid)">มีองค์ประกอบที่ควรระวัง</span>');
    expect(box).not.toMatch(/เสีย|ไม่ดี|อัปมงคล|var\(--bad/);
  });

  it('1 กข 4512 โหมดคัดเข้ม: ถ้อยคำและสีเดิม', () => {
    const box = patternBox(panel('strict', '4512'));
    expect(box).toContain('12 = Tier 4 (ไม่ดี)');
    expect(box).toContain('background:var(--bad-bg);color:var(--bad)">Tier 4</span>');
    expect(box).toContain('คู่เสียชนะ');
  });
});

describe('หน้าเลขเดี่ยว: ข้อความซ่อนเลขประมูล', () => {
  it('โหมดทั่วไปใช้ "ติดกลุ่มเลขที่ควรพิจารณา" · คัดเข้มคง "ติดกลุ่มเลขเสีย" · ข้อความใน JSX ไม่มี "เลขเสีย" ตรง ๆ แล้ว', () => {
    expect(appSource).toContain("rankingStrategy === 'strict' ? 'ติดกลุ่มเลขเสีย' : 'ติดกลุ่มเลขที่ควรพิจารณา'");
    const jsx = appSource.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(jsx.match(/ติดกลุ่มเลขเสีย/g)).toHaveLength(1); // เฉพาะในตัวแปรของโหมดคัดเข้ม
    expect(jsx.match(/\{auctionConflictGroup\}/g)).toHaveLength(2);
  });
});
