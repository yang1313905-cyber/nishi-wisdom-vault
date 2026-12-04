import type { YaoValue } from '../types/wisdom';

interface HexagramGlyphProps {
  lines: ReadonlyArray<YaoValue>; // [初爻(下)..上爻(上)]，支持3爻或6爻
  movingPositions?: number[]; // 1-based positions
  highlightPosition?: number | null; // 1-based
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { width: 42, barH: 4, gap: 4, breakGap: 6 },
  md: { width: 72, barH: 7, gap: 6, breakGap: 10 },
  lg: { width: 112, barH: 10, gap: 8, breakGap: 14 },
};

export function HexagramGlyph({
  lines,
  movingPositions = [],
  highlightPosition = null,
  size = 'md',
  className = '',
}: HexagramGlyphProps) {
  const cfg = SIZE_MAP[size];
  const movingSet = new Set(movingPositions);
  // 视觉渲染自上而下：上爻在最顶，初爻在最底
  const ordered = [...lines]
    .map((val, idx) => ({ val, pos: idx + 1 }))
    .reverse();

  return (
    <div
      className={`inline-flex flex-col items-center ${className}`}
      style={{ gap: `${cfg.gap}px`, width: `${cfg.width}px` }}
      aria-label="卦画"
    >
      {ordered.map(({ val, pos }) => {
        const isMoving = movingSet.has(pos);
        const isHighlighted = highlightPosition === pos;
        const barColor = isMoving
          ? 'var(--accent-cinnabar)'
          : isHighlighted
            ? 'var(--accent-gold)'
            : 'var(--ink-primary)';

        return (
          <div
            key={pos}
            className="relative flex w-full items-center justify-between"
            style={{ height: `${cfg.barH}px` }}
            title={`第 ${pos} 爻（${val === 1 ? '阳爻' : '阴爻'}${isMoving ? ' · 动爻' : ''}）`}
          >
            {val === 1 ? (
              <span
                className="block h-full w-full rounded-[2px] transition-colors"
                style={{ backgroundColor: barColor }}
              />
            ) : (
              <>
                <span
                  className="block h-full rounded-[2px] transition-colors"
                  style={{
                    width: `calc(50% - ${cfg.breakGap / 2}px)`,
                    backgroundColor: barColor,
                  }}
                />
                <span
                  className="block h-full rounded-[2px] transition-colors"
                  style={{
                    width: `calc(50% - ${cfg.breakGap / 2}px)`,
                    backgroundColor: barColor,
                  }}
                />
              </>
            )}
            {isMoving && size !== 'sm' && (
              <span
                className="absolute -right-5 text-[11px] font-bold"
                style={{ color: 'var(--accent-cinnabar)' }}
              >
                {val === 1 ? '○' : '×'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
