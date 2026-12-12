import { describe, expect, it } from 'vitest';
import { LETTER_NUMBER_TABLE } from '../data/lookupTables';
import { analyzePlate } from './analyzePlate';
import { comparePlates } from './comparePlates';
import { sumDigitsOfString } from './digitSum';
import { lookupLetterNumber } from './letterConversion';
import { calculateMode1, getMode1TierFromTotal } from './mode1';
import { calculateMode2, generateOverlappingPairs } from './mode2';
import { calculateMode3 } from './mode3';
import { generateTopCandidates } from './ranking';
import type { RankingCandidate, TailLength } from './ranking';
import type { PlateInput, RankingStrategy, TierKey } from './types';

/**
 * ชุดเทสต์ครอบคลุม engine (เพิ่มเทสต์เท่านั้น — ไม่แก้ engine) · ขยายจากเทสต์ 400 คู่ใน compareMatchesRanking.test.ts
 * ใช้ตัวสุ่มแบบกำหนด seed (LCG) ทุกครั้งที่รันได้ชุดข้อมูลเดิม จึง reproduce ได้
 */
function makeRng(seed: number) {
  let s = seed;
  const next = () => (s = (s * 1664525 + 1013904223) >>> 0);
  return {
    int: (n: number) => Math.floor((next() / 2 ** 32) * n),
  };
}

/**
 * อักษรที่ engine รองรับครบทุกโหมด — ตัด 'ฤ' ออก เพราะ comparePlates throw (ดูบล็อก "บั๊กที่พบ" ท้ายไฟล์)
 * ฃ ฅ ฦ ไม่อยู่ในตารางอักษร Mode 1 เลย จึงไม่อยู่ในชุดนี้โดยปริยาย
 */
const LETTERS = (Object.values(LETTER_NUMBER_TABLE).join('').match(/[ก-ฮ]/g) as string[]).filter((c) => c !== 'ฤ');
const STRATEGIES: RankingStrategy[] = ['market-first', 'strict'];
const TAIL_LENGTHS: TailLength[] = [2, 3, 4];

const pad = (n: number, len: number) => String(n).padStart(len, '0');

function randomPlate(rng: ReturnType<typeof makeRng>, opts: { allowNullFront?: boolean } = {}): PlateInput {
  const len = 2 + rng.int(3);
  const front = opts.allowNullFront && rng.int(5) === 0 ? null : rng.int(10);
  return {
    frontDigit: front,
    thaiLetters: [LETTERS[rng.int(LETTERS.length)], LETTERS[rng.int(LETTERS.length)]],
    tailDigits: pad(rng.int(10 ** len), len),
  };
}

const TIER_RANK: Record<Exclude<TierKey, 'tier4'>, number> = { tier1: 4, tier2: 3, tier2_5: 2, tier3: 1 };

describe('property: Mode 1', () => {
  const rng = makeRng(20261212);
  it('5,000 ป้ายสุ่ม: total = เลขอักษร 2 ตัว + ผลรวมเลขบนป้าย · verdict ตรงกับ tier · ไม่ต้อง fallback', () => {
    for (let n = 0; n < 5000; n++) {
      const p = randomPlate(rng, { allowNullFront: true });
      const r = calculateMode1(p);
      const expected =
        lookupLetterNumber(p.thaiLetters[0]) +
        lookupLetterNumber(p.thaiLetters[1]) +
        sumDigitsOfString(p.tailDigits) +
        (p.frontDigit ?? 0);
      expect(r.total, JSON.stringify(p)).toBe(expected);
      expect(r.verdict).toBe(r.tier !== 'bad');
      expect(r.usedFallback, JSON.stringify(p)).toBe(false);
      // pure: เรียกซ้ำได้ผลเดิม
      expect(calculateMode1(p)).toEqual(r);
    }
  });
  it('สลับลำดับอักษร 2 ตัว หรือสลับลำดับเลขท้าย → total/tier เท่าเดิม (บวกสลับที่ได้)', () => {
    for (let n = 0; n < 2000; n++) {
      const p = randomPlate(rng);
      const swapped: PlateInput = { ...p, thaiLetters: [p.thaiLetters[1], p.thaiLetters[0]] };
      const reversed: PlateInput = { ...p, tailDigits: p.tailDigits.split('').reverse().join('') };
      expect(calculateMode1(swapped)).toEqual(calculateMode1(p));
      expect(calculateMode1(reversed)).toEqual(calculateMode1(p));
    }
  });
  it('เลขหน้า 0 กับไม่มีเลขหน้า (null) ได้ผล Mode 1/Mode 3 เท่ากัน (0 ไม่เพิ่มผลรวม) แต่เป็นคนละ input', () => {
    for (let n = 0; n < 1000; n++) {
      const p = randomPlate(rng);
      const zero = { ...p, frontDigit: 0 };
      const none = { ...p, frontDigit: null };
      expect(calculateMode1(zero)).toEqual(calculateMode1(none));
      expect(calculateMode3(zero)).toEqual(calculateMode3(none));
    }
  });
});

