import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles/theme.css?raw';
import { RankingPanel } from './RankingPanel';
import type { BatchReturnState, RankingLayout } from './RankingPanel';
import { generateTopCandidates } from '../engine/ranking';
import { formatPlateText } from '../engine/plateText';

/**
 * หน้า Batch (คัดเลขเด่นประจำหมวด): เอาตัวเลือก "ไม่รวมเลขสวย" ออก + หัวข้อกลุ่มในฟอร์มเป็นตัวหนา
 * - ไม่มีช่องติ๊ก/ข้อความ "ไม่รวมเลขสวย" แล้ว
 * - ผลจัดอันดับ = engine ที่ excludePopular = false (ค่าเริ่มต้นเดิม) ทุกแถวตามลำดับ — เลขสวยยังอยู่ในผล
 * - หัวข้อ "หมวดเลขทะเบียนที่ต้องการค้นเลข" อยู่บนสุดของฟอร์ม · หัวข้อกลุ่มทั้ง 3 เป็นตัวหนา
 */
type Panel = (p: { restoreState?: BatchReturnState; layout?: RankingLayout; activeTail?: number }) => ReturnType<typeof RankingPanel>;
const state = (excludeAuction: boolean): BatchReturnState => ({
  frontDigit: '1', letter1: 'ก', letter2: 'ข', excludeAuction, rowLimit: 30, favoriteDigits: ['', '', '', ''],
});
const render = (excludeAuction: boolean) =>
  renderToStaticMarkup(createElement(RankingPanel as Panel, { restoreState: state(excludeAuction), layout: 'table' }));

describe('Batch: ไม่มีตัวกรอง "ไม่รวมเลขสวย"', () => {
  it('ไม่มีช่องติ๊ก excludePopular และไม่มีข้อความ "ไม่รวมเลขสวย" · ช่องติ๊ก "ไม่รวมเลขประมูล" ยังอยู่', () => {
    const html = render(true);
    expect(html).not.toContain('excludePopular');
    expect(html).not.toContain('ไม่รวมเลขสวย');
    expect(html).toContain('id="excludeAuction"');
  });

  it.each([true, false])('ผลจัดอันดับ (แท็บ 2 หลัก, excludeAuction=%s) = engine ที่ excludePopular=false · มีเลขสวยอยู่ในผล', (excludeAuction) => {
    const html = render(excludeAuction);
    const expected = generateTopCandidates(1, ['ก', 'ข'], 2, excludeAuction, false, 30, [null, null, null, null]);
    expect(expected.some((c) => c.popular.isPopular)).toBe(true);
    const shown = [...html.matchAll(/aria-label="ภาพจำลองป้ายทะเบียน (.+?) กรุงเทพมหานคร/g)].map((m) => m[1]);
    expect(shown).toEqual(expected.map((c) => formatPlateText(c.input)));
    expect(html).toContain('class="popular-tag"');
  });
});

describe('Batch: หัวข้อกลุ่มในฟอร์ม', () => {
  it('หัวข้อ "หมวดเลขทะเบียนที่ต้องการค้นเลข" อยู่ก่อนช่องเลขหน้า', () => {
    const html = render(true);
    const heading = html.indexOf('<div class="batch-group-label">หมวดเลขทะเบียนที่ต้องการค้นเลข</div>');
    expect(heading).toBeGreaterThan(-1);
    expect(heading).toBeLessThan(html.indexOf('id="rankFrontDigit"'));
  });

  it('หัวข้อกลุ่มทั้งสามแบบ: ตัวหนา (700), 1.2 เท่าของเดิม (0.8125rem → 0.975rem), สี var(--ink) เดียวกับ h1 (สืบทอดจาก body)', () => {
    const rule = css.match(/\.batch-group-label,\s*\.favorite-toggle-label \{([^}]*)\}/)![1];
    expect(rule).toMatch(/font-weight:\s*700/);
    expect(rule).toMatch(/font-size:\s*0\.975rem/);
    expect(rule).toMatch(/color:\s*var\(--ink\)/);
    const h1 = css.match(/\nh1 \{([^}]*)\}/)![1];
    expect(h1).not.toMatch(/(^|[^-])color:/);
    expect(css.match(/\nbody \{([^}]*)\}/)![1]).toMatch(/(^|[^-])color:\s*var\(--ink\)/);
  });
});
