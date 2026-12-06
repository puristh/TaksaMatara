import { lookupTier } from '../data/lookupTables';
import { detectAuctionNumber } from '../engine/auctionNumber';
import { detectPopularNumber } from '../engine/popularNumber';
import type { Mode2Result, TierKey } from '../engine/types';

/**
 * ป้ายระดับคู่เลข (TaksaMatra Pair Scoring v1.1) — **แสดงผลเท่านั้น** mapping จุดเดียวที่ทุกที่ที่แสดงระดับใช้
 * - ไม่แตะตารางคู่เลข (lookupTables.ts), MODE2_TIER_SCORE (ranking.ts), สูตรคะแนนรวม, ตรรกะ mode2 ระดับทั้งชุด, ลำดับ, ตัวกรอง
 * - Tier 2 กับ Tier 2.5 ใช้ป้ายเดียวกัน (FAVORABLE) แต่คะแนนข้างหลังยังเป็น 4 กับ 3 แยกกันเหมือนเดิม
 * - โหมดทั่วไปและโหมดคัดเข้มใช้ป้ายชุดเดียวกัน (พฤติกรรมของโหมดคัดเข้มไม่เปลี่ยน: คัดป้ายที่ไม่มี Tier 4 ขึ้นก่อน + "ไม่ควรใช้")
 */
export type PairRating = 'excellent' | 'favorable' | 'neutral' | 'caution';

export const PAIR_RATING_BY_TIER: Record<TierKey, PairRating> = {
  tier1: 'excellent',
  tier2: 'favorable',
  tier2_5: 'favorable',
  tier3: 'neutral',
  tier4: 'caution',
};

export const PAIR_RATING_LABEL: Record<PairRating, { en: string; th: string }> = {
  excellent: { en: 'EXCELLENT', th: 'ดีเยี่ยม' },
  favorable: { en: 'FAVORABLE', th: 'ส่งเสริม' },
  neutral: { en: 'NEUTRAL', th: 'ปานกลาง' },
  caution: { en: 'CAUTION', th: 'ควรระวัง' },
};

/** ป้ายเต็ม เช่น "EXCELLENT (ดีเยี่ยม)" */
export function pairRatingText(tier: TierKey): string {
  const { en, th } = PAIR_RATING_LABEL[PAIR_RATING_BY_TIER[tier]];
  return `${en} (${th})`;
}

/** class สีของระดับ (theme.css: .pair-rating--*) — สีจาก token ของธีมเท่านั้น */
export function pairRatingClass(tier: TierKey): string {
  return `pair-rating pair-rating--${PAIR_RATING_BY_TIER[tier]}`;
}

export interface PairBreakdownItem {
  pair: string;
  tier: TierKey;
  /** ชื่อไทยสั้นของระดับ เช่น "ดีเยี่ยม" */
  label: string;
  /** โน้ตของคู่ Tier 2.5 จากตารางเดิม (TIER2_5) — ไม่แต่งข้อความใหม่ · คู่อื่น = undefined */
  note?: string;
}

/** คู่ทุกตำแหน่งตามลำดับที่ engine อ่าน (sliding window ซ้าย→ขวา เช่น 4589 = 45, 58, 89) */
export function pairBreakdown(mode2: Pick<Mode2Result, 'pairDetails'>): PairBreakdownItem[] {
  return mode2.pairDetails.map((p) => ({
    pair: p.pair,
    tier: p.tier,
    label: PAIR_RATING_LABEL[PAIR_RATING_BY_TIER[p.tier]].th,
    note: p.tier === 'tier2_5' ? lookupTier(p.pair)?.note : undefined,
  }));
}

/** จำนวนตำแหน่งที่เป็นคู่ควรระวัง (นับซ้ำตามตำแหน่ง เช่น 1212 = 3 ตำแหน่ง) — แสดงอย่างเดียว ไม่ใช้จัดอันดับ */
export function cautionPairCount(mode2: Pick<Mode2Result, 'pairDetails'>): number {
  return mode2.pairDetails.filter((p) => PAIR_RATING_BY_TIER[p.tier] === 'caution').length;
}

/**
 * ป้ายกำกับรูปแบบเลข จากตัวตรวจเดิม (auctionNumber.ts / popularNumber.ts) — แสดงอย่างเดียว ห้ามนำไปบวกคะแนน
 * เฉพาะชื่อที่สเปกกำหนด · หมวดอื่นของตัวตรวจเดิม (เลขคู่/เลขเบิ้ล 2 หลัก, เลขหลักพัน, เลขสลับ XYXY) ไม่แสดงที่นี่
 */
const AUCTION_CATEGORY_TAG: Record<string, string> = {
  เลขตอง: 'เลขตอง',
  เลข4ตัวเหมือน: 'เลขโฟร์',
  'เลขหาม/เลขหาบ (XYYX)': 'เลขหาบ',
  เลขเรียง: 'เลขเรียง',
  'เลขคู่เหมือน (XXYY)': 'เลขเบิ้ลคู่',
};

export function patternTags(tailDigits: string): string[] {
  const tags = detectAuctionNumber(tailDigits)
    .categories.map((c) => AUCTION_CATEGORY_TAG[c])
    .filter((t): t is string => Boolean(t));
  if (detectPopularNumber(tailDigits).isPopular) tags.push('เลขสวย');
  return tags;
}