describe('property: Mode 2', () => {
  const rng = makeRng(777);
  it('5,000 เลขท้ายสุ่ม 2–4 หลัก: คู่ทับซ้อนครบ · คู่ท้ายสุดเป็น dominant · tier ตามกฎ "คู่เสียชนะเสมอ ไม่งั้นดีที่สุด"', () => {
    for (let n = 0; n < 5000; n++) {
      const len = 2 + rng.int(3);
      const tail = pad(rng.int(10 ** len), len);
      const r = calculateMode2(tail);
      expect(r.pairsFound).toEqual(generateOverlappingPairs(tail));
      expect(r.pairsFound).toHaveLength(len - 1);
      r.pairsFound.forEach((pair, i) => expect(pair).toBe(tail.slice(i, i + 2)));
      expect(r.dominantPair).toBe(tail.slice(-2));
      expect(r.pairDetails.filter((d) => d.isDominant)).toHaveLength(1);
      expect(r.pairDetails[len - 2].isDominant).toBe(true);
      const tiers = r.pairDetails.map((d) => d.tier);
      if (tiers.includes('tier4')) expect(r.tier, tail).toBe('tier4');
      else expect(r.tier, tail).toBe(tiers.reduce((b, t) => (TIER_RANK[t as keyof typeof TIER_RANK] > TIER_RANK[b as keyof typeof TIER_RANK] ? t : b)));
    }
  });
  it('เลขท้ายกลับด้าน → tier รวมเท่าเดิม (ตารางคู่เลขอ่านได้ทั้งสองทิศ) ทุกเลขท้าย 2–4 หลัก', () => {
    for (const len of TAIL_LENGTHS) {
      for (let n = 0; n < 10 ** len; n++) {
        const tail = pad(n, len);
        const rev = tail.split('').reverse().join('');
        expect(calculateMode2(rev).tier, `${tail} vs ${rev}`).toBe(calculateMode2(tail).tier);
      }
    }
  });
});

