import type { ReactNode } from 'react';
import type { ComparisonResult } from '../engine/comparePlates';
import { ModeDetailPanel } from './ModeDetailPanel';
import { FEATURE_FLAGS } from '../config/featureFlags';
import type { PlateInput } from '../engine';
import { PlateWithTags } from './PlateWithTags';
import { pairWarningText, resolvePlateVerdict } from '../engine/combine';
import { useRankingStrategy } from './RankingStrategyContext';
import { UNSCORED_TEXT } from './RankEmphasis';

type DetailModeInput = Pick<PlateInput, 'frontDigit' | 'thaiLetters' | 'tailDigits'>;

interface ComparisonResultCardProps {
  result: ComparisonResult;
  /** ป้ายชื่อบนสุดของการ์ด เช่น "ทะเบียน A" (หน้าเปรียบเทียบ) หรือ "ช่อง 3" (โหมดเลขที่เล็งไว้) */
  label: string;
  isWinner: boolean;
  onViewFiveElement?: (input: DetailModeInput) => void;
  onViewAyatana6?: (input: DetailModeInput) => void;
  /** ปุ่ม/ลิงก์เพิ่มเติมใต้บรรทัดคะแนน เช่น "เช็คกับวันเกิด →" ของหน้า Batch */
  headerExtra?: ReactNode;
}

/**
 * การ์ดผลลัพธ์ของ comparePlates() หนึ่งใบ — แยกออกมาจาก ComparePage.tsx เพื่อ reuse ตรงๆ ใน
 * โหมด "เลขที่เล็งไว้" ของหน้า Batch (RankingPanel.tsx) ให้ทั้งสองหน้าแสดงผลเหมือนกันทุกประการ
 */
export function ComparisonResultCard({
  result,
  label,
  isWinner,
  onViewFiveElement,
  onViewAyatana6,
  headerExtra,
}: ComparisonResultCardProps) {
  // ข้อความเดียวกับ badge ของหน้า Batch (pairWarningText) — ระบุคู่ Tier 4 จริงทุกคู่
  const strategy = useRankingStrategy();
  const pairWarning = pairWarningText(result.mode2, strategy);
  // verdict ตัวเดียวกับ Batch/หน้าเลขเดี่ยว (โหมดคัดเข้ม: มีคู่ Tier 4 = ไม่ควรใช้)
  const verdict = resolvePlateVerdict(result.mode1, result.mode2, strategy);
  return (
    <div className={`compare-column${isWinner ? ' winner' : ''}`}>
      <div className="compare-column-header">
        <div className="compare-slot-label">{label}</div>
        {/* ภาพป้าย + แท็กเลขประมูล/เลขสวย แทนชิปเลขทะเบียนเดิม (ทั้งหน้าเปรียบเทียบและโหมด "เลขที่เล็งไว้") */}
        <PlateWithTags input={result.input} layout="column" />
        <div className="compare-rank-row">
          <span className={`compare-rank-badge${isWinner ? ' best' : ''}`}>อันดับ {result.rank}</span>
          <span className={`verdict ${verdict ? 'v-good' : 'v-bad'}`}>
            {verdict ? '✓ ใช้ได้' : '✕ ไม่ควรใช้'}
          </span>
        </div>
        <div className="compare-score-line">
          คะแนนรวม: {result.mode1.tier === 'bad' ? UNSCORED_TEXT : result.finalScore}
          {pairWarning && ` · ${pairWarning}`}
        </div>
        {headerExtra}
      </div>

      <ModeDetailPanel
        input={result.input}
        mode1={result.mode1}
        mode2={result.mode2}
        mode3={result.mode3}
        onViewFiveElement={onViewFiveElement}
        onViewAyatana6={onViewAyatana6}
      />

      <ComparisonSupplementary result={result} />
    </div>
  );
}

/** "ข้อมูลประกอบ" (อายตนะ6 / ธาตุจีน) ของผล comparePlates หนึ่งใบ — ใช้ในการ์ดเปรียบเทียบ และส่วนที่ขยายของโหมด "เลขที่เล็งไว้" (Batch) */
export function ComparisonSupplementary({ result }: { result: ComparisonResult }) {
  if (!(FEATURE_FLAGS.ayatana6Mode || FEATURE_FLAGS.fiveElementMode)) return null;
  return (
    <div className="compare-supplementary">
      <div className="compare-supplementary-note">ข้อมูลประกอบ — ไม่มีผลต่อการตัดสินว่าใครดีกว่า</div>

      {FEATURE_FLAGS.ayatana6Mode && result.ayatana6 && (
        <div className="compare-supplementary-block">
          <div className="compare-supplementary-title">อายตนะ6</div>
          <div className="ayatana6-inline-title">อายตนะ6 = {result.ayatana6.digitRoot}</div>
          <div className="ayatana6-inline-meaning">{result.ayatana6.meaning}</div>
        </div>
      )}

      {FEATURE_FLAGS.fiveElementMode && result.fiveElement && (
        <div className="compare-supplementary-block">
          <div className="compare-supplementary-title">ธาตุจีน 5 ธาตุ</div>
          <div className="ayatana6-inline-title">{result.fiveElement.verdict}</div>
          <div className="ayatana6-inline-meaning">{result.fiveElement.verdictDetail}</div>
        </div>
      )}
    </div>
  );
}
