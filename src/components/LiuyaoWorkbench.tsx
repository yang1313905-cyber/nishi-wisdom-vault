import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Coins,
  Dices,
  HelpCircle,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  castThreeCoins,
  computeNajiaPan,
  resolveLiuyaoReading,
  type FourSymbol,
} from '../engine/ichingEngine';
import type { BaguaItem, Hexagram64, TianjiDataset } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { HexagramManualCard, TaijiDial } from './HexagramManualCard';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import { SourceBadge } from './SourceBadge';

interface LiuyaoWorkbenchProps {
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  yaoLevelGuide: TianjiDataset['renjiandaoYaoLevelGuide'];
  jumpRequest?: { hexNumber: number; nonce: number } | null;
}

type SixYaos = [
  FourSymbol,
  FourSymbol,
  FourSymbol,
  FourSymbol,
  FourSymbol,
  FourSymbol,
];

const DEFAULT_YAOS: SixYaos = [7, 8, 8, 8, 7, 8]; // 水雷屯（静卦）

const FOUR_SYMBOL_OPTIONS: Array<{
  value: FourSymbol;
  label: string;
  coinDesc: string;
  glyph: string;
  isMoving: boolean;
}> = [
  { value: 7, label: '少阳(静)', coinDesc: '1背2字', glyph: '⚊', isMoving: false },
  { value: 8, label: '少阴(静)', coinDesc: '2背1字', glyph: '⚋', isMoving: false },
  { value: 9, label: '老阳(动)', coinDesc: '3背→变阴', glyph: '⚊○', isMoving: true },
  { value: 6, label: '老阴(动)', coinDesc: '3字→变阳', glyph: '⚋×', isMoving: true },
];

const YAO_CAST_ORDER = [
  '第 1 摇 · 初爻（最下）',
  '第 2 摇 · 二爻',
  '第 3 摇 · 三爻',
  '第 4 摇 · 四爻',
  '第 5 摇 · 五爻',
  '第 6 摇 · 上爻（最顶）',
];

function linesToStaticFourSymbols(lines: readonly number[]): SixYaos {
  return lines.map((v) => (v === 1 ? 7 : 8)) as SixYaos;
}

// 《天机道》p.61 互卦取爻来源（由下而上：内互取本卦二三四爻，外互取本卦三四五爻）
const MUTUAL_SOURCE_POSITIONS = [2, 3, 4, 3, 4, 5] as const;
const POS_SHORT_NAMES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'] as const;