describe('ranking / compare / single ตรงกัน (ขยายจากชุด 400 คู่)', () => {
  type Key = string;
  // ชุดเลขหน้า × หมวดอักษรที่ใช้ตรวจ (จำกัดจำนวนเพื่อคุมหน่วยความจำ: ranking 4 หลัก = 10,000 candidates ต่อชุด)
  const FRONTS = [0, 8];
  const LETTER_SETS: [string, string][] = [['ก', 'ข'], ['ฮ', 'ง'], ['พ', 'ณ']];
  const cache = new Map<Key, Map<string, RankingCandidate>>();
  function rankingFor(front: number, letters: [string, string], len: TailLength, strategy: RankingStrategy) {
    const key = `${front}|${letters.join('')}|${len}|${strategy}`;
    let m = cache.get(key);
    if (!m) {
      const all = generateTopCandidates(front, letters, len, false, false, 100000, undefined, strategy);
      m = new Map(all.map((c, i) => [c.tailDigits, Object.assign(c, { index: i })]));
      cache.set(key, m);
    }
    return m as Map<string, RankingCandidate & { index: number }>;
  }

  for (const strategy of STRATEGIES) {
    it(`${strategy}: 6,000 คู่สุ่ม (เลขหน้า/อักษร/ความยาว 2–4 หลักหลากหลาย): ranking = compare = single ทุกฟิลด์ และผู้ชนะตรงกัน`, () => {
      const rng = makeRng(strategy === 'strict' ? 99 : 12345);
      let bothInRanking = 0;
      for (let n = 0; n < 6000; n++) {
        const len = TAIL_LENGTHS[rng.int(3)];
        const front = FRONTS[rng.int(FRONTS.length)];
        const letters = LETTER_SETS[rng.int(LETTER_SETS.length)];
        const ranking = rankingFor(front, letters, len, strategy);
        const a = pad(rng.int(10 ** len), len);
        const b = pad(rng.int(10 ** len), len);
        if (a === b) continue;
        const inputs: PlateInput[] = [a, b].map((t) => ({ frontDigit: front, thaiLetters: letters, tailDigits: t }));
        const cmp = comparePlates(inputs, strategy);

        inputs.forEach((input, i) => {
          const single = analyzePlate(input, { strategy });
          // single ↔ compare: ผลทุกโหมดเหมือนกัน
          expect(cmp[i].mode1).toEqual(single.mode1);
          expect(cmp[i].mode2).toEqual(single.mode2);
          expect(cmp[i].mode3).toEqual(single.mode3);
          const cand = ranking.get(input.tailDigits);
          if (single.mode1.tier === 'bad') {
            // Mode 1 ไม่ดี: ranking คัดทิ้ง · compare แสดง "ไม่คิดคะแนน" (0)
            expect(cand, input.tailDigits).toBeUndefined();
            expect(cmp[i].finalScore).toBe(0);
          } else {
            // ranking ↔ compare ↔ single
            expect(cand, input.tailDigits).toBeDefined();
            expect(cmp[i].finalScore).toBe(cand!.finalScore);
            expect(cmp[i].hasBadPair).toBe(cand!.hasBadPair);
            expect(single.mode1).toEqual(cand!.mode1);
            expect(single.mode2).toEqual(cand!.mode2);
            expect(single.mode3).toEqual(cand!.mode3);
            expect(single.verdict).toBe(cand!.verdict);
            expect(single.badges).toEqual(cand!.badges.length ? expect.arrayContaining(cand!.badges) : single.badges);
          }
        });

        const ca = ranking.get(a) as (RankingCandidate & { index: number }) | undefined;
        const cb = ranking.get(b) as (RankingCandidate & { index: number }) | undefined;
        if (ca && cb) {
          bothInRanking++;
          if (cmp[0].rank !== cmp[1].rank) expect(cmp[0].rank < cmp[1].rank).toBe(ca.index < cb.index);
          else expect(ca.finalScore).toBe(cb.finalScore);
        } else if (ca && !cb) expect(cmp[0].rank).toBeLessThan(cmp[1].rank);
        else if (!ca && cb) expect(cmp[1].rank).toBeLessThan(cmp[0].rank);
        // compare สลับลำดับ input → ผู้ชนะ/ลำดับเท่าเดิม
        const swapped = comparePlates([inputs[1], inputs[0]], strategy);
        expect(swapped[0].rank).toBe(cmp[1].rank);
        expect(swapped[1].rank).toBe(cmp[0].rank);
      }
      expect(bothInRanking).toBeGreaterThan(500);
      cache.clear();
    });
  }

  it('compare 3 ใบ/หลายใบ: อันดับเรียงตาม ranking ของป้ายที่ผ่าน Mode 1 เสมอ (ไม่มีอันดับข้าม)', () => {
    const rng = makeRng(5150);
    for (const strategy of STRATEGIES) {
      for (let n = 0; n < 500; n++) {
        const k = 3 + rng.int(4);
        const front = FRONTS[rng.int(FRONTS.length)];
        const letters = LETTER_SETS[rng.int(LETTER_SETS.length)];
        const inputs: PlateInput[] = Array.from({ length: k }, () => ({
          frontDigit: front,
          thaiLetters: letters,
          tailDigits: pad(rng.int(10000), 4),
        }));
        const r = comparePlates(inputs, strategy);
        const ranking = rankingFor(front, letters, 4, strategy) as Map<string, RankingCandidate & { index: number }>;
        const passing = r.map((x, i) => ({ x, i })).filter(({ x }) => x.mode1.tier !== 'bad');
        for (const p of passing) for (const q of passing) {
          const pi = ranking.get(inputs[p.i].tailDigits)!.index;
          const qi = ranking.get(inputs[q.i].tailDigits)!.index;
          if (pi < qi) expect(p.x.rank).toBeLessThanOrEqual(q.x.rank);
        }
        expect(Math.min(...r.map((x) => x.rank))).toBe(1);
      }
      cache.clear();
    }
  });
});

