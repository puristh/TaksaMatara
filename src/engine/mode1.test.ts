import { describe, expect, it } from 'vitest';
import { calculateMode1, getMode1Explanation, getMode1TierFromTotal } from './mode1';
import { calculateMode2 } from './mode2';
import { lookupTier, lookupTierExplicit, isTier4ByZeroRule, MODE1_BAD, MODE1_GOOD } from '../data/lookupTables';

describe('calculateMode1 — brief section 10 worked examples', () => {
  it('1 กข 59 -> total 18 -> good -> verdict ใช้ได้ (matches brief exactly)', () => {
    const result = calculateMode1({ frontDigit: 1, thaiLetters: ['ก', 'ข'], tailDigits: '59' });
    expect(result.total).toBe(18);
    expect(result.tier).toBe('good');
    expect(result.verdict).toBe(true);
  });

  it('3 ขค 813 -> total 21 -> bad -> verdict ไม่ควรใช้ (matches brief exactly)', () => {
    const result = calculateMode1({ frontDigit: 3, thaiLetters: ['ข', 'ค'], tailDigits: '813' });
    expect(result.total).toBe(21);
    expect(result.tier).toBe('bad');
    expect(result.verdict).toBe(false);
  });

  // NOTE (discrepancy vs. brief section 10, case 2 / mockup card 2):
  // The brief claims "2 กก 21" totals 6. Recomputing the algorithm literally:
  // frontDigit(2) + letterVal('ก'=1) + letterVal('ก'=1) + tailDigitSum('2'+'1'=3) = 7, not 6.
  // Both source docs (IMPLEMENTATION_BRIEF.md section 10 AND the mockup's card-2 detail
  // box ".calc" text) repeat this same arithmetic error, so it isn't a one-off typo.
  // The lookup tables (section 3) and the step-by-step algorithm (section 4) are the
  // canonical, unambiguous source of truth, so this test asserts the mathematically
  // correct value (7 -> bad -> verdict ไม่ควรใช้) rather than the brief's example output.
  it('2 กก 21 -> total 7 (not 6 as brief states) -> bad -> verdict ไม่ควรใช้', () => {
    const result = calculateMode1({ frontDigit: 2, thaiLetters: ['ก', 'ก'], tailDigits: '21' });
    expect(result.total).toBe(7);
    expect(result.tier).toBe('bad');
    expect(result.verdict).toBe(false);
  });

  it('เลขหน้า = 0 ยังคำนวณได้ปกติ (edge case)', () => {
    // 0 + ก(1) + ข(2) + 5 + 9 = 17 -> bad list
    const result = calculateMode1({ frontDigit: 0, thaiLetters: ['ก', 'ข'], tailDigits: '59' });
    expect(result.total).toBe(17);
    expect(result.tier).toBe('bad');
    expect(result.verdict).toBe(false);
  });
});

describe('getMode1TierFromTotal — boundary between consensus table (<=65) and fallback (66-99)', () => {
  it('total = 65 (last value inside the consensus table) -> excellent, no fallback', () => {
    const result = getMode1TierFromTotal(65);
    expect(result.tier).toBe('excellent');
    expect(result.usedFallback).toBe(false);
  });

  it('total = 66 (first value past the consensus table) -> falls back to tier table 3.2 (tier3="medium" -> good)', () => {
    const result = getMode1TierFromTotal(66);
    expect(result.usedFallback).toBe(true);
    expect(result.tier).toBe('good');
  });

  it('total = 67 falls back and lands in tier4 -> bad', () => {
    const result = getMode1TierFromTotal(67);
    expect(result.usedFallback).toBe(true);
    expect(result.tier).toBe('bad');
  });

  // UPDATED (cross-reference research round 2, berded.in.th verified 2-3x per number):
  // 57 used to be an unlisted gap that fell back to the Mode 2 tier table for its
  // classification (still landing on "bad" via tier4_explicit, but via fallback). It's
  // now explicitly in MODE1_BAD, so usedFallback flips to false — same tier, more
  // direct/authoritative source.
  it('total = 57 is now explicitly in MODE1_BAD (no longer a gap) -> bad, no fallback needed', () => {
    const result = getMode1TierFromTotal(57);
    expect(result.usedFallback).toBe(false);
    expect(result.tier).toBe('bad');
  });

  // UPDATED (cross-reference research round 2): 10 was previously misclassified as
  // "good" — moved to MODE1_BAD. It's still a zero-rule number either way, but now the
  // explicit list and the zero-rule agree (previously the explicit "good" entry won
  // over the zero-rule; now there's no more conflict to resolve for 10 specifically).
  it('multiples of 10 within 1-65 that are in the list (10, 20, 30) are bad — [fix/mode1-sum-table] เดิมชื่อ "via bad_rule / explicit list"; ตอนนี้มาจากรายการ MODE1_BAD อย่างเดียว (60 ไม่อยู่ในกลุ่มนี้แล้ว)', () => {
    expect(getMode1TierFromTotal(10).tier).toBe('bad');
    expect(getMode1TierFromTotal(20).tier).toBe('bad');
    expect(getMode1TierFromTotal(30).tier).toBe('bad');
  });
});