export function LiuyaoWorkbench({
  baguaList,
  hexagrams,
  yaoLevelGuide,
  jumpRequest = null,
}: LiuyaoWorkbenchProps) {
  const { showSources } = useSourceVisibility();
  const hexByNum = useMemo(
    () => new Map(hexagrams.map((h) => [h.number, h])),
    [hexagrams],
  );

  const [yaos, setYaos] = useState<SixYaos>(() => {
    if (jumpRequest) {
      const h = hexagrams.find((item) => item.number === jumpRequest.hexNumber);
      if (h) return linesToStaticFourSymbols(h.lines);
    }
    return DEFAULT_YAOS;
  });
  const [inputMode, setInputMode] = useState<'manual' | 'coins' | 'catalog'>('manual');
  const [showGuide, setShowGuide] = useState(false);
  const manualRef = useRef<HTMLDivElement>(null);
  // 未完成的摇钱记录独立保存，六次齐全后才替换当前排盘。
  const [coinHistory, setCoinHistory] = useState<ReturnType<typeof castThreeCoins>[]>([]);
  const nextCoinSlot = coinHistory.length;
  const pendingCast = inputMode === 'coins' && nextCoinSlot < 6;
  const [catalogSearch, setCatalogSearch] = useState('');
  const [inspectTarget, setInspectTarget] = useState<'primary' | 'mutual' | 'changed'>(
    'primary',
  );

  useEffect(() => {
    if (!jumpRequest) return;
    const target = hexByNum.get(jumpRequest.hexNumber);
    if (!target) return;
    setYaos(linesToStaticFourSymbols(target.lines));
    setCoinHistory([]);
    setInspectTarget('primary');
    setInputMode('manual');
  }, [jumpRequest, hexByNum]);

  const reading = useMemo(() => resolveLiuyaoReading(yaos), [yaos]);
  const mutualPan = useMemo(
    () => computeNajiaPan(reading.mutual.lines),
    [reading.mutual.lines],
  );
  const changedOwnPan = useMemo(
    () => (reading.changed ? computeNajiaPan(reading.changed.lines) : null),
    [reading.changed],
  );

  const primaryHex = hexByNum.get(reading.primary.number) ?? hexagrams[0];
  const mutualHex = hexByNum.get(reading.mutual.number) ?? null;
  const changedHex = reading.changed
    ? (hexByNum.get(reading.changed.number) ?? null)
    : null;

  const activeTarget: 'primary' | 'mutual' | 'changed' =
    inspectTarget === 'mutual' && mutualHex
      ? 'mutual'
      : inspectTarget === 'changed' && changedHex && reading.changed
        ? 'changed'
        : 'primary';

  const displayedHex =
    activeTarget === 'mutual' && mutualHex
      ? mutualHex
      : activeTarget === 'changed' && changedHex
        ? changedHex
        : primaryHex;

  const updateYao = (index: number, value: FourSymbol) => {
    setCoinHistory([]);
    setYaos((prev) => {
      const next = [...prev] as SixYaos;
      next[index] = value;
      return next;
    });
    setInspectTarget('primary');
  };

  const castCoins = (all: boolean) => {
    const previous = nextCoinSlot === 6 ? [] : coinHistory;
    const count = all ? 6 - previous.length : 1;
    const results = [...previous, ...Array.from({ length: count }, () => castThreeCoins())];
    setCoinHistory(results);
    if (results.length === 6) {
      setYaos(results.map((r) => r.value) as SixYaos);
      setInspectTarget('primary');
    }
  };

  const selectHexagramDirectly = (hexNumber: number) => {
    const target = hexByNum.get(hexNumber);
    if (!target) return;
    setYaos(linesToStaticFourSymbols(target.lines));
    setCoinHistory([]);
    setInspectTarget('primary');
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim();
    if (!q) return hexagrams;
    return hexagrams.filter(
      (h) =>
        h.name.includes(q) ||
        h.shortName.includes(q) ||
        String(h.number) === q ||
        h.palaceLabel.includes(q),
    );
  }, [hexagrams, catalogSearch]);

  return (
    <div className="oracle-workspace space-y-5">
      <div>
        <div className="oracle-heading">
          <TaijiDial />
          <div>
            <h1 className="font-serif-cn">六爻起卦</h1>
            <p>从初爻到上爻，逐爻录入。点选卦象可对照纳甲与原文。</p>
            <SourceBadge label="《人间道》六爻全解 · 《天机道》纳甲世应 · 《地脉道》" />
          </div>
          <button
            type="button"
            aria-expanded={showGuide}
            onClick={() => setShowGuide((v) => !v)}
            className="oracle-link"
          >
            <HelpCircle size={16} />
            {showGuide ? '收起指南' : '起卦指南'}
          </button>
        </div>

        {/* 如何执行六爻：分步可执行操作手册 */}
        {showGuide && (
          <div
            className="mt-4 rounded-xl p-4"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-cn text-base font-bold">
                三枚铜钱起卦法
              </h2>
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                卦辞与逐爻解说可在排盘下方查阅。
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StepCard
                step="01"
                title="静心定问"
                body="备三枚相同铜钱（或同面值硬币），事前定好「字面（正面）」与「背面（花/国徽面）」。静心默念所问之具体一事，一事一占。"
              />
              <StepCard
                step="02"
                title="自下而上摇六次"
                body="双手合捧三钱轻摇后掷出，共摇 6 次。第 1 次记为初爻（最下），依次向上至第 6 次为上爻（最顶），切勿颠倒顺序。"
              />
              <StepCard
                step="03"
                title="按背字记四象"
                body="1背2字 = 少阳(⚊ 静)；2背1字 = 少阴(⚋ 静)；3背 = 老阳(⚊○ 动，阳变阴)；3字 = 老阴(⚋× 动，阴变阳)。"
              />
              <StepCard
                step="04"
                title="录入查卦"
                body="在下方点选 6 爻结果，系统自动排盘（本/互/变卦、世应六亲）并高亮动爻对应的《人间道》原文与倪师层级解说。"
              />
            </div>

            {/* 倪师《人间道》六爻层级定位参考（原书 p.7） */}
            {yaoLevelGuide.levels.length > 0 && (
              <div
                className="mt-3 rounded-lg p-3"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="font-serif-cn text-xs font-bold"
                    style={{ color: 'var(--accent-cinnabar)' }}
                  >
                    倪师《人间道》读爻心法 · 六爻时位层级定位
                    {showSources && '（原书第 7 页）'}
                  </span>
                  <SourceBadge source={yaoLevelGuide.source} />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {yaoLevelGuide.levels.map((lv) => (
                    <div
                      key={lv.position}
                      className="rounded-lg px-2.5 py-2 text-xs"
                      style={{ background: 'var(--bg-elevated)' }}
                    >
                      <div className="font-bold">{lv.title}</div>
                      <div
                        className="mt-0.5 text-[11px] leading-snug"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {lv.meaning}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 主操作区：左侧六爻输入台 + 右侧三卦排盘总览 */}
      <div className="oracle-columns">
        <div className="wisdom-card oracle-entry">
          <div className="oracle-modes" role="group" aria-label="起卦方式">
            {([
              ['manual', '录入六爻', BookOpenCheck],
              ['coins', '模拟摇钱', Coins],
              ['catalog', '卦名直查', Search],
            ] as const).map(([mode, name, Icon]) => (
              <button
                type="button"
                key={mode}
                onClick={() => setInputMode(mode)}
                aria-pressed={inputMode === mode}
              >
                <Icon size={15} />
                {name}
              </button>
            ))}
          </div>

          {inputMode === 'manual' && (
            <>
              <div className="flex items-center justify-between text-xs">
                <span>第 1 摇在最下方，逐爻向上录入</span>
                <button
                  type="button"
                  disabled={!reading.movingPositions.length}
                  onClick={() => {
                    setCoinHistory([]);
                    setYaos(yaos.map((v) => (v === 9 ? 7 : v === 6 ? 8 : v)) as SixYaos);
                    if (inspectTarget === 'changed') setInspectTarget('primary');
                  }}
                  className="oracle-link"
                >
                  <RotateCcw size={13} />
                  清除动爻
                </button>
              </div>
              <div className="yao-choice-row yao-choice-legend">
                <span>爻位</span>
                {FOUR_SYMBOL_OPTIONS.map((opt) => (
                  <span key={opt.value} data-moving={opt.isMoving}>
                    <b>{opt.label.slice(0, 2)}</b>
                    <small>{opt.coinDesc.split('→')[0]}</small>
                  </span>
                ))}
              </div>
              {[5, 4, 3, 2, 1, 0].map((idx) => {
                const row = reading.yaoRows[idx];
                return (
                  <div className="yao-choice-row" key={idx} role="group" aria-label={YAO_CAST_ORDER[idx]}>
                    <span title={YAO_CAST_ORDER[idx]}>
                      <b>{row.label}</b>
                      <small>{row.najiaGanZhi}</small>
                    </span>
                    {FOUR_SYMBOL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        title={opt.label + ' · ' + opt.coinDesc}
                        aria-label={POS_SHORT_NAMES[idx] + ' ' + opt.label + ' ' + opt.coinDesc}
                        aria-pressed={yaos[idx] === opt.value}
                        data-moving={opt.isMoving}
                        onClick={() => updateYao(idx, opt.value)}
                      >
                        <span className="yao-stroke" data-broken={opt.value % 2 === 0} />
                        {opt.isMoving && <span aria-hidden="true">{opt.value === 9 ? '○' : '×'}</span>}
                      </button>
                    ))}
                  </div>
                );
              })}
              <p className="yao-legend">少阳、少阴为静爻。老阳 ○ 变阴，老阴 × 变阳。</p>
            </>
          )}

          {inputMode === 'coins' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => castCoins(false)}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-[var(--ink-on-accent)]"
                  style={{ background: 'var(--accent-cinnabar)' }}
                >
                  <Dices className="h-4 w-4" />
                  {nextCoinSlot >= 6
                    ? '重新从初爻摇起'
                    : `摇第 ${nextCoinSlot + 1} 爻`}
                </button>
                <button
                  type="button"
                  onClick={() => castCoins(true)}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                    border: '1px solid var(--accent-gold)',
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                  {nextCoinSlot > 0 && pendingCast ? `补摇余下 ${6 - nextCoinSlot} 爻` : '一键起六爻'}
                </button>
              </div>

              <div className="space-y-2">
                {[5, 4, 3, 2, 1, 0].map((idx) => {
                  const rec = coinHistory[idx];
                  const opt = FOUR_SYMBOL_OPTIONS.find((o) => o.value === rec?.value);
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs"
                      style={{
                        background:
                          opt?.isMoving
                            ? 'var(--accent-cinnabar-soft)'
                            : 'var(--bg-elevated)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div>
                        <div className="font-semibold">{YAO_CAST_ORDER[idx]}</div>
                        <div style={{ color: 'var(--ink-muted)' }}>
                          {opt ? `${opt.glyph} ${opt.label}（${opt.coinDesc}）` : idx === nextCoinSlot ? '下一摇' : '待摇'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {rec ? (
                          rec.coins.map((face, ci) => (
                            <span
                              key={ci}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold"
                              style={{
                                background:
                                  face === 'back'
                                    ? 'var(--accent-gold)'
                                    : 'var(--bg-surface)',
                                color:
                                  face === 'back' ? 'var(--ink-on-accent)' : 'var(--ink-primary)',
                                border: '1.5px solid var(--accent-gold)',
                              }}
                              title={face === 'back' ? '背面(花)' : '正面(字)'}
                            >
                              {face === 'back' ? '背' : '字'}
                            </span>
                          ))
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>未掷</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {inputMode === 'catalog' && (
            <div className="flex flex-1 flex-col space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--ink-muted)' }}
                />
                <input
                  type="search"
                  aria-label="按卦名、简称、序号或宫位查找"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="卦名、简称、序号或宫位"
                  className="w-full rounded-xl py-2 pr-3 pl-9 text-xs outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                />
              </div>
              {!filteredCatalog.length && (
                <div role="status" className="py-6 text-center text-sm">
                  没有匹配的卦象。<button type="button" className="oracle-link" onClick={() => setCatalogSearch('')}>显示全部</button>
                </div>
              )}
              <div className="grid max-h-[430px] grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                {filteredCatalog.map((h) => {
                  const active = primaryHex?.number === h.number;
                  return (
                    <button
                      key={h.number}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectHexagramDirectly(h.number)}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition"
                      style={{
                        background: active
                          ? 'var(--accent-cinnabar)'
                          : 'var(--bg-elevated)',
                        color: active ? 'var(--ink-on-accent)' : 'var(--ink-primary)',
                      }}
                    >
                      <span className="text-base leading-none">{h.unicode}</span>
                      <div className="min-w-0">
                        <div className="font-serif-cn truncate font-bold">
                          {h.number}. {h.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {pendingCast ? (
          <div className="wisdom-card casting-progress">
            <div aria-hidden="true" className="casting-stack">
              {[5, 4, 3, 2, 1, 0].map((idx) => {
                const value = coinHistory[idx]?.value;
                return (
                  <span
                    key={idx}
                    className="yao-stroke"
                    data-pending={!value}
                    data-broken={value && value % 2 === 0}
                    data-moving={value === 9 || value === 6}
                  />
                );
              })}
            </div>
            <div role="status">
              <h2 className="font-serif-cn text-xl font-bold">已摇 {nextCoinSlot} / 6 爻</h2>
              <p>下一摇为{POS_SHORT_NAMES[nextCoinSlot]}，集齐六爻后排盘。</p>
              {nextCoinSlot > 0 && (
                <button type="button" className="oracle-link" onClick={() => setCoinHistory([])}>
                  <RotateCcw size={14} />重新开始
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="wisdom-card oracle-results">
            <div className="oracle-compare" role="group" aria-label="切换排盘与原文">
              <ResultHexCard
                badge="本卦"
                hex={primaryHex}
                movingPositions={reading.movingPositions}
                active={activeTarget === 'primary'}
                onClick={() => setInspectTarget('primary')}
              />
              {mutualHex && (
                <ResultHexCard
                  badge="互卦"
                  hex={mutualHex}
                  active={activeTarget === 'mutual'}
                  onClick={() => setInspectTarget('mutual')}
                />
              )}
              {changedHex ? (
                <ResultHexCard
                  badge="变卦"
                  hex={changedHex}
                  active={activeTarget === 'changed'}
                  onClick={() => setInspectTarget('changed')}
                />
              ) : (
                <div className="oracle-still">
                  <TaijiDial />
                  <strong className="font-serif-cn">静卦</strong>
                  <span>六爻皆静，无变卦</span>
                </div>
              )}
            </div>

            <div className="oracle-chart">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div aria-live="polite">
                  <h2 className="font-serif-cn text-lg font-bold">纳甲排盘</h2>
                  <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {activeTarget === 'primary' && (
                      <>
                        本卦：{reading.primary.name}（{primaryHex?.palaceLabel} ·{' '}
                        {reading.primary.shiYingGroup}）
                        {reading.movingPositions.length > 0
                          ? ` · 动爻：第 ${reading.movingPositions.join('、')} 爻`
                          : ' · 静卦无动爻'}
                      </>
                    )}
                    {activeTarget === 'mutual' && (
                      <>
                        互卦：{mutualPan.name}（{mutualHex?.palaceLabel} ·{' '}
                        {mutualPan.shiYingGroup} · 由本卦{reading.primary.name}二至五爻互出）
                      </>
                    )}
                    {activeTarget === 'changed' && reading.changed && (
                      <>
                        变卦：{reading.changed.name}（{changedHex?.palaceLabel} ·{' '}
                        {reading.changed.shiYingGroup} · 六亲依本卦
                        {primaryHex?.palaceLabel}五行定）
                      </>
                    )}
                  </p>
                </div>
                <SourceBadge label="《天机道》p.61–62、68–71" />
                <button
                  type="button"
                  className="oracle-link"
                  onClick={() => {
                    manualRef.current?.focus({ preventScroll: true });
                    manualRef.current?.scrollIntoView({ block: 'start' });
                  }}
                >
                  <BookOpenCheck size={15} /> 查阅{displayedHex?.shortName}卦原文
                </button>
              </div>

              <div className="overflow-x-auto" role="region" aria-label="六爻纳甲排盘，可横向滚动" tabIndex={0}>
                <table className="w-full min-w-[515px] border-collapse text-xs">
                  <thead>
                    <tr
                      style={{
                        background: 'var(--bg-elevated)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      <th className="px-2.5 py-2 text-left">爻名</th>
                      <th className="px-2.5 py-2 text-center">
                        {activeTarget === 'primary'
                          ? '本卦爻'
                          : activeTarget === 'mutual'
                            ? '互卦爻'
                            : '变卦爻'}
                      </th>
                      <th className="px-2.5 py-2 text-left">六亲</th>
                      <th className="px-2.5 py-2 text-left">纳甲干支</th>
                      <th className="px-2.5 py-2 text-center">干支配数</th>
                      <th className="px-2.5 py-2 text-center">世/应</th>
                      <th className="px-2.5 py-2 text-left">
                        {activeTarget === 'primary'
                          ? '动变（变卦）'
                          : activeTarget === 'mutual'
                            ? '本卦取爻来源'
                            : '本卦原爻对照'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[5, 4, 3, 2, 1, 0].map((idx) => {
                      if (activeTarget === 'mutual') {
                        const row = mutualPan.najia[idx];
                        const srcPos = MUTUAL_SOURCE_POSITIONS[idx];
                        const srcRow = reading.yaoRows[srcPos - 1];
                        return (
                          <tr
                            key={`mut-${row.position}`}
                            style={{
                              borderBottom: '1px solid var(--border-hairline)',
                              background: row.isShi
                                ? 'var(--accent-gold-soft)'
                                : 'transparent',
                            }}
                          >
                            <td className="px-2.5 py-2.5 font-semibold">{row.label}</td>
                            <td className="px-2.5 py-2.5 text-center">
                              <div className="inline-flex items-center gap-1">
                                <HexagramGlyph lines={[row.yaoValue]} size="sm" />
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 font-semibold">
                              {row.sixRelative}
                            </td>
                            <td className="font-mono-cn px-2.5 py-2.5">
                              {row.najiaGanZhi}
                            </td>
                            <td
                              className="font-mono-cn px-2.5 py-2.5 text-center"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {row.stemNayinNumber}+{row.nayinNumber}={row.ganZhiTotal}
                            </td>
                            <td className="px-2.5 py-2.5 text-center">
                              {row.isShi && <span className="seal-tag">世</span>}
                              {row.isYing && (
                                <span
                                  className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                                  style={{
                                    background: 'var(--accent-jade-soft)',
                                    color: 'var(--accent-jade)',
                                  }}
                                >
                                  应
                                </span>
                              )}
                            </td>
                            <td
                              className="px-2.5 py-2.5"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              ← 本卦{POS_SHORT_NAMES[srcPos - 1]}（{srcRow.label}）
                            </td>
                          </tr>
                        );
                      }

                      if (activeTarget === 'changed' && reading.changed) {
                        const row = reading.changed.najia[idx];
                        const ownRow = changedOwnPan?.najia[idx];
                        const srcRow = reading.yaoRows[idx];
                        const isFromMoving = srcRow.isMoving;
                        return (
                          <tr
                            key={`chg-${row.position}`}
                            style={{
                              borderBottom: '1px solid var(--border-hairline)',
                              background: isFromMoving
                                ? 'var(--accent-cinnabar-soft)'
                                : row.isShi
                                  ? 'var(--accent-gold-soft)'
                                  : 'transparent',
                            }}
                          >
                            <td className="px-2.5 py-2.5 font-semibold">{row.label}</td>
                            <td className="px-2.5 py-2.5 text-center">
                              <div className="inline-flex items-center gap-1">
                                <HexagramGlyph lines={[row.yaoValue]} size="sm" />
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 font-semibold">
                              {row.sixRelative}
                              {ownRow && ownRow.sixRelative !== row.sixRelative && (
                                <span
                                  className="ml-1 text-[10px] font-normal"
                                  style={{ color: 'var(--ink-muted)' }}
                                  title={`按变卦自身${changedHex?.palaceLabel}五行为${ownRow.sixRelative}`}
                                >
                                  (本宫:{ownRow.sixRelative})
                                </span>
                              )}
                            </td>
                            <td className="font-mono-cn px-2.5 py-2.5">
                              {row.najiaGanZhi}
                            </td>
                            <td
                              className="font-mono-cn px-2.5 py-2.5 text-center"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {row.stemNayinNumber}+{row.nayinNumber}={row.ganZhiTotal}
                            </td>
                            <td className="px-2.5 py-2.5 text-center">
                              {row.isShi && <span className="seal-tag">世</span>}
                              {row.isYing && (
                                <span
                                  className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                                  style={{
                                    background: 'var(--accent-jade-soft)',
                                    color: 'var(--accent-jade)',
                                  }}
                                >
                                  应
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-2.5">
                              <span
                                style={{
                                  color: isFromMoving
                                    ? 'var(--accent-cinnabar)'
                                    : 'var(--ink-muted)',
                                  fontWeight: isFromMoving ? 600 : 400,
                                }}
                              >
                                {isFromMoving ? '变自 ← ' : '静 · '}
                                {srcRow.sixRelative} {srcRow.najiaGanZhi}
                              </span>
                            </td>
                          </tr>
                        );
                      }

                      const row = reading.yaoRows[idx];
                      return (
                        <tr
                          key={`pri-${row.position}`}
                          style={{
                            borderBottom: '1px solid var(--border-hairline)',
                            background: row.isMoving
                              ? 'var(--accent-cinnabar-soft)'
                              : row.isShi
                                ? 'var(--accent-gold-soft)'
                                : 'transparent',
                          }}
                        >
                          <td className="px-2.5 py-2.5 font-semibold">{row.label}</td>
                          <td className="px-2.5 py-2.5 text-center">
                            <div className="inline-flex items-center gap-1">
                              <HexagramGlyph
                                lines={[row.yaoValue]}
                                movingPositions={row.isMoving ? [1] : []}
                                size="sm"
                              />
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 font-semibold">
                            {row.sixRelative}
                          </td>
                          <td className="font-mono-cn px-2.5 py-2.5">
                            {row.najiaGanZhi}
                          </td>
                          <td
                            className="font-mono-cn px-2.5 py-2.5 text-center"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {row.stemNayinNumber}+{row.nayinNumber}={row.ganZhiTotal}
                          </td>
                          <td className="px-2.5 py-2.5 text-center">
                            {row.isShi && <span className="seal-tag">世</span>}
                            {row.isYing && (
                              <span
                                className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                                style={{
                                  background: 'var(--accent-jade-soft)',
                                  color: 'var(--accent-jade)',
                                }}
                              >
                                应
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5">
                            {row.changedGanZhi ? (
                              <span
                                style={{
                                  color: row.isMoving
                                    ? 'var(--accent-cinnabar)'
                                    : 'var(--ink-muted)',
                                  fontWeight: row.isMoving ? 600 : 400,
                                }}
                              >
                                {row.isMoving ? '变 → ' : ''}
                                {row.changedSixRelative} {row.changedGanZhi}
                              </span>
                            ) : (
                              <span style={{ color: 'var(--ink-muted)' }}>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {!pendingCast && displayedHex && (
        <div className="oracle-jump" ref={manualRef} tabIndex={-1}>
          <HexagramManualCard
            key={`${displayedHex.number}-${activeTarget}-${reading.movingPositions.join(',')}`}
            hexagram={displayedHex}
            baguaList={baguaList}
            movingPositions={
              activeTarget === 'primary' ? reading.movingPositions : []
            }
            mutualHexagram={activeTarget === 'primary' ? mutualHex : null}
            changedHexagram={activeTarget === 'primary' ? changedHex : null}
            onJumpToHexagram={(num, target) => {
              if (target) setInspectTarget(target);
              else selectHexagramDirectly(num);
            }}
          />
        </div>
      )}
    </div>
  );
}

function StepCard({
  step,
  title,
  body,
}: {
  step: string;
  title: string;
  body: string;
}) {
  return (
    <div
      className="rounded-xl p-3.5"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="font-mono-cn rounded-md px-1.5 py-0.5 text-[11px] font-bold"
          style={{
            background: 'var(--accent-cinnabar-soft)',
            color: 'var(--accent-cinnabar)',
          }}
        >
          STEP {step}
        </span>
        <span className="font-serif-cn text-sm font-bold">{title}</span>
      </div>
      <p
        className="mt-2 text-xs leading-6"
        style={{ color: 'var(--ink-secondary)' }}
      >
        {body}
      </p>
    </div>
  );
}

function ResultHexCard({
  badge,
  hex,
  movingPositions = [],
  active,
  onClick,
}: {
  badge: string;
  hex: Hexagram64;
  movingPositions?: number[];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}>
      <span>{badge} · {String(hex.number).padStart(2, '0')}</span>
      <HexagramGlyph lines={hex.lines} movingPositions={movingPositions} size="sm" />
      <strong className="font-serif-cn">{hex.name}</strong>
    </button>
  );
}
