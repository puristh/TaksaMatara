// [copy/labels-polish] คำตัดสินที่แสดง (pill/aria-label/การ์ด/ข้อความสรุป) เปลี่ยนจาก "ใช้ได้"/"ไม่ควรใช้" เป็น "แนะนำ"/"ไม่แนะนำ" — expectation และชื่อเทสต์ในไฟล์นี้ที่ใช้คำใหม่ เดิมเป็นคำเก่าทั้งหมด (ค่าตรรกะ verdict เดิม ไม่เปลี่ยน)
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RankingPanel, rankTargetTails } from './RankingPanel';
import type { BatchReturnState, RankingLayout } from './RankingPanel';
import { ComparisonResultCard } from './ComparisonResultCard';
import { buildWinnerSummary } from './ComparePage';
import { comparePlates } from '../engine/comparePlates';
import type { ComparisonResult } from '../engine/comparePlates';
import { compareByQuality, badPairFirst } from '../engine/qualityComparator';
import { calculateMode1BadSubScore } from '../engine/ranking';
import { mode1Badge, mode3BadgeName } from '../engine/combine';
import { analyzePlate } from '../engine/analyzePlate';
import type { PlateInput, RankingStrategy } from '../engine/types';

/**
 * fix/ranking-row-clarity
 * 1) badge "ผลรวมทั้งป้าย: <ค่า> (<กลุ่ม>)" (Mode 1) บนแถว + badge Mode 3 ชื่อ "ผลรวมเลขหน้า+เลขท้าย" (แสดงผลเท่านั้น)
 * 2) ป้ายที่ Mode 1 ไม่ดีแสดง "ไม่คิดคะแนน" แทน 0 (แสดงผลเท่านั้น)
 * 3) comparePlates: ป้าย Mode 1 ไม่ดียังอยู่ท้าย แต่เรียงกันเองด้วย m2×10 + m3 แทนการเสมอ · ป้ายที่ Mode 1 ผ่าน ลำดับเดิมทุกประการ
 */

const STRATEGIES: RankingStrategy[] = ['market-first', 'strict'];
const plate = (frontDigit: number, letters: [string, string], tailDigits: string): PlateInput => ({
  frontDigit,
  thaiLetters: letters,
  tailDigits,
});

/** อันดับแบบเดิม (ก่อน branch นี้ — Mode 1 ไม่ดีเสมอกันหมดที่คะแนน 0) ไว้เทียบว่าป้ายที่ Mode 1 ผ่านไม่เปลี่ยน */
function legacyRanks(results: ComparisonResult[], strategy: RankingStrategy): number[] {
  const idx = results.map((_, i) => i);
  const q = (r: ComparisonResult) => ({ tailDigits: r.input.tailDigits, finalScore: r.finalScore, hasBadPair: r.hasBadPair });
  const sorted = [...idx].sort((a, b) => {
    const aBad = results[a].mode1.tier === 'bad';
    const bBad = results[b].mode1.tier === 'bad';
    if (aBad !== bBad) return aBad ? 1 : -1;
    return compareByQuality(q(results[a]), q(results[b]), strategy);
  });
  const ranks: number[] = [];
  let rank = 1;
  sorted.forEach((cur, i) => {
    const prev = sorted[i - 1];
    const tied =
      i > 0 &&
      (results[cur].mode1.tier === 'bad') === (results[prev].mode1.tier === 'bad') &&
      (!badPairFirst(strategy) || results[cur].hasBadPair === results[prev].hasBadPair) &&
      results[cur].finalScore === results[prev].finalScore;
    if (i > 0 && !tied) rank = i + 1;
    ranks[cur] = rank;
  });
  return ranks;
}

