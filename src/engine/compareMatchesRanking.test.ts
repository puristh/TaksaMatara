import { describe, expect, it } from 'vitest';
import { comparePlates } from './comparePlates';
import { generateTopCandidates } from './ranking';
import type { RankingStrategy } from './types';

/**
 * หน้า #compare (comparePlates) ต้องให้คะแนน/ผู้ชนะตรงกับ Batch ranking (generateTopCandidates)
 * ทุกกลยุทธ์ — เทสต์นี้เทียบตรงๆ (ไม่แตะ engine) · ป้ายที่ Mode 1 ไม่ดีถูกคัดทิ้งจาก ranking แต่ compare ยังแสดงไว้ท้ายสุด
 */
const letters: [string, string] = ['ข', 'ง'];

describe('comparePlates ตรงกับ generateTopCandidates', () => {
  for (const strategy of ['market-first', 'strict'] as RankingStrategy[]) {
    it(`${strategy}: คะแนนรวมและผู้ชนะตรงกันทุกคู่ (สุ่มแบบกำหนดค่าคงที่ 400 คู่)`, () => {
      const all = generateTopCandidates(8, letters, 4, false, false, 100000, undefined, strategy);
      const pos = new Map(all.map((c, i) => [c.tailDigits, { i, score: c.finalScore }]));
      let seed = 12345;
      const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 10000).toString().padStart(4, '0');
      for (let n = 0; n < 400; n++) {
        const a = rnd();
        const b = rnd();
        if (a === b) continue;
        const r = comparePlates(
          [a, b].map((t) => ({ frontDigit: 8, thaiLetters: letters, tailDigits: t })),
          strategy,
        );
        const pa = pos.get(a);
        const pb = pos.get(b);
        if (pa) expect(r[0].finalScore).toBe(pa.score);
        if (pb) expect(r[1].finalScore).toBe(pb.score);
        if (pa && pb) {
          // ทั้งคู่ผ่าน Mode 1 → ผู้ชนะต้องตรงกับลำดับใน ranking (เสมอ = คะแนนเท่ากันและ tie-break เลขท้ายใน ranking)
          const rankingWinnerIsA = pa.i < pb.i;
          if (r[0].rank !== r[1].rank) expect(r[0].rank < r[1].rank).toBe(rankingWinnerIsA);
        } else if (pa && !pb) {
          expect(r[0].rank).toBeLessThan(r[1].rank);
        } else if (!pa && pb) {
          expect(r[1].rank).toBeLessThan(r[0].rank);
        }
      }
    });
  }
});