describe('getMode1TierFromTotal — Consensus table fixes from cross-reference research round 2 (berded.in.th verified 2-3x per number)', () => {
  it('10 and 49 moved from MODE1_GOOD to MODE1_BAD (were misclassified) -> now bad, no fallback', () => {
    expect(getMode1TierFromTotal(10)).toEqual({ tier: 'bad', usedFallback: false });
    expect(getMode1TierFromTotal(49)).toEqual({ tier: 'bad', usedFallback: false });
  });

  it('72 added to MODE1_GOOD (previously an unfilled gap in the 66-99 range that fell back to the Mode 2 tier table) -> now good directly, no fallback', () => {
    expect(getMode1TierFromTotal(72)).toEqual({ tier: 'good', usedFallback: false });
  });

  it('39 was already correctly in MODE1_GOOD before this round of research (verified, not actually a gap as initially assumed) -> stays good', () => {
    expect(getMode1TierFromTotal(39)).toEqual({ tier: 'good', usedFallback: false });
  });

  it('57, 58, 61, 62 added to MODE1_BAD (previously unfilled gaps in 1-65 that fell back to the Mode 2 tier table) -> now bad directly, no fallback', () => {
    for (const n of [57, 58, 61, 62]) {
      expect(getMode1TierFromTotal(n)).toEqual({ tier: 'bad', usedFallback: false });
    }
  });

  it('73 and 94 added to MODE1_BAD (previously unfilled gaps in the 66-99 range that fell back to the Mode 2 tier table) -> now bad directly, no fallback', () => {
    expect(getMode1TierFromTotal(73)).toEqual({ tier: 'bad', usedFallback: false });
    expect(getMode1TierFromTotal(94)).toEqual({ tier: 'bad', usedFallback: false });
  });

  it('17 was already correctly in MODE1_BAD before this round of research (verified, not actually a gap as initially assumed) -> stays bad', () => {
    expect(getMode1TierFromTotal(17)).toEqual({ tier: 'bad', usedFallback: false });
  });

  it('27 is untouched — confirmed correct in MODE1_BAD already, matches the new research exactly', () => {
    expect(getMode1TierFromTotal(27)).toEqual({ tier: 'bad', usedFallback: false });
  });

  it('explicit-list priority now applies across the FULL domain, not just <=65 — regression guard for the priority-order bug this round fixed (72/73/94 would previously have been silently ignored by the explicit lists since total>65 skipped straight to fallback)', () => {
    // sanity: these three are only meaningful if the function actually consults the
    // explicit lists for total>65 instead of jumping straight to applyTierTableFallback
    expect(getMode1TierFromTotal(72).usedFallback).toBe(false);
    expect(getMode1TierFromTotal(73).usedFallback).toBe(false);
    expect(getMode1TierFromTotal(94).usedFallback).toBe(false);
  });
});