describe('ข้อ 3: Mode 1 ไม่ดีเรียงกันเองด้วย m2×10 + m3', () => {
  it.each(STRATEGIES)('ตัวอย่าง 8ขง 313/654/212/414 (%s): 313 > 654 > 414 > 212 อันดับ 1–4 ไม่เสมอ', (strategy) => {
    const ranked = rankTargetTails(8, ['ข', 'ง'], ['313', '654', '212', '414', '', '', '', '', '', ''], strategy);
    expect(ranked.map((r) => r.input.tailDigits)).toEqual(['313', '654', '414', '212']);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
    expect(ranked.slice(1).map((r) => calculateMode1BadSubScore(r.mode2, r.mode3))).toEqual([52, 42, 2]);
    expect(ranked.slice(1).every((r) => r.mode1.tier === 'bad')).toBe(true);
  });

  it('m2×10 + m3 ใช้ตารางคะแนนเดิม: 654 = tier1(5)×10 + ดี(2), 414 = tier2(4)×10 + 2, 212 = tier4(0)×10 + 2', () => {
    const [r654, r414, r212] = comparePlates(['654', '414', '212'].map((t) => plate(8, ['ข', 'ง'], t)));
    expect(calculateMode1BadSubScore(r654.mode2, r654.mode3)).toBe(52);
    expect(calculateMode1BadSubScore(r414.mode2, r414.mode3)).toBe(42);
    expect(calculateMode1BadSubScore(r212.mode2, r212.mode3)).toBe(2);
  });

  it('m2×10 + m3 เท่ากัน (และกลุ่มคู่ Tier 4 เดียวกันในโหมดคัดเข้ม) ยังเสมอกันเหมือนเดิม', () => {
    for (const strategy of STRATEGIES) {
      const res = comparePlates(['3103', '37', '98', '499'].map((t) => plate(1, ['ข', 'ส'], t)), strategy);
      const [a, b] = res;
      expect(a.mode1.tier).toBe('bad');
      expect(b.mode1.tier).toBe('bad');
      expect(calculateMode1BadSubScore(a.mode2, a.mode3)).toBe(calculateMode1BadSubScore(b.mode2, b.mode3));
      expect(a.rank).toBe(b.rank);
    }
  });

  it('สุ่ม 6,000 ชุด: ป้ายที่ Mode 1 ผ่าน อันดับเท่าเดิมทุกตัว · ป้าย Mode 1 ไม่ดีอยู่ท้ายและเรียงตาม m2×10 + m3', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const letters = ['ก', 'ข', 'ง', 'ส', 'ฮ', 'ม'];
    let badChanged = 0;
    for (let k = 0; k < 3000; k++) {
      const f = Math.floor(rnd() * 10);
      const l: [string, string] = [letters[Math.floor(rnd() * 6)], letters[Math.floor(rnd() * 6)]];
      const n = 2 + Math.floor(rnd() * 9);
      const tails = new Set<string>();
      for (let i = 0; i < n; i++) {
        const len = 2 + Math.floor(rnd() * 3);
        tails.add(String(Math.floor(rnd() * 10 ** len)).padStart(len, '0'));
      }
      const inputs = [...tails].map((t) => plate(f, l, t));
      for (const strategy of STRATEGIES) {
        const res = comparePlates(inputs, strategy);
        const legacy = legacyRanks(res, strategy);
        const passRanks = res.filter((r) => r.mode1.tier !== 'bad').map((r) => r.rank);
        res.forEach((r, i) => {
          if (r.mode1.tier !== 'bad') expect(r.rank).toBe(legacy[i]);
          else {
            expect(r.rank).toBeGreaterThan(Math.max(0, ...passRanks));
            if (r.rank !== legacy[i]) badChanged++;
          }
        });
        const bad = res.filter((r) => r.mode1.tier === 'bad').sort((a, b) => a.rank - b.rank);
        for (let i = 1; i < bad.length; i++) {
          const prev = bad[i - 1];
          const cur = bad[i];
          if (strategy === 'strict' && prev.hasBadPair !== cur.hasBadPair) {
            expect(prev.hasBadPair).toBe(false);
            continue;
          }
          expect(calculateMode1BadSubScore(prev.mode2, prev.mode3)).toBeGreaterThanOrEqual(
            calculateMode1BadSubScore(cur.mode2, cur.mode3),
          );
        }
      }
    }
    expect(badChanged).toBeGreaterThan(0);
  });
});