describe('snapshot: ตารางผลรวม Mode 1 และ tier คู่เลข', () => {
  it('Mode 1: tier ของผลรวม 0–99 (+ ผลรวมที่เกิดจากป้ายจริงได้ต่ำสุด/สูงสุด)', () => {
    const rows: string[] = [];
    for (let t = 0; t <= 99; t++) {
      const { tier, usedFallback } = getMode1TierFromTotal(t);
      rows.push(`${t}:${tier}${usedFallback ? '*' : ''}`);
    }
    // ผลรวมที่เป็นไปได้จริง: อักษร 2 ตัว + เลขหน้า (0–9 หรือไม่มี) + เลขท้าย 2–4 หลัก (ผลรวมหลัก 0–36)
    const lv = LETTERS.map(lookupLetterNumber);
    const lo = 2 * Math.min(...lv);
    const hi = 2 * Math.max(...lv) + 9 + 36;
    const reachable = [lo, hi];
    expect(`${rows.join(' ')}\nreachable=${reachable[0]}..${reachable[1]}`).toMatchSnapshot();
  });
  it('Mode 2: tier ของคู่เลข 00–99 ทั้งหมด', () => {
    const rows: string[] = [];
    for (let n = 0; n < 100; n++) {
      const pair = pad(n, 2);
      rows.push(`${pair}:${calculateMode2(pair).tier}`);
    }
    expect(rows.join(' ')).toMatchSnapshot();
  });
  it('ผลรวมสูงสุดที่เป็นไปได้ (ทุกอักษร × เลขหน้า 9 × เลขท้าย 9999) ไม่ใช้ fallback', () => {
    let max = 0;
    for (const a of LETTERS) for (const b of LETTERS) {
      const r = calculateMode1({ frontDigit: 9, thaiLetters: [a, b], tailDigits: '9999' });
      expect(r.usedFallback, `${a}${b}`).toBe(false);
      max = Math.max(max, r.total);
    }
    expect(max).toMatchSnapshot();
  });
});

describe('กรณีขอบ: เลข 0, เลขซ้ำ, ความยาวต่าง ๆ', () => {
  const L: [string, string] = ['ก', 'ข'];
  const plate = (tail: string, front: number | null = 1): PlateInput => ({ frontDigit: front, thaiLetters: L, tailDigits: tail });

  it('เลขท้ายมี 0: 00, 000, 0000, 0123, 1000, 1010 — ไม่ throw, คู่ครบ, single = compare', () => {
    for (const tail of ['00', '000', '0000', '0123', '1000', '1010', '0001', '9000']) {
      const r = calculateMode2(tail);
      expect(r.pairsFound).toHaveLength(tail.length - 1);
      const s = analyzePlate(plate(tail));
      const c = comparePlates([plate(tail), plate('5656')])[0];
      expect(c.mode1).toEqual(s.mode1);
      expect(c.mode2).toEqual(s.mode2);
      expect(Number.isFinite(c.finalScore)).toBe(true);
    }
  });
  it('เลขหน้า 0 ใช้ได้จริง (ไม่ถูกมองเป็นไม่มีเลขหน้า) · null ไม่มีเลขหน้า ทั้งสองเรียก analyze/compare ได้', () => {
    for (const front of [0, null, 9]) {
      const s = analyzePlate(plate('5656', front));
      expect(s.input.frontDigit).toBe(front);
      expect(comparePlates([plate('5656', front), plate('1234', front)])).toHaveLength(2);
    }
  });
  it('เลขซ้ำ: 11, 111, 1111, 99, 9999, 0000 ได้ผลเหมือน single ↔ compare และ pair ซ้ำถูกนับทุกตำแหน่ง', () => {
    for (const tail of ['11', '111', '1111', '99', '999', '9999', '0000', '5959', '1212']) {
      const m2 = calculateMode2(tail);
      expect(m2.pairsFound).toHaveLength(tail.length - 1);
      expect(comparePlates([plate(tail), plate(tail)]).map((r) => r.rank)).toEqual([1, 1]); // เหมือนกันเป๊ะ → เสมอ
    }
    expect(calculateMode2('5959').pairsFound).toEqual(['59', '95', '59']);
    expect(calculateMode2('5959').pairDetails.map((d) => d.isDominant)).toEqual([false, false, true]);
  });
  it('ความยาวเลขท้าย 2/3/4: จำนวนคู่ 1/2/3 · ranking สร้างครบ 10^n ก่อนกรองและเรียงถูกต้อง', () => {
    for (const len of TAIL_LENGTHS) {
      const all = generateTopCandidates(1, L, len, false, false, 100000);
      expect(all.length).toBeLessThanOrEqual(10 ** len);
      expect(new Set(all.map((c) => c.tailDigits)).size).toBe(all.length);
      for (let i = 1; i < all.length; i++) expect(all[i - 1].finalScore).toBeGreaterThanOrEqual(all[i].finalScore);
      for (const c of all.slice(0, 50)) expect(c.mode2.pairsFound).toHaveLength(len - 1);
    }
  });
  it('compare: ป้ายเดียว → อันดับ 1 · ป้าย Mode 1 ไม่ดีทั้งหมด → ไม่ throw และทุกใบอยู่ท้าย/เรียงกันเอง', () => {
    expect(comparePlates([plate('5656')])[0].rank).toBe(1);
    const bad: PlateInput[] = [];
    for (let n = 0; n < 10000 && bad.length < 3; n++) {
      const p = plate(pad(n, 4));
      if (calculateMode1(p).tier === 'bad') bad.push(p);
    }
    expect(bad).toHaveLength(3);
    const r = comparePlates(bad);
    expect(r.every((x) => x.mode1.tier === 'bad')).toBe(true);
    expect(Math.min(...r.map((x) => x.rank))).toBe(1);
  });
});

