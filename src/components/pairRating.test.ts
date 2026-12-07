// [copy/labels-polish] คำตัดสินที่แสดง (pill/aria-label/การ์ด/ข้อความสรุป) เปลี่ยนจาก "ใช้ได้"/"ไม่ควรใช้" เป็น "แนะนำ"/"ไม่แนะนำ" — expectation และชื่อเทสต์ในไฟล์นี้ที่ใช้คำใหม่ เดิมเป็นคำเก่าทั้งหมด (ค่าตรรกะ verdict เดิม ไม่เปลี่ยน)
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles/theme.css?raw';
import { dominantPairLine, ModeDetailPanel } from './ModeDetailPanel';
import { RankingStrategyContext } from './RankingStrategyContext';
import { RankingPanel } from './RankingPanel';
import type { BatchReturnState, RankingLayout } from './RankingPanel';
import {
  cautionPairCount,
  PAIR_RATING_BY_TIER,
  PAIR_RATING_LABEL,
  pairBreakdown,
  pairRatingText,
  patternTags,
} from './pairRating';
import { TIER2_5 } from '../data/lookupTables';
import { calculateMode1 } from '../engine/mode1';
import { calculateMode2 } from '../engine/mode2';
import { calculateMode3 } from '../engine/mode3';
import { calculateRankingScore, generateTopCandidates } from '../engine/ranking';
import { resolvePlateVerdict } from '../engine/combine';
import { formatPlateText } from '../engine/plateText';
import type { PlateInput, RankingStrategy, TierKey } from '../engine/types';

/**
 * feat/pair-rating-labels — TaksaMatra Pair Scoring v1.1 เฉพาะส่วนแสดงผล (ไม่เปลี่ยนคะแนน/อันดับ)
 * 1) ป้ายระดับ mapping จุดเดียว (pairRating.ts) · 2) Pair Breakdown · 3) Pattern Tags จากตัวตรวจเดิม
 */