describe('ข้อ 1: badge ผลรวมทั้งป้าย (Mode 1) + ชื่อ badge Mode 3', () => {
  it('mode1Badge: ค่า + กลุ่ม (ชุดเดียวกับกล่องบทสรุปพลังฯ) · ไม่ดี = warning', () => {
    expect(mode1Badge({ total: 27, tier: 'bad' })).toEqual({ type: 'warning', text: 'ผลรวมทั้งป้าย: 27 (ไม่ดี)' });
    expect(mode1Badge({ total: 19, tier: 'excellent' })).toEqual({ type: 'positive', text: 'ผลรวมทั้งป้าย: 19 (ดีมาก)' });
    expect(mode1Badge({ total: 18, tier: 'good' })).toEqual({ type: 'positive', text: 'ผลรวมทั้งป้าย: 18 (ดี)' });
  });

  it('Mode 3 รวมเลขหน้า (brief ข้อ Mode 3): มีเลขหน้า = "ผลรวมเลขหน้า+เลขท้าย" · ไม่มีเลขหน้า = "ผลรวมเลขท้าย"', () => {
    expect(mode3BadgeName(true)).toBe('ผลรวมเลขหน้า+เลขท้าย');
    expect(mode3BadgeName(false)).toBe('ผลรวมเลขท้าย');
    // 8ขง313: 8+3+1+3 = 15 → 6 (ไม่ใช่ 3+1+3 = 7)
    expect(analyzePlate(plate(8, ['ข', 'ง'], '313')).badges.at(-1)!.text).toBe('ผลรวมเลขหน้า+เลขท้าย: ดี (เลข 6)');
    expect(analyzePlate({ frontDigit: null, thaiLetters: ['ข', 'ง'], tailDigits: '313' }).badges.at(-1)!.text).toBe(
      'ผลรวมเลขท้าย: ปานกลาง (เลข 7)',
    );
  });
});

const target8: BatchReturnState = {
  frontDigit: '8', letter1: 'ข', letter2: 'ง', excludeAuction: true, rowLimit: 10,
  favoriteDigits: ['', '', '', ''], targetTails: ['313', '654', '212', '414', '', '', '', '', '', ''],
};
/** ส่วนที่ห้ามตัดกลางคำห่อด้วย <span class="badge-nowrap"> (BadgeText) — ตัดออกก่อนเทียบข้อความ */
const renderPanel = (layout: RankingLayout, state: BatchReturnState) =>
  renderToStaticMarkupPlain(createElement(RankingPanel as (p: { restoreState: BatchReturnState; layout: RankingLayout }) => ReturnType<typeof RankingPanel>, { restoreState: state, layout }));

function renderToStaticMarkupPlain(el: Parameters<typeof renderToStaticMarkup>[0]): string {
  return renderToStaticMarkup(el)
    .replace(/<span class="badge-nowrap">([^<]*)<\/span>/g, '$1')
    .replace(/<span class="badge-text">([^<]*)<\/span>/g, (_m, t: string) => t.replace('\u00a0', ' '));
}

