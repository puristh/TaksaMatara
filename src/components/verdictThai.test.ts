import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RankingPanel } from './RankingPanel';
import type { BatchReturnState } from './RankingPanel';
import { ModeDetailPanel } from './ModeDetailPanel';
import { calculateMode1 } from '../engine/mode1';
import { calculateMode2 } from '../engine/mode2';
import { calculateMode3 } from '../engine/mode3';

/**
 * copy/verdict-th: ข้อความที่ผู้ใช้เห็นเรียก "Verdict" ว่า "บทสรุป" (ข้อความล้วน — ชื่อ field/ตัวแปร/class/type เช่น .verdict,
 * verdict, PlateVerdict, VerdictPill ไม่เปลี่ยน) · comment ในโค้ดที่ใช้คำว่า Verdict ไม่นับเป็นข้อความแสดงผล
 */
const sources = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('ข้อความแสดงผล "Verdict" → "บทสรุป"', () => {
  it('ไม่มีคำว่า Verdict (คำเดี่ยว) ในข้อความ JSX/สตริงของไฟล์ .tsx ใดๆ (ไม่นับบรรทัด comment)', () => {
    const hits: string[] = [];
    for (const [file, src] of Object.entries(sources)) {
      src.split('\n').forEach((line, i) => {
        const t = line.trim();
        if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.includes('{/*')) return;
        const code = line.replace(/\s\/\/.*$/, ''); // comment ท้ายบรรทัด (เช่น TABLE_COLUMN_COUNT) ไม่นับ
        if (/\bVerdict\b/.test(code)) hits.push(`${file}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it('หัวคอลัมน์ตาราง Batch = "บทสรุป"', () => {
    const state: BatchReturnState = {
      frontDigit: '1', letter1: 'ก', letter2: 'ข', excludeAuction: false, rowLimit: 10, favoriteDigits: ['', '', '', ''],
    };
    const html = renderToStaticMarkup(
      createElement(RankingPanel as (p: { restoreState: BatchReturnState; layout: 'table' }) => ReturnType<typeof RankingPanel>, {
        restoreState: state,
        layout: 'table',
      }),
    );
    expect(html).toContain('<th>บทสรุป</th>');
    expect(html).not.toContain('Verdict');
  });

  it('กล่องบทสรุปพลังเลขศาสตร์ในรายละเอียด: "· บทสรุปหลัก"', () => {
    const input = { frontDigit: 1, thaiLetters: ['ก', 'ข'] as [string, string], tailDigits: '59' };
    const html = renderToStaticMarkup(
      createElement(ModeDetailPanel, {
        input,
        mode1: calculateMode1(input),
        mode2: calculateMode2(input.tailDigits),
        mode3: calculateMode3(input),
      }),
    );
    expect(html).toContain('บทสรุปพลังเลขศาสตร์ทะเบียนรถ · บทสรุปหลัก');
    expect(html).not.toContain('Verdict');
  });
});