/**
 * บั๊กที่พบจากการเขียนเทสต์ชุดนี้ (ยังไม่แก้ engine ตามขอบเขตงาน — ใช้ test.fails ให้เทสต์ผ่านตราบที่บั๊กยังอยู่
 * และจะแดงทันทีที่มีคนแก้ จะได้เปลี่ยนเป็น it ธรรมดา)
 *
 * ทุกฟอร์ม (PlateForm, ComparePage, RankingPanel, BirthdayCompatPage) ตรวจอักษรด้วย /^[ก-ฮ]$/ ซึ่งรวม ฃ ฅ ฤ ฦ
 * แต่ engine ไม่รองรับครบ:
 *  1) 'ฤ' อยู่ในตารางอักษร Mode 1 แต่ไม่อยู่ในตาราง 8 ดาวของอายตนะ6 → comparePlates (หน้า #compare) throw
 *  2) 'ฃ' 'ฅ' 'ฦ' ไม่อยู่ในตารางอักษร → calculateMode1 throw (ทุกหน้าที่คำนวณ)
 */
describe('บั๊กที่พบ (engine ไม่แก้ — รายงานเท่านั้น)', () => {
  const plate = (letter: string): PlateInput => ({ frontDigit: 1, thaiLetters: [letter, 'ก'], tailDigits: '5656' });
  const other: PlateInput = { frontDigit: 1, thaiLetters: ['ก', 'ข'], tailDigits: '5656' };

  it.fails("comparePlates ควรไม่ throw เมื่อมีอักษร 'ฤ' (ปัจจุบัน: ไม่พบ 'ฤ' ในตาราง 8 ดาวของอายตนะ6)", () => {
    comparePlates([plate('ฤ'), other]);
  });
  it("analyzePlate (หน้าเดี่ยว) กับอักษร 'ฤ' ยังคำนวณได้ — ปัญหาอยู่ที่ comparePlates/อายตนะ6 เท่านั้น", () => {
    expect(() => analyzePlate(plate('ฤ'))).not.toThrow();
  });
  for (const letter of ['ฃ', 'ฅ', 'ฦ']) {
    it.fails(`calculateMode1 ควรไม่ throw เมื่อมีอักษร '${letter}' ที่ฟอร์มยอมรับ (ปัจจุบัน: ไม่พบในตารางอักษร 3.1)`, () => {
      calculateMode1(plate(letter));
    });
  }
});