describe('หน้าจอ: ตาราง 8ขง (ข้อ 1–3)', () => {
  it.each<RankingLayout>(['table', 'compact'])('%s: ลำดับ 313, 654, 414, 212 · คะแนน 202 / ไม่คิดคะแนน ×3', (layout) => {
    const html = renderPanel(layout, target8);
    const ranks = [...html.matchAll(/aria-label="อันดับที่ (\d+)"/g)].map((m) => Number(m[1]));
    expect(ranks).toEqual([1, 2, 3, 4]);
    const scores = [...html.matchAll(/<span class="score-figure__value">([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(scores).toEqual(['202', 'ไม่คิดคะแนน', 'ไม่คิดคะแนน', 'ไม่คิดคะแนน']);
    expect(html).toContain('score-figure--unscored');
  });

  it('badge: วงเล็บและชื่อที่มี "+" ห่อด้วย badge-nowrap (ไม่ตัดกลางคำ เช่น "(ไม่|ดี)", "เลข|ท้าย")', () => {
    const raw = renderToStaticMarkup(
      createElement(RankingPanel as (p: { restoreState: BatchReturnState; layout: RankingLayout }) => ReturnType<typeof RankingPanel>, {
        restoreState: target8,
        layout: 'table',
      }),
    );
    expect(raw).toContain('<span class="badge-text">✓\u00a0ผลรวมทั้งป้าย: 19 <span class="badge-nowrap">(ดีมาก)</span></span>');
    expect(raw).toContain('<span class="badge-text">⚠\u00a0ผลรวมทั้งป้าย: 27 <span class="badge-nowrap">(ไม่ดี)</span></span>');
    // badge ที่ไม่มีวงเล็บ/"+" markup เหมือนเดิม
    expect(raw).toContain('<span class="badge b-good">✓ คู่เลขที่ปรากฏ: ไม่มีคู่ที่ควรพิจารณา</span>');
    expect(raw).toContain('<span class="badge-nowrap">ผลรวมเลขหน้า+</span><span class="badge-nowrap">เลขท้าย</span>: ดี <span class="badge-nowrap">(เลข 6)</span>');
  });

  it('ตาราง: badge ผลรวมทั้งป้ายเป็นตัวแรกของแต่ละแถว ตรงกับ verdict', () => {
    const html = renderPanel('table', target8);
    const firstBadges = [...html.matchAll(/<div class="badges-cell"><span class="([^"]+)">[^ ]+ ([^<]+)<\/span>/g)].map((m) => [m[1], m[2]]);
    expect(firstBadges).toEqual([
      ['badge b-good', 'ผลรวมทั้งป้าย: 19 (ดีมาก)'],
      ['badge b-bad', 'ผลรวมทั้งป้าย: 27 (ไม่ดี)'],
      ['badge b-bad', 'ผลรวมทั้งป้าย: 21 (ไม่ดี)'],
      ['badge b-bad', 'ผลรวมทั้งป้าย: 17 (ไม่ดี)'],
    ]);
    expect(html).toContain('ผลรวมเลขหน้า+เลขท้าย: ดี (เลข 6)');
    expect(html).not.toContain('ผลรวมตัวเลข: ');
  });

  it('Batch ปกติ (Mode 1 ผ่านทุกแถว): badge ผลรวมทั้งป้ายเป็นสีเขียวทุกแถว และไม่มี "ไม่คิดคะแนน"', () => {
    const html = renderPanel('table', { ...target8, targetTails: undefined });
    const first = [...html.matchAll(/<div class="badges-cell"><span class="([^"]+)">[^ ]+ (ผลรวมทั้งป้าย: [^<]+)<\/span>/g)];
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((m) => m[1] === 'badge b-good')).toBe(true);
    expect(html).not.toContain('ไม่คิดคะแนน');
  });
});

describe('หน้าเปรียบเทียบ', () => {
  const pair = comparePlates([plate(5, ['ข', 'ส'], '6721'), plate(5, ['ข', 'ส'], '869')]);

  it('ทั้งสองใบ Mode 1 ไม่ดี: เดิมเสมอ (อันดับ 1 ทั้งคู่) → ใบที่ m2×10 + m3 สูงกว่าชนะ', () => {
    expect(pair.map((r) => r.mode1.tier)).toEqual(['bad', 'bad']);
    expect(legacyRanks(pair, 'market-first')).toEqual([1, 1]);
    expect(pair.map((r) => r.rank)).toEqual([2, 1]);
    expect(buildWinnerSummary(pair)).toBe(
      'ทะเบียน B ดีกว่า — ทุกใบอยู่ในกลุ่ม "ไม่แนะนำ" (ไม่คิดคะแนน) แต่ใบนี้คู่เลขและผลรวมเลขหน้า+เลขท้ายดีกว่า',
    );
  });

  it('การ์ด: Mode 1 ไม่ดี = "คะแนนรวม: ไม่คิดคะแนน" (ไม่ใช่ 0)', () => {
    const html = renderToStaticMarkup(createElement(ComparisonResultCard, { result: pair[0], label: 'ทะเบียน A', isWinner: false }));
    expect(html).toContain('คะแนนรวม: ไม่คิดคะแนน');
    expect(html).not.toContain('คะแนนรวม: 0');
  });
});
