import { useEffect, useMemo, useState } from 'react';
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
  type CoinFace,
  type FourSymbol,
} from '../engine/ichingEngine';
import type { BaguaItem, Hexagram64, TianjiDataset } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { HexagramManualCard } from './HexagramManualCard';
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
  const [showGuide, setShowGuide] = useState(true);
  const [coinHistory, setCoinHistory] = useState<
    Array<{ coins: [CoinFace, CoinFace, CoinFace]; value: FourSymbol } | null>
  >([null, null, null, null, null, null]);
  const [nextCoinSlot, setNextCoinSlot] = useState(0);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [inspectTarget, setInspectTarget] = useState<'primary' | 'mutual' | 'changed'>(
    'primary',
  );

  useEffect(() => {
    if (!jumpRequest) return;
    const target = hexByNum.get(jumpRequest.hexNumber);
    if (!target) return;
    setYaos(linesToStaticFourSymbols(target.lines));
    setCoinHistory([null, null, null, null, null, null]);
    setNextCoinSlot(0);
    setInspectTarget('primary');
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
    setYaos((prev) => {
      const next = [...prev] as SixYaos;
      next[index] = value;
      return next;
    });
    setInspectTarget('primary');
  };

  const handleCastNextCoin = () => {
    const slot = nextCoinSlot >= 6 ? 0 : nextCoinSlot;
    const res = castThreeCoins();
    setCoinHistory((prev) => {
      const base = slot === 0 ? [null, null, null, null, null, null] : [...prev];
      base[slot] = res;
      return base;
    });
    updateYao(slot, res.value);
    setNextCoinSlot(slot + 1);
  };

  const handleCastAllSix = () => {
    const results = Array.from({ length: 6 }, () => castThreeCoins());
    setCoinHistory(results);
    setYaos(results.map((r) => r.value) as SixYaos);
    setNextCoinSlot(6);
    setInspectTarget('primary');
  };

  const selectHexagramDirectly = (hexNumber: number) => {
    const target = hexByNum.get(hexNumber);
    if (!target) return;
    setYaos(linesToStaticFourSymbols(target.lines));
    setCoinHistory([null, null, null, null, null, null]);
    setNextCoinSlot(0);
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
    <div className="space-y-6">
      {/* 顶部标题与模式切换 */}
      <div className="wisdom-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif-cn text-2xl font-bold">
                六爻起卦执行与说明书式查卦台
              </h1>
              <SourceBadge label="《人间道》六爻全解 · 《天机道》纳甲世应 · 《地脉道》" />
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              按步骤完成真实六爻起卦后，在此录入六爻结果（含动爻），像翻查说明书一样立即锁定<strong>本卦、互卦、变卦</strong>、<strong>动爻直达解说</strong>、<strong>纳甲六亲世应排盘</strong>及倪师《人间道》六爻层级定位。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              style={{
                background: 'var(--accent-gold-soft)',
                color: 'var(--accent-gold)',
              }}
            >
              <HelpCircle className="h-4 w-4" />
              {showGuide ? '收起起卦执行指南' : '展开如何执行六爻'}
            </button>
          </div>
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
                如何执行六爻起卦（传统三枚铜钱起卦实操步骤）
              </h2>
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                注：铜钱摇卦为传统通用起卦法；起卦后的卦辞、六爻、纳甲世应与解说 100% 源自本库倪师原著
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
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
                title="录入直查说明书"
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
      <div className="grid gap-6 xl:grid-cols-[440px_1fr]">
        {/* 左侧：三种输入方式 */}
        <div className="wisdom-card flex flex-col p-5">
          <div
            className="mb-4 grid grid-cols-3 gap-1 rounded-xl p-1"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => setInputMode('manual')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold"
              style={{
                background:
                  inputMode === 'manual' ? 'var(--bg-surface)' : 'transparent',
                color:
                  inputMode === 'manual'
                    ? 'var(--accent-cinnabar)'
                    : 'var(--ink-secondary)',
              }}
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              录入六爻
            </button>
            <button
              type="button"
              onClick={() => setInputMode('coins')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold"
              style={{
                background:
                  inputMode === 'coins' ? 'var(--bg-surface)' : 'transparent',
                color:
                  inputMode === 'coins'
                    ? 'var(--accent-cinnabar)'
                    : 'var(--ink-secondary)',
              }}
            >
              <Coins className="h-3.5 w-3.5" />
              模拟摇钱
            </button>
            <button
              type="button"
              onClick={() => setInputMode('catalog')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold"
              style={{
                background:
                  inputMode === 'catalog' ? 'var(--bg-surface)' : 'transparent',
                color:
                  inputMode === 'catalog'
                    ? 'var(--accent-cinnabar)'
                    : 'var(--ink-secondary)',
              }}
            >
              <Search className="h-3.5 w-3.5" />
              按卦名直查
            </button>
          </div>

          {inputMode === 'manual' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--ink-muted)' }}>
                  按视觉由上(第6摇)至下(第1摇)点选实算结果
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setYaos(
                      yaos.map((v) => (v === 9 ? 7 : v === 6 ? 8 : v)) as SixYaos,
                    );
                    if (inspectTarget === 'changed') setInspectTarget('primary');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  <RotateCcw className="h-3 w-3" />
                  清除动爻
                </button>
              </div>

              {[5, 4, 3, 2, 1, 0].map((idx) => {
                const current = yaos[idx];
                const isMoving = current === 6 || current === 9;
                return (
                  <div
                    key={idx}
                    className="rounded-xl p-2.5"
                    style={{
                      background: isMoving
                        ? 'var(--accent-cinnabar-soft)'
                        : 'var(--bg-elevated)',
                      border: isMoving
                        ? '1px solid var(--accent-cinnabar)'
                        : '1px solid var(--border-hairline)',
                    }}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold">{YAO_CAST_ORDER[idx]}</span>
                      <span
                        className="font-mono-cn text-[11px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {reading.yaoRows[idx].label} ·{' '}
                        {reading.yaoRows[idx].najiaGanZhi}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {FOUR_SYMBOL_OPTIONS.map((opt) => {
                        const active = current === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateYao(idx, opt.value)}
                            className="cursor-pointer rounded-lg px-1.5 py-1.5 text-center transition"
                            style={{
                              background: active
                                ? opt.isMoving
                                  ? 'var(--accent-cinnabar)'
                                  : 'var(--ink-primary)'
                                : 'var(--bg-surface)',
                              color: active
                                ? 'var(--bg-surface)'
                                : 'var(--ink-primary)',
                              border: '1px solid var(--border-hairline)',
                            }}
                          >
                            <div className="text-sm font-bold leading-none">
                              {opt.glyph}
                            </div>
                            <div className="mt-1 text-[10px] leading-none opacity-90">
                              {opt.label}
                            </div>
                            <div className="mt-0.5 text-[9px] opacity-70">
                              {opt.coinDesc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {inputMode === 'coins' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCastNextCoin}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-white"
                  style={{ background: 'var(--accent-cinnabar)' }}
                >
                  <Dices className="h-4 w-4" />
                  {nextCoinSlot >= 6
                    ? '重新从初爻摇起'
                    : `摇第 ${nextCoinSlot + 1} 爻`}
                </button>
                <button
                  type="button"
                  onClick={handleCastAllSix}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                    border: '1px solid var(--accent-gold)',
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                  一键起六爻
                </button>
              </div>

              <div className="space-y-2">
                {[5, 4, 3, 2, 1, 0].map((idx) => {
                  const rec = coinHistory[idx];
                  const val = yaos[idx];
                  const opt = FOUR_SYMBOL_OPTIONS.find((o) => o.value === val)!;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs"
                      style={{
                        background:
                          val === 6 || val === 9
                            ? 'var(--accent-cinnabar-soft)'
                            : 'var(--bg-elevated)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div>
                        <div className="font-semibold">{YAO_CAST_ORDER[idx]}</div>
                        <div style={{ color: 'var(--ink-muted)' }}>
                          {opt.glyph} {opt.label}（{opt.coinDesc}）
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
                                  face === 'back' ? '#fff' : 'var(--ink-primary)',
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
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="输入卦名、简称、序号或宫位（如 屯、大壮、59）"
                  className="w-full rounded-xl py-2 pr-3 pl-9 text-xs outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                />
              </div>
              <div className="grid max-h-[430px] grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                {filteredCatalog.map((h) => {
                  const active = primaryHex?.number === h.number;
                  return (
                    <button
                      key={h.number}
                      type="button"
                      onClick={() => selectHexagramDirectly(h.number)}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition"
                      style={{
                        background: active
                          ? 'var(--accent-cinnabar)'
                          : 'var(--bg-elevated)',
                        color: active ? '#fff' : 'var(--ink-primary)',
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

        {/* 右侧：本卦 / 互卦 / 变卦三卡联动 + 完整纳甲世应六亲排盘表 */}
        <div className="space-y-4">
          {/* 三卦总览切换卡片 */}
          <div className="grid gap-3 sm:grid-cols-3">
            <ResultHexCard
              badge="本卦（当前主象）"
              hex={primaryHex}
              movingPositions={reading.movingPositions}
              active={activeTarget === 'primary'}
              onClick={() => setInspectTarget('primary')}
            />
            {mutualHex && (
              <ResultHexCard
                badge="互卦（中四爻内机）"
                hex={mutualHex}
                active={activeTarget === 'mutual'}
                onClick={() => setInspectTarget('mutual')}
              />
            )}
            {changedHex ? (
              <ResultHexCard
                badge="变卦（动爻所趋）"
                hex={changedHex}
                active={activeTarget === 'changed'}
                accent="cinnabar"
                onClick={() => setInspectTarget('changed')}
              />
            ) : (
              <div
                className="wisdom-card flex flex-col items-center justify-center p-4 text-center text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                <div className="font-serif-cn text-sm font-bold">无动爻（静卦）</div>
                <p className="mt-1">当前六爻皆为静爻，直接以本卦卦辞与世应详断。</p>
              </div>
            )}
          </div>

          {/* 完整六爻纳甲排盘（随本卦 / 互卦 / 变卦即时切换联动） */}
          <div className="wisdom-card p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif-cn text-base font-bold sm:text-lg">
                    实时六爻装卦排盘 ·{' '}
                    {activeTarget === 'primary'
                      ? '本卦'
                      : activeTarget === 'mutual'
                        ? '互卦'
                        : '变卦'}
                  </h2>
                  <div
                    className="inline-flex rounded-lg p-0.5 text-[11px]"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setInspectTarget('primary')}
                      className="cursor-pointer rounded-md px-2 py-0.5 font-semibold transition"
                      style={{
                        background:
                          activeTarget === 'primary'
                            ? 'var(--bg-surface)'
                            : 'transparent',
                        color:
                          activeTarget === 'primary'
                            ? 'var(--accent-gold)'
                            : 'var(--ink-muted)',
                      }}
                    >
                      本卦
                    </button>
                    {mutualHex && (
                      <button
                        type="button"
                        onClick={() => setInspectTarget('mutual')}
                        className="cursor-pointer rounded-md px-2 py-0.5 font-semibold transition"
                        style={{
                          background:
                            activeTarget === 'mutual'
                              ? 'var(--bg-surface)'
                              : 'transparent',
                          color:
                            activeTarget === 'mutual'
                              ? 'var(--accent-gold)'
                              : 'var(--ink-muted)',
                        }}
                      >
                        互卦
                      </button>
                    )}
                    {changedHex && reading.changed && (
                      <button
                        type="button"
                        onClick={() => setInspectTarget('changed')}
                        className="cursor-pointer rounded-md px-2 py-0.5 font-semibold transition"
                        style={{
                          background:
                            activeTarget === 'changed'
                              ? 'var(--accent-cinnabar)'
                              : 'transparent',
                          color:
                            activeTarget === 'changed'
                              ? '#fff'
                              : 'var(--ink-muted)',
                        }}
                      >
                        变卦
                      </button>
                    )}
                  </div>
                </div>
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
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-xs">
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
      </div>

      {/* 下方完整卦象说明书（点击本卦/互卦/变卦无缝切换） */}
      {displayedHex && (
        <HexagramManualCard
          key={`${displayedHex.number}-${activeTarget}-${reading.movingPositions.join(',')}`}
          hexagram={displayedHex}
          baguaList={baguaList}
          movingPositions={
            activeTarget === 'primary' ? reading.movingPositions : []
          }
          mutualHexagram={activeTarget === 'primary' ? mutualHex : null}
          changedHexagram={activeTarget === 'primary' ? changedHex : null}
          onJumpToHexagram={(num) => {
            if (mutualHex && num === mutualHex.number) {
              setInspectTarget('mutual');
            } else if (changedHex && num === changedHex.number) {
              setInspectTarget('changed');
            } else {
              selectHexagramDirectly(num);
            }
          }}
        />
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
  accent = 'gold',
  onClick,
}: {
  badge: string;
  hex: Hexagram64;
  movingPositions?: number[];
  active: boolean;
  accent?: 'gold' | 'cinnabar';
  onClick: () => void;
}) {
  const accentColor =
    accent === 'cinnabar' ? 'var(--accent-cinnabar)' : 'var(--accent-gold)';
  const accentSoft =
    accent === 'cinnabar'
      ? 'var(--accent-cinnabar-soft)'
      : 'var(--accent-gold-soft)';

  return (
    <button
      type="button"
      onClick={onClick}
      className="wisdom-card flex cursor-pointer items-center gap-3.5 p-4 text-left transition"
      style={{
        background: active ? accentSoft : 'var(--bg-surface)',
        border: active
          ? `1.5px solid ${accentColor}`
          : '1px solid var(--border-hairline)',
      }}
    >
      <HexagramGlyph
        lines={hex.lines}
        movingPositions={movingPositions}
        size="sm"
      />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold" style={{ color: accentColor }}>
          {badge}
        </div>
        <div className="font-serif-cn mt-0.5 truncate text-lg font-bold">
          {hex.unicode} {hex.name}
        </div>
        <div
          className="text-[11px]"
          style={{ color: active ? accentColor : 'var(--ink-muted)' }}
        >
          {active ? '● 当前排盘与说明书' : '点击切换排盘与说明书'}
        </div>
      </div>
    </button>
  );
}