const plate = (tailDigits: string): PlateInput => ({ frontDigit: 1, thaiLetters: ['ก', 'ข'], tailDigits });
const panel = (tail: string, strategy: RankingStrategy = 'market-first') => {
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
const chips = (html: string) =>
  [...patternBox(html).matchAll(/<li class="pair-rating pair-rating--(\w+)">(.*?)<\/li>/g)].map((m) => [m[1], m[2].replace(/<span class="pair-rating-label">(.*?)<\/span>/, '$1')]);

describe('1) ป้ายระดับ (mapping จุดเดียว)', () => {
  it('Tier 1 = EXCELLENT (ดีเยี่ยม) · Tier 2/2.5 = FAVORABLE (ส่งเสริม) · Tier 3 = NEUTRAL (ปานกลาง) · Tier 4 = CAUTION (ควรระวัง)', () => {
    const all: Record<TierKey, string> = {
      tier1: 'EXCELLENT (ดีเยี่ยม)',
      tier2: 'FAVORABLE (ส่งเสริม)',
      tier2_5: 'FAVORABLE (ส่งเสริม)',
      tier3: 'NEUTRAL (ปานกลาง)',
      tier4: 'CAUTION (ควรระวัง)',
    };
    for (const [tier, text] of Object.entries(all)) expect(pairRatingText(tier as TierKey)).toBe(text);
    expect(new Set(Object.values(PAIR_RATING_BY_TIER)).size).toBe(4);
  });

  it('Tier 2 กับ 2.5 ป้ายเดียวกันแต่คะแนนข้างหลังยังต่างกัน 10 (4 กับ 3 × 10) — สูตรเดิม', () => {
    const input = plate('14'); // ใช้ mode1/mode3 ชุดเดียวกัน เปลี่ยนเฉพาะ tier ของ mode2
    const m1 = calculateMode1(input);
    const m3 = calculateMode3(input);
    const withTier = (tier: TierKey) => ({ ...calculateMode2('14'), tier });
    expect(calculateRankingScore(m1, withTier('tier2'), m3)! - calculateRankingScore(m1, withTier('tier2_5'), m3)!).toBe(10);
    expect(calculateRankingScore(m1, withTier('tier1'), m3)! - calculateRankingScore(m1, withTier('tier4'), m3)!).toBe(50);
  });

  it('สี 4 ระดับใช้ token ของธีมเท่านั้น (ไม่มี hex ใหม่) และแยกกัน · CAUTION ใช้แดงหม่นของธีม เส้นประ ไม่ใช่พื้นแดงทึบ', () => {
    const rule = (r: string) => css.match(new RegExp(`\\.pair-rating--${r} \\{([^}]*)\\}`))![1];
    const looks = ['excellent', 'favorable', 'neutral', 'caution'].map((r) => {
      const body = rule(r);
      expect(body, r).not.toMatch(/#[0-9a-fA-F]{3,8}|rgb/);
      return body.replace(/\s+/g, ' ').trim();
    });
    expect(new Set(looks).size).toBe(4);
    expect(rule('caution')).toMatch(/background: var\(--bad-bg\)/);
    expect(rule('caution')).toMatch(/border-style: dashed/);
  });

  it('โหมดคัดเข้มใช้ป้ายชุดเดียวกัน · พฤติกรรมเดิม: 2 กข 4589 (มีคู่ 58) = "ไม่แนะนำ" ในโหมดคัดเข้ม, "แนะนำ" ในโหมดทั่วไป', () => {
    expect(chips(panel('4589', 'strict'))).toEqual(chips(panel('4589')));
    // [fix/mode1-sum-table] เดิมใช้ 2 กข 4589 (ผลรวม 31 = ดี) — 31 ย้ายไป MODE1_BAD จึงใช้ 2 กซ 4589 (ผลรวม 36 = ดีมาก) แทน
    const input: PlateInput = { frontDigit: 2, thaiLetters: ['ก', 'ซ'], tailDigits: '4589' }; // ผลรวม 36 = ดีมาก (Mode1 ไม่ตัดสิน)
    expect(resolvePlateVerdict(calculateMode1(input), calculateMode2('4589'), 'strict')).toBe(false);
    expect(resolvePlateVerdict(calculateMode1(input), calculateMode2('4589'), 'market-first')).toBe(true);
  });

  it('บรรทัดคู่หลักแสดงข้อความเดียวกับ dominantPairLine() (ป้ายห่อ span ไม่ตัดกลางคำ)', () => {
    for (const tail of ['4516', '4512', '1245']) {
      const meaning = patternBox(panel(tail)).match(/<div class="meaning">(.*?)<\/div>/)![1].replace(/<[^>]+>/g, '');
      expect(meaning).toBe(dominantPairLine(calculateMode2(tail)));
    }
  });

  it('ไม่มีป้าย "Tier N" ในกล่อง Pattern แล้ว (ทุกระดับ)', () => {
    for (const tail of ['45', '14', '16', '17', '12']) expect(patternBox(panel(tail))).not.toMatch(/Tier [1-4]/);
  });
});

describe('2) Pair Breakdown', () => {
  it('4589 = [45: ดีเยี่ยม] [58: ควรระวัง] [89: ดีเยี่ยม] ตามตำแหน่ง · พบคู่ควรระวัง 1 ตำแหน่ง', () => {
    const html = panel('4589');
    expect(chips(html)).toEqual([
      ['excellent', '45: ดีเยี่ยม'],
      ['caution', '58: ควรระวัง'],
      ['excellent', '89: ดีเยี่ยม'],
    ]);
    expect(patternBox(html)).toContain('<p class="pair-caution-count">พบคู่ควรระวัง 1 ตำแหน่ง</p>');
  });

  it('คู่ Tier 2.5 แสดงโน้ตจากตารางเดิม (TIER2_5) ต่อท้าย ตรงตัวอักษร', () => {
    expect(pairBreakdown(calculateMode2('4516')).map((b) => b.note)).toEqual([undefined, undefined, TIER2_5['16']]);
    expect(chips(panel('4516')).at(-1)).toEqual(['favorable', `16: ส่งเสริม<span class="pair-rating__note"> · ${TIER2_5['16']}</span>`]);
    expect(pairBreakdown(calculateMode2('32'))[0].note).toBe(TIER2_5['32']);
  });

  it('นับตามตำแหน่ง (1212 = 3 ตำแหน่ง) · ไม่มีคู่ควรระวัง = ไม่แสดงบรรทัดจำนวน', () => {
    expect(cautionPairCount(calculateMode2('1212'))).toBe(3);
    expect(patternBox(panel('1212'))).toContain('พบคู่ควรระวัง 3 ตำแหน่ง');
    expect(patternBox(panel('4559'))).not.toContain('pair-caution-count');
  });

  it('ทุกหน้าที่แสดงรายละเอียดป้ายใช้กล่องเดียวกัน: แถวขยายของ Batch แสดงชิปครบทุกคู่', () => {
    const html = renderToStaticMarkup(
      createElement(RankingPanel as (p: { restoreState?: BatchReturnState; layout?: RankingLayout; initialExpanded?: string[] }) => ReturnType<typeof RankingPanel>, {
        restoreState: { frontDigit: '1', letter1: 'ก', letter2: 'ข', excludeAuction: false, rowLimit: 10, favoriteDigits: ['', '', '', ''], targetTails: ['4589', '', '', '', '', '', '', '', '', ''] },
        layout: 'table',
        initialExpanded: ['target-0'],
      }),
    );
    expect(html).toContain('<li class="pair-rating pair-rating--caution"><span class="pair-rating-label">58: ควรระวัง</span></li>');
    expect(html).toContain('<li class="pair-rating pair-rating--excellent"><span class="pair-rating-label">89: ดีเยี่ยม</span></li>');
  });
});

describe('3) Pattern Tags (ตัวตรวจเดิม · ไม่บวกคะแนน)', () => {
  it.each([
    ['999', ['เลขตอง']],
    ['9999', ['เลขโฟร์']],
    ['9559', ['เลขหาบ', 'เลขสวย']],
    ['456', ['เลขเรียง']],
    ['8899', ['เลขเบิ้ลคู่', 'เลขสวย']],
    ['59', ['เลขสวย']],
    ['17', []],
  ] as const)('%s → %j', (tail, tags) => {
    expect(patternTags(tail)).toEqual(tags);
  });

  it('ช่องว่างที่ยังไม่มีตัวตรวจ (รายงานไว้ ไม่เขียนตัวตรวจใหม่รอบนี้): เลขหาบ 3 หลัก 959 ไม่ติด "เลขหาบ"', () => {
    expect(patternTags('959')).toEqual(['เลขสวย']);
  });

  it('แสดงในกล่อง Pattern พร้อมคำว่าไม่มีผลต่อคะแนน · ไม่มีป้ายรูปแบบ = ไม่แสดงแถว', () => {
    expect(patternBox(panel('8899'))).toContain('รูปแบบเลข (แสดงเพื่อทราบ ไม่มีผลต่อคะแนน):');
    expect(patternBox(panel('8899'))).toContain('<span class="pattern-tag">เลขเบิ้ลคู่</span>');
    expect(patternBox(panel('17'))).not.toContain('pattern-tags');
  });
});

describe('อันดับไม่เปลี่ยน: แถวที่หน้า Batch แสดง = engine ทุกแถวตามลำดับ', () => {
  const render = (front: string, l1: string, l2: string, strategy: RankingStrategy) =>
    renderToStaticMarkup(
      createElement(
        RankingStrategyContext.Provider,
        { value: strategy },
        createElement(RankingPanel as (p: { restoreState?: BatchReturnState; layout?: RankingLayout }) => ReturnType<typeof RankingPanel>, {
          restoreState: { frontDigit: front, letter1: l1, letter2: l2, excludeAuction: false, rowLimit: 30, favoriteDigits: ['', '', '', ''] },
          layout: 'table',
        }),
      ),
    );
  it.each([
    ['1', 'ก', 'ข', 'market-first'],
    ['1', 'ก', 'ข', 'strict'],
    ['8', 'ข', 'ง', 'market-first'],
    ['0', 'ฮ', 'ฬ', 'strict'],
  ] as const)('%s %s%s (%s) แท็บ 2 หลัก', (front, l1, l2, strategy) => {
    const shown = [...render(front, l1, l2, strategy).matchAll(/aria-label="ภาพจำลองป้ายทะเบียน (.+?) กรุงเทพมหานคร/g)].map((m) => m[1]);
    const expected = generateTopCandidates(Number(front), [l1, l2], 2, false, false, 30, [null, null, null, null], strategy);
    expect(shown).toEqual(expected.map((c) => formatPlateText(c.input)));
  });
});

describe('ถ้อยคำใหม่ไม่สัญญาผลลัพธ์', () => {
  it('ป้ายระดับ / บรรทัดจำนวน / หัวข้อรูปแบบเลข ไม่มีคำว่า แน่ / รับรอง / การันตี / รวย / โชคดี', () => {
    const texts = [
      ...Object.values(PAIR_RATING_LABEL).flatMap((l) => [l.en, l.th]),
      'พบคู่ควรระวัง 1 ตำแหน่ง',
      'รูปแบบเลข (แสดงเพื่อทราบ ไม่มีผลต่อคะแนน):',
    ];
    for (const t of texts) expect(t).not.toMatch(/แน่|รับรอง|การันตี|รวย|โชคดี/);
  });
});