// [fix/mode1-sum-table] เดิมบล็อกนี้ชื่อ 'bad_rule ("เลขที่มีเลข 0 ประกอบ") must never override an explicit excellent/good
// list entry' และมีเทสต์ "60 genuinely falls to bad via bad_rule" — กฎเลข 0 ใช้กับคู่เลข (Mode 2) เท่านั้น ไม่ใช้กับผลรวมแล้ว
// (ข้อเท็จจริงจากเจ้าของ) 60 จึงย้ายเข้า MODE1_GOOD ตรงๆ · เทสต์ที่ยังเป็นจริง (40/50 excellent, 4/5/6/9 excellent, 2/8 good,
// 3/7/10/20/30 bad) เก็บไว้ครบ ต่างกันแค่ที่มาของ "ไม่ดี" = รายการ MODE1_BAD ตรงๆ ไม่ใช่กฎเลข 0
describe('getMode1TierFromTotal — ผลรวมไม่มีกฎเลข 0 (กฎนั้นเป็นของคู่เลข/Mode 2 เท่านั้น)', () => {
  it('40 and 50 -> excellent (explicit list)', () => {
    expect(getMode1TierFromTotal(40)).toEqual({ tier: 'excellent', usedFallback: false });
    expect(getMode1TierFromTotal(50)).toEqual({ tier: 'excellent', usedFallback: false });
  });

  it('single-digit totals in the excellent list (4,5,6,9) stay excellent', () => {
    for (const n of [4, 5, 6, 9]) {
      expect(getMode1TierFromTotal(n)).toEqual({ tier: 'excellent', usedFallback: false });
    }
  });

  it('single-digit totals in the good list (2,8) stay good', () => {
    for (const n of [2, 8]) {
      expect(getMode1TierFromTotal(n)).toEqual({ tier: 'good', usedFallback: false });
    }
  });

  it('3,7,10,20,30 stay bad — เพราะอยู่ใน MODE1_BAD ตรงๆ (ไม่ใช่เพราะมีเลข 0)', () => {
    for (const n of [3, 7, 10, 20, 30]) {
      expect(MODE1_BAD).toContain(n);
      expect(getMode1TierFromTotal(n)).toEqual({ tier: 'bad', usedFallback: false });
    }
  });

  // เดิม: expect(getMode1TierFromTotal(60)).toEqual({ tier: 'bad', usedFallback: false }) ("falls to bad via bad_rule")
  it('60 = ดี (อยู่ใน MODE1_GOOD ตรงๆ — do-doung "ดีมาก", tabien2you 8.5) ไม่ใช่ไม่ดีเพราะมีเลข 0', () => {
    expect(MODE1_GOOD).toContain(60);
    expect(getMode1TierFromTotal(60)).toEqual({ tier: 'good', usedFallback: false });
  });

  // เดิม: 28, 31, 38 อยู่ใน MODE1_GOOD (good, usedFallback=false)
  it('28, 31, 38 = ไม่ดี (ย้ายจาก MODE1_GOOD ไป MODE1_BAD ตามแนวโน้มของตลาด 2 ใน 3 เว็บ)', () => {
    for (const n of [28, 31, 38]) {
      expect(MODE1_BAD).toContain(n);
      expect(MODE1_GOOD).not.toContain(n);
      expect(getMode1TierFromTotal(n)).toEqual({ tier: 'bad', usedFallback: false });
    }
  });

  it('ค่าที่ไม่ได้ตั้งใจแตะ ยังเหมือนเดิม: 34, 3, 13, 53 (และ 35 ที่อยู่ข้างเคียง)', () => {
    expect(getMode1TierFromTotal(34).tier).toBe('bad');
    expect(getMode1TierFromTotal(3).tier).toBe('bad');
    expect(getMode1TierFromTotal(13).tier).toBe('good');
    expect(getMode1TierFromTotal(53).tier).toBe('good');
    expect(getMode1TierFromTotal(35).tier).toBe('good');
  });

  // ผลรวมที่ไม่มีในรายการเลย (1, 70, 80, 90): เดิมได้ "ไม่ดี" จากกฎเลข 0 (1 → bad usedFallback=false;
  // 70/80/90 → bad ผ่าน fallback lookupTier ที่มีกฎเลข 0 ของคู่เลข) ตอนนี้กฎเลข 0 ไม่เกี่ยวแล้ว → ตาราง Tier ไม่พบ →
  // fail-safe เดิมของโค้ด = bad (ไม่เดากลุ่มใหม่) โดย usedFallback=true · เกิดจากป้ายจริงไม่ได้ (ผลรวมจริงสูงสุด 63)
  it('1, 70, 80, 90 (ไม่มีข้อมูล): ไม่ผ่านกฎเลข 0 แล้ว → fail-safe bad พร้อม usedFallback=true', () => {
    for (const n of [1, 70, 80, 90]) {
      expect(lookupTierExplicit(String(n))).toBeNull();
      expect(getMode1TierFromTotal(n)).toEqual({ tier: 'bad', usedFallback: true });
    }
  });

  it('ผลรวม 66-99 ที่มีข้อมูลในตาราง Tier ยังได้ผล fallback เหมือนเดิม (66 tier3 → good, 67 tier4 → bad, 89 tier1 → good)', () => {
    expect(getMode1TierFromTotal(66)).toEqual({ tier: 'good', usedFallback: true });
    expect(getMode1TierFromTotal(67)).toEqual({ tier: 'bad', usedFallback: true });
    expect(getMode1TierFromTotal(89)).toEqual({ tier: 'good', usedFallback: true });
  });

  it('end-to-end: a plate whose total is exactly 40 comes out excellent, not bad', () => {
    // frontDigit(9) + ฏ(9) + ฏ(9) + tail "8+5"=13 -> total 40
    const result = calculateMode1({ frontDigit: 9, thaiLetters: ['ฏ', 'ฏ'], tailDigits: '85' });
    expect(result.total).toBe(40);
    expect(result.tier).toBe('excellent');
    expect(result.verdict).toBe(true);
  });

  it('end-to-end: ป้ายที่ผลรวมเป็น 60 ได้ "ดี" → verdict ใช้ได้ (เดิม "ไม่ดี")', () => {
    // 9 + 9 + 9 + 3+... = 60: tail "9999" = 36 → 9+9+9+36 = 63; ใช้ tail "9996" = 33 → 60
    const result = calculateMode1({ frontDigit: 9, thaiLetters: ['ฏ', 'ฐ'], tailDigits: '9996' });
    expect(result.total).toBe(60);
    expect(result.tier).toBe('good');
    expect(result.verdict).toBe(true);
  });
});

