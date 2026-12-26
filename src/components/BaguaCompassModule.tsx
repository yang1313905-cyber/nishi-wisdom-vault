import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, Compass, Layers, RotateCcw } from 'lucide-react';
import type { BaguaItem, Hexagram64, TrigramKey } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { HexagramManualCard } from './HexagramManualCard';
import { SourceBadge } from './SourceBadge';
import './Cosmology.css';

interface BaguaCompassModuleProps {
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  onJumpToLiuyao?: (hexNumber: number) => void;
  jumpRequest?: { key: TrigramKey; nonce: number } | null;
}

type CompassSystem = 'houtian' | 'xiantian' | 'dual';
type InteractionMode = 'inspect' | 'combine';

type Slot = 'upper' | 'lower';

function reveal(target: HTMLDivElement | null) {
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}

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
  jumpRequest,
}: BaguaCompassModuleProps) {
  const [system, setSystem] = useState<CompassSystem>('houtian');
  const [mode, setMode] = useState<InteractionMode>('inspect');
  const [selectedKey, setSelectedKey] = useState<TrigramKey>('qian');
  const [upperKey, setUpperKey] = useState<TrigramKey | null>('qian');
  const [lowerKey, setLowerKey] = useState<TrigramKey | null>('kun');
  const [nextPickSlot, setNextPickSlot] = useState<Slot>('upper');
  const manualRef = useRef<HTMLDivElement>(null);
  const diagramRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!jumpRequest) return;
    setMode('inspect');
    setSystem('houtian');
    setSelectedKey(jumpRequest.key);
  }, [jumpRequest?.key, jumpRequest?.nonce]);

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

  const assignSlot = (slot: Slot, key: TrigramKey | null) => {
    if (slot === 'upper') setUpperKey(key);
    else setLowerKey(key);
    if (key) setSelectedKey(key);
    setNextPickSlot(!key ? slot : slot === 'upper' ? 'lower' : 'upper');
  };

  const handleTrigramClick = (key: TrigramKey) => {
    if (mode === 'combine') assignSlot(nextPickSlot, key);
    else setSelectedKey(key);
  };

  const openHexagram = (hex: Hexagram64) => {
    setUpperKey(hex.upperTrigram);
    setLowerKey(hex.lowerTrigram);
    setSelectedKey(hex.upperTrigram);
    setNextPickSlot('upper');
    setMode('combine');
    requestAnimationFrame(() => reveal(manualRef.current));
  };

  const dual = system === 'dual';
  const combining = mode === 'combine';
  const outerSystem = system === 'xiantian' ? 'xiantian' : 'houtian';
  const selectedAngle = selectedBagua?.[outerSystem].angleDeg ?? 0;
  const renderRing = (ring: 'xiantian' | 'houtian', inner: boolean) => {
    const ordered = [...baguaList].sort((a, b) => a[ring].angleDeg - b[ring].angleDeg);
    return ordered.map(item => {
      const { angleDeg: angle, direction } = item[ring];
      const isUpper = combining && upperKey === item.key;
      const isLower = combining && lowerKey === item.key;
      const selected = combining ? isUpper || isLower : selectedKey === item.key;
      const rank = ring === 'xiantian' ? item.xiantian.number : item.houtian.luoshuNumber;
      const glyphRadius = inner ? 127 : 232;
      const nameRadius = inner ? 91 : dual ? 185 : 167;
      const name = polarToCartesian(0, 0, nameRadius, angle);
      const number = polarToCartesian(0, 0, 279, angle);
      const tangent = angle > 90 && angle < 270 ? angle - 180 : angle;
      const badge = polarToCartesian(0, 0, 227, angle + 15);
      const sector = describeAnnularSector(
        0, 0, inner ? 64 : dual ? 152 : 111, inner ? 148 : 260, angle - 22.5, angle + 22.5,
      );
      const designation = isUpper && isLower ? '重' : isUpper ? '上' : isLower ? '下' : '';
      return (
        <g key={`${ring}-${item.key}`} role="button" tabIndex={0}
          className="gua-sector" aria-pressed={selected}
          data-slot={designation} data-inner={inner}
          aria-label={`${ring === 'xiantian' ? '先天' : '后天'}${item.name}卦，${direction}，${rank}${designation ? '，' + designation + '卦' : ''}`}
          onClick={() => handleTrigramClick(item.key)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              if (!event.repeat) handleTrigramClick(item.key);
            }
          }}
        >
          <path d={sector} className="gua-wedge" />
          {!inner && (
            <>
              <path d={describeAnnularSector(0, 0, 261, 305, angle - 22.5, angle + 22.5)} fill="transparent" />
              <text x={number.x} y={number.y} transform={`rotate(${tangent} ${number.x} ${number.y})`} fontSize="21" fill="#f4e4b9">{direction} {rank}</text>
            </>
          )}
          {/* 卦画相对圆心依次为初、二、上爻，卦名保持正立。 */}
          <g transform={`rotate(${angle}) translate(0,${-glyphRadius}) scale(${inner ? 0.63 : 1})`}
            fill={selected ? '#f6dfac' : `var(--phase-${item.wuxing})`}>
            {item.lines.map((line, i) => (
              <g key={i} transform={`translate(0,${(1 - i) * 11 - 3.4})`}>
                <rect x="-29" width={line ? 58 : 24} height="6.8" rx="1" />
                {!line && <rect x="5" width="24" height="6.8" rx="1" />}
              </g>
            ))}
          </g>
          <text x={name.x} y={name.y - (dual ? 0 : 12)} fontSize={inner ? 22 : dual ? 26 : 28} fontWeight="700" fill="currentColor">
            {item.name}{inner ? item.xiantian.number : item.nature}
          </text>
          {!dual && (
            <text x={name.x} y={name.y + 16} fontSize="18" fill={selected ? '#f5e8c6' : 'var(--ink-secondary)'}>
              {ring === 'houtian' ? item.houtian.familyRole : item.yinyang + '卦'} · {item.wuxingLabel}
            </text>
          )}
          {designation && !inner && (
            <g transform={`translate(${badge.x},${badge.y})`}>
              <circle r="16" fill="#f8ebc9" />
              <text fontSize="19" fontWeight="700" fill="#153f3e">{designation}</text>
            </g>
          )}
        </g>
      );
    });
  };

  return (
    <div className="cosmology space-y-5">
      <header className="atlas-heading">
        <div>
          <h1 className="font-serif-cn">八卦大罗盘</h1>
          <SourceBadge label="《天机道》第 13–14、49、61 页 · 《地脉道》" />
        </div>
        <div className="atlas-switch" role="group" aria-label="研习模式">
          <button type="button" aria-pressed={!combining} onClick={() => setMode('inspect')}>
            <Compass size={16} /> 单卦研习
          </button>
          <button type="button" aria-pressed={combining} onClick={() => setMode('combine')}>
            <Layers size={16} /> 两两组合
          </button>
        </div>
      </header>

      <div className="atlas-spread wisdom-card">
        <div ref={diagramRef} tabIndex={-1} className="atlas-plate">
          <div className="atlas-switch" role="group" aria-label="八卦方位体系">
            {([
              ['houtian', '后天八卦'], ['xiantian', '先天八卦'], ['dual', '双环对照'],
            ] as const).map(([key, title]) => (
              <button key={key} type="button" aria-pressed={system === key} onClick={() => setSystem(key)}>
                {title}
              </button>
            ))}
          </div>
          <svg viewBox="-312 -312 624 624" className="atlas-dial font-serif-cn"
            role="group" aria-label="八卦罗盘，上南下北、左东右西。选择卦象查阅或组合。"
            textAnchor="middle" dominantBaseline="central">
            <circle r="306" fill="#103937" stroke="#bd9956" strokeWidth="3" />
            <circle r="300" fill="none" stroke="#d2b677" />
            <circle r="261" fill="var(--bg-elevated)" stroke="#d2b677" strokeWidth="2" />
            {Array.from({ length: 144 }, (_, i) => (
              <path key={i} transform={`rotate(${i * 2.5})`}
                d={i % 18 === 9 ? 'M0 -300V-261' : i % 3 === 0 ? 'M0 -300V-292' : 'M0 -300V-296'}
                stroke="#e4cc97" strokeWidth={i % 3 === 0 ? 1.6 : 1} />
            ))}
            {renderRing(outerSystem, false)}
            {dual && renderRing('xiantian', true)}
            <g transform={dual ? 'scale(.57)' : undefined} aria-hidden="true">
              <circle r="109" fill="#133e3d" stroke="#be9b5e" strokeWidth="2" />
              <circle r="93" fill="none" stroke="#dfc185" />
              <g className="atlas-needle" style={{ transform: `rotate(${selectedAngle}deg)` }}>
                <path d="M-9 -94L0 -108L9 -94Z" fill="#eec883" />
                <circle r="80" fill="#103331" stroke="#ddbf82" strokeWidth="2" />
                <path d="M0 -80A80 80 0 0 1 0 80A40 40 0 0 1 0 0A40 40 0 0 0 0 -80" fill="#fff6df" />
                <circle cy="-40" r="12" fill="#fff6df" />
                <circle cy="40" r="12" fill="#123a38" />
              </g>
            </g>
          </svg>
          <div className="atlas-caption" aria-live="polite">
            <strong>{combining
              ? `点选${nextPickSlot === 'upper' ? '上卦' : '下卦'}${combinedHex ? ' · ' + combinedHex.name : ''}`
              : `点选卦象研习 · 上南下北，左东右西`}</strong>
            <span>{dual ? '外环为后天洛书数，内环为先天数'
              : system === 'xiantian' ? '先天为体，外圈标示方位与先天数'
                : '后天为用，外圈标示方位与洛书数'}</span>
          </div>
        </div>

        <div className="atlas-notes">
          {combining && (
            <section className="gua-composer">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif-cn text-xl font-bold">重卦合成</h2>
                <div className="flex gap-2">
                  <button type="button" className="atlas-action" onClick={() => {
                    setUpperKey(lowerKey);
                    setLowerKey(upperKey);
                    if (!upperKey || !lowerKey) setNextPickSlot(!lowerKey ? 'upper' : 'lower');
                  }}>
                    <ArrowLeftRight size={15} /> 上下互换
                  </button>
                  <button type="button" className="atlas-action" onClick={() => {
                    setUpperKey(null);
                    setLowerKey(null);
                    setNextPickSlot('upper');
                  }}>
                    <RotateCcw size={15} /> 重置
                  </button>
                </div>
              </div>
              <div className="gua-slots">
                {(['upper', 'lower'] as const).map(slot => {
                  const upper = slot === 'upper';
                  const key = upper ? upperKey : lowerKey;
                  const item = key ? baguaMap.get(key) : null;
                  const title = upper ? '上卦' : '下卦';
                  return (
                    <div className="gua-slot" key={slot} data-current={nextPickSlot === slot}>
                      <button type="button" aria-pressed={nextPickSlot === slot} onClick={() => {
                        setNextPickSlot(slot);
                        if (key) setSelectedKey(key);
                      }}>
                        <span>{title} · {upper ? '外卦' : '内卦'}</span>
                        <small>{upper ? '阳宅代表人' : '阳宅代表位'}</small>
                        {item ? (
                          <>
                            <HexagramGlyph lines={item.lines} size="sm" />
                            <b className="font-serif-cn">{item.name}为{item.nature}</b>
                            <small>属{item.wuxingLabel} · {upper ? item.houtian.familyRole : item.houtian.direction}</small>
                          </>
                        ) : <b>待选</b>}
                      </button>
                      <select aria-label={`选择${title}`} value={key ?? ''}
                        onChange={e => assignSlot(slot, (e.target.value || null) as TrigramKey | null)}>
                        <option value="">请选择</option>
                        {baguaList.map(b => (
                          <option key={b.key} value={b.key}>
                            {b.symbol} {b.name}（{b.nature} · {upper ? b.houtian.familyRole : b.houtian.direction}）
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
              <div aria-live="polite" className="gua-result">
                {combinedHex ? (
                  <>
                    <div className="flex items-center gap-4">
                      <HexagramGlyph lines={combinedHex.lines} size="sm" />
                      <div>
                        <h3 className="font-serif-cn text-xl font-bold">第 {combinedHex.number} 卦 · {combinedHex.name}</h3>
                        <p className="mt-1 text-sm">{combinedHex.palaceLabel} · {combinedHex.shiYingGroup}
                          {mutualHex && ` · 互卦为${mutualHex.name}`}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="atlas-action atlas-primary" onClick={() => reveal(manualRef.current)}>
                        阅读本卦详解 <ChevronDown size={15} />
                      </button>
                      {onJumpToLiuyao && (
                        <button type="button" className="atlas-action" onClick={() => onJumpToLiuyao(combinedHex.number)}>
                          在六爻说明书中打开
                        </button>
                      )}
                    </div>
                  </>
                ) : <p>请在罗盘或下拉菜单中选齐上下卦。</p>}
              </div>
            </section>
          )}

          {selectedBagua && (
            <section className="gua-study">
              <div className="atlas-identity" aria-live="polite">
                <HexagramGlyph lines={selectedBagua.lines} size="md" />
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-serif-cn">{selectedBagua.name}为{selectedBagua.nature}</h2>
                    <span className="seal-tag">{selectedBagua.mnemonic}</span>
                  </div>
                  <p>{selectedBagua.yinyang}卦 · 五行属{selectedBagua.wuxingLabel} · {selectedBagua.houtian.familyRole}</p>
                </div>
              </div>
              <div className="gua-pair">
                <div>
                  <h3>先天（体）</h3>
                  <b className="font-serif-cn">{selectedBagua.xiantian.direction} · 先天数 {selectedBagua.xiantian.number}</b>
                  <p>{selectedBagua.xiantian.note}</p>
                </div>
                <div>
                  <h3>后天（用）</h3>
                  <b className="font-serif-cn">{selectedBagua.houtian.direction} · 洛书数 {selectedBagua.houtian.luoshuNumber}</b>
                  <p>{selectedBagua.houtian.familyDetail}</p>
                </div>
              </div>
              <div className="gua-najia">
                <b>爻纳干支（初至上）</b>
                <span>下卦　{selectedBagua.najia.lower.join(' · ')}</span>
                <span>上卦　{selectedBagua.najia.upper.join(' · ')}</span>
              </div>
              <div className="atlas-quote">
                <h3>倪海厦《天机道 · 八卦之性悟》</h3>
                <blockquote className="font-serif-cn">{selectedBagua.xingwuText}</blockquote>
                <SourceBadge source={selectedBagua.source} />
              </div>
              {!combining && (
                <div className="flex flex-wrap gap-2">
                  {(['upper', 'lower'] as const).map(slot => (
                    <button key={slot} type="button" className="atlas-action" onClick={() => {
                      assignSlot(slot, selectedBagua.key);
                      setMode('combine');
                      requestAnimationFrame(() => reveal(diagramRef.current));
                    }}>
                      以{selectedBagua.name}为{slot === 'upper' ? '上卦' : '下卦'}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {combining && combinedHex && (
        <div ref={manualRef} tabIndex={-1} className="gua-manual">
          <HexagramManualCard
            key={combinedHex.number}
            hexagram={combinedHex}
            baguaList={baguaList}
            mutualHexagram={mutualHex}
            onJumpToHexagram={num => {
              const target = hexagrams.find(h => h.number === num);
              if (target) openHexagram(target);
            }}
          />
        </div>
      )}

      {/* 8×8 重卦速查方阵 */}
      <div className="wisdom-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif-cn text-lg font-bold">
              六十四卦速查
            </h3>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              按行选上卦，按列选下卦。点选交叉处阅读本卦详解。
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
                    const active = combining && combinedHex?.number === hex.number;
                    return (
                      <td key={col.key} className="p-1">
                        <button
                          type="button"
                          onClick={() => openHexagram(hex)}
                          aria-pressed={active}
                          aria-label={`上${row.name}下${col.name}，第${hex.number}卦${hex.name}`}
                          className="w-full cursor-pointer rounded-lg px-1.5 py-2 transition"
                          style={{
                            background: active
                              ? '#153f3e'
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
