import { useMemo, useState } from 'react';
import { ArrowLeftRight, Compass, Layers, RotateCcw, Sparkles } from 'lucide-react';
import type { BaguaItem, Hexagram64, TrigramKey } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { HexagramManualCard } from './HexagramManualCard';
import { SourceBadge } from './SourceBadge';

interface BaguaCompassModuleProps {
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  onJumpToLiuyao?: (hexNumber: number) => void;
}

type CompassSystem = 'houtian' | 'xiantian' | 'dual';
type InteractionMode = 'inspect' | 'combine';

const WUXING_COLORS: Record<string, string> = {
  wood: '#2e7d5b',
  fire: '#c4422c',
  earth: '#a87c2b',
  metal: '#6d7785',
  water: '#2b5f8a',
};

function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  // 0 deg = top (South), clockwise: 90 = right (West), 180 = bottom (North), 270 = left (East)
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

export function BaguaCompassModule({
  baguaList,
  hexagrams,
  onJumpToLiuyao,
}: BaguaCompassModuleProps) {
  const [system, setSystem] = useState<CompassSystem>('houtian');
  const [mode, setMode] = useState<InteractionMode>('inspect');
  const [selectedKey, setSelectedKey] = useState<TrigramKey>('qian');
  const [upperKey, setUpperKey] = useState<TrigramKey | null>('qian');
  const [lowerKey, setLowerKey] = useState<TrigramKey | null>('kun');
  const [nextPickSlot, setNextPickSlot] = useState<'upper' | 'lower'>('upper');

  const baguaMap = useMemo(
    () => new Map(baguaList.map((b) => [b.key, b])),
    [baguaList],
  );

  const selectedBagua = baguaMap.get(selectedKey) ?? baguaList[0];

  const hexByPair = useMemo(() => {
    const map = new Map<string, Hexagram64>();
    for (const h of hexagrams) {
      map.set(`${h.upperTrigram}:${h.lowerTrigram}`, h);
    }
    return map;
  }, [hexagrams]);

  const combinedHex = useMemo(() => {
    if (!upperKey || !lowerKey) return null;
    return hexByPair.get(`${upperKey}:${lowerKey}`) ?? null;
  }, [upperKey, lowerKey, hexByPair]);

  // 计算互卦（按《天机道》p.61：2-4爻为下互，3-5爻为上互）
  const mutualHex = useMemo(() => {
    if (!combinedHex) return null;
    const l = combinedHex.lines;
    const match = (a: number, b: number, c: number) =>
      baguaList.find((t) => t.lines[0] === a && t.lines[1] === b && t.lines[2] === c)
        ?.key;
    const lo = match(l[1], l[2], l[3]);
    const up = match(l[2], l[3], l[4]);
    if (!lo || !up) return null;
    return hexByPair.get(`${up}:${lo}`) ?? null;
  }, [combinedHex, baguaList, hexByPair]);

  const handleTrigramClick = (key: TrigramKey) => {
    setSelectedKey(key);
    if (mode === 'combine') {
      if (nextPickSlot === 'upper') {
        setUpperKey(key);
        setNextPickSlot('lower');
      } else {
        setLowerKey(key);
        setNextPickSlot('upper');
      }
    }
  };

  const handleSwap = () => {
    setUpperKey(lowerKey);
    setLowerKey(upperKey);
  };

  // 用于外环渲染的排序（先天或后天；双环模式下外环为后天、内环为先天）
  const outerSystem: 'houtian' | 'xiantian' =
    system === 'xiantian' ? 'xiantian' : 'houtian';

  const compassSize = 620;
  const cx = compassSize / 2;
  const cy = compassSize / 2;

  return (
    <div className="space-y-6">
      {/* 顶部控制栏 */}
      <div className="wisdom-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif-cn text-2xl font-bold">
                八卦大罗盘与两两重卦合成器
              </h1>
              <SourceBadge label="《天机道》第 13–14、49、61 页 · 《地脉道》" />
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              传统上南下北、左东右西罗盘排布。自由切换<strong>先天八卦（体）</strong>、<strong>后天八卦（用）</strong>与<strong>双环对照</strong>；点击任意卦象直读倪师《八卦之性悟》原话，或在「两两组合」模式下点选上下二卦即时合成六十四卦全解。
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {/* 先天/后天切换 */}
            <div
              className="grid w-full grid-cols-3 rounded-xl p-1 sm:inline-flex sm:w-auto"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              {(
                [
                  { id: 'houtian', label: '后天八卦(用)' },
                  { id: 'xiantian', label: '先天八卦(体)' },
                  { id: 'dual', label: '双环对照' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSystem(opt.id)}
                  className="min-h-[36px] cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:px-3"
                  style={{
                    background:
                      system === opt.id ? 'var(--bg-surface)' : 'transparent',
                    color:
                      system === opt.id
                        ? 'var(--accent-cinnabar)'
                        : 'var(--ink-secondary)',
                    boxShadow:
                      system === opt.id ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 单卦研习 vs 两两组合 */}
            <div
              className="grid w-full grid-cols-2 rounded-xl p-1 sm:inline-flex sm:w-auto"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <button
                type="button"
                onClick={() => setMode('inspect')}
                className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                style={{
                  background:
                    mode === 'inspect' ? 'var(--accent-jade)' : 'transparent',
                  color: mode === 'inspect' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                <Compass className="h-3.5 w-3.5" />
                单卦研习
              </button>
              <button
                type="button"
                onClick={() => setMode('combine')}
                className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                style={{
                  background:
                    mode === 'combine'
                      ? 'var(--accent-cinnabar)'
                      : 'transparent',
                  color: mode === 'combine' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                <Layers className="h-3.5 w-3.5" />
                两两组合(64卦)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 主体：左侧超大 SVG 八卦图 + 右侧实时解读与合成面板 */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,640px)_1fr]">
        {/* 超大交互式八卦罗盘（手机端紧凑内边距，占满屏宽便于点选） */}
        <div className="wisdom-card flex flex-col items-center p-2.5 sm:p-6">
          <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
            <span style={{ color: 'var(--ink-muted)' }}>
              {mode === 'combine'
                ? `点击罗盘选「${nextPickSlot === 'upper' ? '上卦(外卦)' : '下卦(内卦)'}」合成重卦`
                : '点击八卦扇区查看完整卦性、方位与倪师原话'}
            </span>
            <span className="font-mono-cn" style={{ color: 'var(--accent-gold)' }}>
              上南 · 下北 · 左东 · 右西
            </span>
          </div>

          <div className="w-full max-w-[600px]">
            <svg
              viewBox={`0 0 ${compassSize} ${compassSize}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label="交互式八卦罗盘"
            >
              <defs>
                <radialGradient id="compassAura" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--accent-gold)" stopOpacity="0.14" />
                  <stop offset="70%" stopColor="var(--accent-gold)" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="var(--accent-gold)" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* 外圈光晕与方位刻度环 */}
              <circle cx={cx} cy={cy} r={300} fill="url(#compassAura)" />
              <circle
                cx={cx}
                cy={cy}
                r={292}
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1.5"
              />
              <circle
                cx={cx}
                cy={cy}
                r={262}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />

              {/* 方位外文字标识 */}
              {[
                { label: '正南', deg: 0 },
                { label: '西南', deg: 45 },
                { label: '正西', deg: 90 },
                { label: '西北', deg: 135 },
                { label: '正北', deg: 180 },
                { label: '东北', deg: 225 },
                { label: '正东', deg: 270 },
                { label: '东南', deg: 315 },
              ].map((d) => {
                const pos = polarToCartesian(cx, cy, 277, d.deg);
                return (
                  <text
                    key={d.label}
                    x={pos.x}
                    y={pos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12"
                    fontWeight="600"
                    fill="var(--ink-muted)"
                  >
                    {d.label}
                  </text>
                );
              })}

              {/* 主交互八扇区（外环） */}
              {baguaList.map((item) => {
                const angle =
                  outerSystem === 'xiantian'
                    ? item.xiantian.angleDeg
                    : item.houtian.angleDeg;
                const startDeg = angle - 22.5;
                const endDeg = angle + 22.5;
                const rInner = system === 'dual' ? 148 : 112;
                const rOuter = 258;
                const pathD = describeAnnularSector(
                  cx,
                  cy,
                  rInner,
                  rOuter,
                  startDeg,
                  endDeg,
                );

                const isSelected = selectedKey === item.key;
                const isUpper = mode === 'combine' && upperKey === item.key;
                const isLower = mode === 'combine' && lowerKey === item.key;
                const wxColor = WUXING_COLORS[item.wuxing] ?? 'var(--accent-gold)';

                let fill = 'var(--bg-surface)';
                let stroke = 'var(--border-strong)';
                let strokeWidth = 1.2;

                if (isUpper && isLower) {
                  fill = 'var(--accent-cinnabar-soft)';
                  stroke = 'var(--accent-cinnabar)';
                  strokeWidth = 2.8;
                } else if (isUpper) {
                  fill = 'var(--accent-cinnabar-soft)';
                  stroke = 'var(--accent-cinnabar)';
                  strokeWidth = 2.5;
                } else if (isLower) {
                  fill = 'var(--accent-jade-soft)';
                  stroke = 'var(--accent-jade)';
                  strokeWidth = 2.5;
                } else if (isSelected) {
                  fill = 'var(--accent-gold-soft)';
                  stroke = 'var(--accent-gold)';
                  strokeWidth = 2.4;
                }

                // 扇区内元素径向坐标
                const glyphCenter = polarToCartesian(
                  cx,
                  cy,
                  system === 'dual' ? 232 : 226,
                  angle,
                );
                const titlePos = polarToCartesian(
                  cx,
                  cy,
                  system === 'dual' ? 193 : 178,
                  angle,
                );
                const subPos = polarToCartesian(
                  cx,
                  cy,
                  system === 'dual' ? 168 : 142,
                  angle,
                );
                const badgePos = polarToCartesian(cx, cy, 248, angle + 14);

                const numLabel =
                  outerSystem === 'xiantian'
                    ? `先天${item.xiantian.number}`
                    : `洛书${item.houtian.luoshuNumber}`;

                return (
                  <g
                    key={item.key}
                    onClick={() => handleTrigramClick(item.key)}
                    className="cursor-pointer transition-opacity hover:opacity-95"
                  >
                    <path
                      d={pathD}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                    />

                    {/* 三爻精确 SVG 卦画（顺着罗盘圆周切线旋转，初爻向内、上爻向外） */}
                    <g
                      transform={`translate(${glyphCenter.x}, ${glyphCenter.y}) rotate(${angle})`}
                    >
                      {[2, 1, 0].map((lineIdx, visualIdx) => {
                        const val = item.lines[lineIdx];
                        const y = (visualIdx - 1) * 9;
                        const w = 44;
                        const h = 4.6;
                        const gap = 8;
                        return val === 1 ? (
                          <rect
                            key={lineIdx}
                            x={-w / 2}
                            y={y - h / 2}
                            width={w}
                            height={h}
                            rx={1.5}
                            fill={wxColor}
                          />
                        ) : (
                          <g key={lineIdx}>
                            <rect
                              x={-w / 2}
                              y={y - h / 2}
                              width={(w - gap) / 2}
                              height={h}
                              rx={1.5}
                              fill={wxColor}
                            />
                            <rect
                              x={gap / 2}
                              y={y - h / 2}
                              width={(w - gap) / 2}
                              height={h}
                              rx={1.5}
                              fill={wxColor}
                            />
                          </g>
                        );
                      })}
                    </g>

                    {/* 卦名与自然象 */}
                    <text
                      x={titlePos.x}
                      y={titlePos.y - 4}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={system === 'dual' ? '20' : '22'}
                      fontWeight="700"
                      className="font-serif-cn"
                      fill="var(--ink-primary)"
                    >
                      {item.name}
                    </text>
                    <text
                      x={titlePos.x}
                      y={titlePos.y + 15}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11.5"
                      fontWeight="600"
                      fill={wxColor}
                    >
                      {item.nature} · {item.wuxingLabel}
                    </text>

                    {/* 家庭成员/数序 */}
                    <text
                      x={subPos.x}
                      y={subPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10.5"
                      fill="var(--ink-secondary)"
                    >
                      {outerSystem === 'houtian'
                        ? `${item.houtian.familyRole} · ${numLabel}`
                        : numLabel}
                    </text>

                    {/* 上卦/下卦选择标记 */}
                    {(isUpper || isLower) && (
                      <g transform={`translate(${badgePos.x}, ${badgePos.y})`}>
                        <circle
                          r={12}
                          fill={
                            isUpper
                              ? 'var(--accent-cinnabar)'
                              : 'var(--accent-jade)'
                          }
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="10"
                          fontWeight="700"
                          fill="#fff"
                        >
                          {isUpper && isLower ? '重' : isUpper ? '上' : '下'}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* 双环对照模式：内环渲染先天八卦 */}
              {system === 'dual' &&
                baguaList.map((item) => {
                  const angle = item.xiantian.angleDeg;
                  const pathD = describeAnnularSector(
                    cx,
                    cy,
                    86,
                    144,
                    angle - 22.5,
                    angle + 22.5,
                  );
                  const labelPos = polarToCartesian(cx, cy, 115, angle);
                  const isSel = selectedKey === item.key;
                  return (
                    <g
                      key={`inner-${item.key}`}
                      onClick={() => handleTrigramClick(item.key)}
                      className="cursor-pointer"
                    >
                      <path
                        d={pathD}
                        fill={
                          isSel
                            ? 'var(--accent-gold-soft)'
                            : 'var(--bg-elevated)'
                        }
                        stroke="var(--border-strong)"
                        strokeWidth={isSel ? 2 : 1}
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y - 6}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="13"
                        fontWeight="700"
                        className="font-serif-cn"
                        fill="var(--accent-gold)"
                      >
                        {item.symbol} {item.name}
                      </text>
                      <text
                        x={labelPos.x}
                        y={labelPos.y + 10}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="9.5"
                        fill="var(--ink-muted)"
                      >
                        先天{item.xiantian.number}
                      </text>
                    </g>
                  );
                })}

              {/* 中心太极图 */}
              <g transform={`translate(${cx}, ${cy})`}>
                <circle
                  r={system === 'dual' ? 76 : 96}
                  fill="var(--bg-surface)"
                  stroke="var(--accent-gold)"
                  strokeWidth="2"
                />
                {/* 经典阴阳鱼 */}
                {(() => {
                  const r = system === 'dual' ? 56 : 70;
                  return (
                    <g opacity="0.9">
                      <circle r={r} fill="var(--ink-primary)" />
                      <path
                        d={`M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${r / 2} ${r / 2} 0 0 1 0 0 A ${r / 2} ${r / 2} 0 0 0 0 ${-r} Z`}
                        fill="var(--bg-surface)"
                      />
                      <circle cy={-r / 2} r={r / 6.5} fill="var(--bg-surface)" />
                      <circle cy={r / 2} r={r / 6.5} fill="var(--ink-primary)" />
                      <circle
                        r={r}
                        fill="none"
                        stroke="var(--border-strong)"
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })()}
              </g>
            </svg>
          </div>

          {/* 底部图例 */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs">
            <span style={{ color: 'var(--ink-secondary)' }}>
              {system === 'dual'
                ? '外环：后天八卦（文王方位与阳宅长幼） · 内环：先天八卦（伏羲天地定位）'
                : system === 'xiantian'
                  ? '先天八卦：乾南坤北、离东坎西，数为乾1兑2离3震4巽5坎6艮7坤8（先天为体）'
                  : '后天八卦：离南坎北、震东兑西，配洛书九宫数与家庭长幼定位（后天为用）'}
            </span>
          </div>
        </div>

        {/* 右侧：依据模式展示「单卦详析」或「两两重卦合成台」 */}
        <div className="space-y-5">
          {/* 两两组合快捷控制面板（两种模式下都可见，一键即可组合！） */}
          <div className="wisdom-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-cinnabar)' }} />
                <h2 className="font-serif-cn text-lg font-bold">
                  八卦两两组合 · 重卦合成器
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSwap}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  上下互换
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUpperKey(null);
                    setLowerKey(null);
                    setNextPickSlot('upper');
                    setMode('combine');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  重置
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* 上卦槽位 */}
              <div
                onClick={() => {
                  setMode('combine');
                  setNextPickSlot('upper');
                }}
                className="cursor-pointer rounded-xl p-3.5 transition"
                style={{
                  background:
                    mode === 'combine' && nextPickSlot === 'upper'
                      ? 'var(--accent-cinnabar-soft)'
                      : 'var(--bg-elevated)',
                  border:
                    mode === 'combine' && nextPickSlot === 'upper'
                      ? '1.5px solid var(--accent-cinnabar)'
                      : '1px solid var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--accent-cinnabar)', fontWeight: 600 }}>
                    上卦（外卦 / 阳宅代表人）
                  </span>
                  <select
                    value={upperKey ?? ''}
                    onChange={(e) => {
                      setUpperKey((e.target.value || null) as TrigramKey | null);
                      setMode('combine');
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-md px-2 py-0.5 text-xs"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <option value="">请选择</option>
                    {baguaList.map((b) => (
                      <option key={b.key} value={b.key}>
                        {b.symbol} {b.name}({b.nature} · {b.houtian.familyRole})
                      </option>
                    ))}
                  </select>
                </div>
                {upperKey && baguaMap.get(upperKey) && (
                  <div className="mt-2.5 flex items-center gap-3">
                    <HexagramGlyph lines={baguaMap.get(upperKey)!.lines} size="sm" />
                    <div>
                      <div className="font-serif-cn text-lg font-bold">
                        {baguaMap.get(upperKey)!.name}为{baguaMap.get(upperKey)!.nature}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        五行属{baguaMap.get(upperKey)!.wuxingLabel} ·{' '}
                        {baguaMap.get(upperKey)!.houtian.familyRole}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 下卦槽位 */}
              <div
                onClick={() => {
                  setMode('combine');
                  setNextPickSlot('lower');
                }}
                className="cursor-pointer rounded-xl p-3.5 transition"
                style={{
                  background:
                    mode === 'combine' && nextPickSlot === 'lower'
                      ? 'var(--accent-jade-soft)'
                      : 'var(--bg-elevated)',
                  border:
                    mode === 'combine' && nextPickSlot === 'lower'
                      ? '1.5px solid var(--accent-jade)'
                      : '1px solid var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--accent-jade)', fontWeight: 600 }}>
                    下卦（内卦 / 阳宅代表位）
                  </span>
                  <select
                    value={lowerKey ?? ''}
                    onChange={(e) => {
                      setLowerKey((e.target.value || null) as TrigramKey | null);
                      setMode('combine');
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-md px-2 py-0.5 text-xs"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <option value="">请选择</option>
                    {baguaList.map((b) => (
                      <option key={b.key} value={b.key}>
                        {b.symbol} {b.name}({b.nature} · {b.houtian.direction})
                      </option>
                    ))}
                  </select>
                </div>
                {lowerKey && baguaMap.get(lowerKey) && (
                  <div className="mt-2.5 flex items-center gap-3">
                    <HexagramGlyph lines={baguaMap.get(lowerKey)!.lines} size="sm" />
                    <div>
                      <div className="font-serif-cn text-lg font-bold">
                        {baguaMap.get(lowerKey)!.name}为{baguaMap.get(lowerKey)!.nature}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        五行属{baguaMap.get(lowerKey)!.wuxingLabel} · 后天
                        {baguaMap.get(lowerKey)!.houtian.direction}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {combinedHex && (
              <div
                className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3"
                style={{
                  background: 'var(--accent-gold-soft)',
                  border: '1px solid var(--accent-gold)',
                }}
              >
                <div className="flex items-center gap-3">
                  <span className="font-serif-cn text-2xl">{combinedHex.unicode}</span>
                  <div>
                    <div className="font-serif-cn text-base font-bold">
                      合成结果：第 {combinedHex.number} 卦 · {combinedHex.name}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {combinedHex.palaceLabel} · {combinedHex.shiYingGroup}
                      {mutualHex ? ` · 互卦：${mutualHex.name}` : ''}
                    </div>
                  </div>
                </div>
                {onJumpToLiuyao && (
                  <button
                    type="button"
                    onClick={() => onJumpToLiuyao(combinedHex.number)}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ background: 'var(--accent-cinnabar)' }}
                  >
                    在六爻说明书中打开 →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 当前点击的单卦详情卡（含《天机道》倪师原话全文） */}
          {selectedBagua && (
            <div className="wisdom-card space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <HexagramGlyph lines={selectedBagua.lines} size="sm" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif-cn text-2xl font-bold">
                        {selectedBagua.symbol} {selectedBagua.name}卦（
                        {selectedBagua.nature}）
                      </h2>
                      <span className="seal-tag">{selectedBagua.mnemonic}</span>
                    </div>
                    <div
                      className="mt-1 flex flex-wrap gap-2 text-xs"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      <span>五行：{selectedBagua.wuxingLabel}</span>
                      <span>·</span>
                      <span>阴阳：{selectedBagua.yinyang}卦</span>
                      <span>·</span>
                      <span>家庭定位：{selectedBagua.houtian.familyRole}</span>
                    </div>
                  </div>
                </div>
                <SourceBadge source={selectedBagua.source} />
              </div>

              {/* 先天 vs 后天对照小卡 */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  className="rounded-xl p-3.5"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <div
                    className="text-xs font-bold"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    先天八卦（体 · 天地定位）
                  </div>
                  <div className="mt-1.5 text-sm font-semibold">
                    方位：{selectedBagua.xiantian.direction} · 先天数：
                    {selectedBagua.xiantian.number}
                  </div>
                  <p
                    className="mt-1 text-xs leading-relaxed"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {selectedBagua.xiantian.note}
                  </p>
                </div>

                <div
                  className="rounded-xl p-3.5"
                  style={{
                    background: 'var(--accent-jade-soft)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <div
                    className="text-xs font-bold"
                    style={{ color: 'var(--accent-jade)' }}
                  >
                    后天八卦（用 · 洛书九宫与阳宅）
                  </div>
                  <div className="mt-1.5 text-sm font-semibold">
                    方位：{selectedBagua.houtian.direction} · 洛书数：
                    {selectedBagua.houtian.luoshuNumber} ·{' '}
                    {selectedBagua.houtian.familyRole}
                  </div>
                  <p
                    className="mt-1 text-xs leading-relaxed"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {selectedBagua.houtian.familyDetail}
                  </p>
                </div>
              </div>

              {/* 纳甲干支（来自《天机道》p.61） */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <span className="font-semibold">《天机道》爻纳干支（初→上）：</span>
                <span className="font-mono-cn">
                  下卦：{selectedBagua.najia.lower.join(' · ')}
                </span>
                <span className="font-mono-cn">
                  上卦：{selectedBagua.najia.upper.join(' · ')}
                </span>
              </div>

              {/* 倪师原话：《八卦之性悟》 */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: 'var(--bg-elevated)',
                  borderLeft: '3px solid var(--accent-cinnabar)',
                }}
              >
                <div
                  className="mb-1.5 text-xs font-bold"
                  style={{ color: 'var(--accent-cinnabar)' }}
                >
                  倪海厦《天机道 · 八卦之性悟》原文
                </div>
                <p
                  className="font-serif-cn whitespace-pre-line text-sm leading-7"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {selectedBagua.xingwuText}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 合成后的完整六十四卦说明书卡片 */}
      {combinedHex && (
        <HexagramManualCard
          key={combinedHex.number}
          hexagram={combinedHex}
          baguaList={baguaList}
          mutualHexagram={mutualHex}
          onJumpToHexagram={(num) => {
            const target = hexagrams.find((h) => h.number === num);
            if (target) {
              setUpperKey(target.upperTrigram);
              setLowerKey(target.lowerTrigram);
              setMode('combine');
            }
          }}
        />
      )}

      {/* 8×8 重卦速查方阵 */}
      <div className="wisdom-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif-cn text-lg font-bold">
              八八六十四卦组合总表（行 = 上卦 / 列 = 下卦）
            </h3>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              点击方阵内任意一格即可立即切换上方重卦合成结果与说明书
            </p>
          </div>
          <SourceBadge label="《人间道》·《地脉道》·《天机道》64 卦全索引" />
        </div>

        <div className="mb-2 text-[11px] sm:hidden" style={{ color: 'var(--ink-muted)' }}>
          ← 左右滑动查看完整 8×8 重卦矩阵 →
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-center text-xs">
            <thead>
              <tr>
                <th
                  className="sticky left-0 z-10 p-2 text-left"
                  style={{ color: 'var(--ink-muted)', background: 'var(--bg-surface)' }}
                >
                  上 \ 下
                </th>
                {baguaList.map((col) => (
                  <th key={col.key} className="p-2 font-serif-cn font-bold">
                    {col.symbol} {col.name}({col.nature})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baguaList.map((row) => (
                <tr key={row.key}>
                  <th
                    className="sticky left-0 z-10 p-2 text-left font-serif-cn font-bold whitespace-nowrap"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    {row.symbol} {row.name}({row.nature})
                  </th>
                  {baguaList.map((col) => {
                    const hex = hexByPair.get(`${row.key}:${col.key}`);
                    if (!hex) return <td key={col.key} />;
                    const active = combinedHex?.number === hex.number;
                    return (
                      <td key={col.key} className="p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUpperKey(row.key);
                            setLowerKey(col.key);
                            setMode('combine');
                          }}
                          className="w-full cursor-pointer rounded-lg px-1.5 py-2 transition"
                          style={{
                            background: active
                              ? 'var(--accent-cinnabar)'
                              : 'var(--bg-elevated)',
                            color: active ? '#fff' : 'var(--ink-primary)',
                            border: active
                              ? '1px solid var(--accent-cinnabar)'
                              : '1px solid var(--border-hairline)',
                          }}
                        >
                          <div className="text-base leading-none">{hex.unicode}</div>
                          <div className="mt-1 truncate font-medium">
                            {hex.shortName}
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