describe('กฎเลข 0 ของ "คู่เลข" (Mode 2) ยังทำงานเหมือนเดิมทุกคู่ — การแก้ผลรวม Mode 1 ไม่กระทบ', () => {
  const allPairs = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'));

  it('ทุกคู่ 00-99 ที่มีเลข 0 → tier4 (lookupTier) และ lookupTierExplicit เท่ากับ lookupTier ทุกคู่ ยกเว้นคู่ที่ได้ tier4 จากกฎเลข 0 อย่างเดียว', () => {
    for (const pair of allPairs) {
      const t = lookupTier(pair);
      if (pair.includes('0')) expect(t?.tier, pair).toBe('tier4');
      const e = lookupTierExplicit(pair);
      if (e) expect(e, pair).toEqual(t);
      else expect(isTier4ByZeroRule(Number(pair)) || isTier4ByZeroRule(Number(pair[1] + pair[0])), pair).toBe(true);
    }
  });

  it('จำนวนคู่ต่อ tier ตลอด 00-99 เท่าเดิม: T1 8, T2 26, T2.5 4, T3 17, T4 45 (26 explicit + 19 กฎเลข 0)', () => {
    const count: Record<string, number> = {};
    for (const pair of allPairs) {
      const tier = lookupTier(pair)!.tier;
      count[tier] = (count[tier] ?? 0) + 1;
    }
    expect(count).toEqual({ tier1: 8, tier2: 26, tier2_5: 4, tier3: 17, tier4: 45 });
    expect(allPairs.filter((p) => lookupTierExplicit(p) === null)).toHaveLength(19);
  });

  it('Mode 2 ยังใช้กฎเลข 0: เลขท้าย 020 → คู่ 02, 20 เป็น tier4 ทั้งคู่; 1050 → 10, 05, 50 tier4', () => {
    expect(calculateMode2('020').pairDetails.map((p) => p.tier)).toEqual(['tier4', 'tier4']);
    expect(calculateMode2('1050').pairDetails.map((p) => p.tier)).toEqual(['tier4', 'tier4', 'tier4']);
    expect(calculateMode2('1050').tier).toBe('tier4');
  });
});

describe('getMode1Explanation — picks fallback_66_99 text only when usedFallback is true, otherwise the tier text', () => {
  it('excellent/good/bad without fallback -> the matching plain tier explanation', () => {
    expect(getMode1Explanation({ tier: 'excellent', usedFallback: false })).toContain('ดีมาก');
    expect(getMode1Explanation({ tier: 'good', usedFallback: false })).toContain('ดี/ปานกลาง');
    expect(getMode1Explanation({ tier: 'bad', usedFallback: false })).toContain('ไม่ดี');
  });

  it('usedFallback=true -> always the fallback_66_99 explanation, regardless of the resulting tier', () => {
    const goodViaFallback = getMode1Explanation({ tier: 'good', usedFallback: true });
    const badViaFallback = getMode1Explanation({ tier: 'bad', usedFallback: true });
    expect(goodViaFallback).toBe(badViaFallback);
    expect(goodViaFallback).toContain('66-99');
  });
});
