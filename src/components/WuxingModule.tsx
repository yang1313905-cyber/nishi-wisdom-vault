import { useMemo, useState } from 'react';
import { Clock, Flame, Search, Sparkles, Star } from 'lucide-react';
import type { BaguaItem, WuxingDataset, WuxingKey } from '../types/wisdom';
import { SourceBadge } from './SourceBadge';

interface WuxingModuleProps {
  wuxing: WuxingDataset;
  baguaList: BaguaItem[];
}

const ELEMENT_STYLE: Record<
  WuxingKey,
  { color: string; bg: string; angle: number }
> = {
  wood: { color: '#2b7a57', bg: 'rgba(43, 122, 87, 0.14)', angle: -90 },
  fire: { color: '#c4422c', bg: 'rgba(196, 66, 44, 0.14)', angle: -18 },
  earth: { color: '#a87c2b', bg: 'rgba(168, 124, 43, 0.15)', angle: 54 },
  metal: { color: '#6b7585', bg: 'rgba(107, 117, 133, 0.16)', angle: 126 },
  water: { color: '#2b5f8a', bg: 'rgba(43, 95, 138, 0.15)', angle: 198 },
};

const GEN_PAIRS: Array<[WuxingKey, WuxingKey]> = [
  ['wood', 'fire'],
  ['fire', 'earth'],
  ['earth', 'metal'],
  ['metal', 'water'],
  ['water', 'wood'],
];

const CTRL_PAIRS: Array<[WuxingKey, WuxingKey]> = [
  ['wood', 'earth'],
  ['earth', 'water'],
  ['water', 'fire'],
  ['fire', 'metal'],
  ['metal', 'wood'],
];

function nodeXY(key: WuxingKey, cx = 210, cy = 210, r = 138) {
  const rad = (ELEMENT_STYLE[key].angle * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function WuxingModule({ wuxing, baguaList }: WuxingModuleProps) {
  const [selected, setSelected] = useState<WuxingKey>('wood');
  const [subView, setSubView] = useState<
    'overview' | 'xiantian' | 'ganzhi' | 'meridian' | 'astronomy'
  >('overview');
  const [jiaziSearch, setJiaziSearch] = useState('');

  const elemMap = useMemo(
    () => new Map(wuxing.elements.map((e) => [e.key, e])),
    [wuxing.elements],
  );
  const baguaMap = useMemo(
    () => new Map(baguaList.map((b) => [b.key, b])),
    [baguaList],
  );

  const active = elemMap.get(selected) ?? wuxing.elements[0];

  const filteredJiazi = useMemo(() => {
    const q = jiaziSearch.trim();
    if (!q) return wuxing.nayinJiazi;
    return wuxing.nayinJiazi.filter(
      (j) => j.ganzhi.includes(q) || j.nayin.includes(q) || j.wuxing.includes(q),
    );
  }, [wuxing.nayinJiazi, jiaziSearch]);

  return (
    <div className="space-y-6">
      {/* 标题与视图导航 */}
      <div className="wisdom-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif-cn text-2xl font-bold">
                五行生克星环 · 先天后天体系对照
              </h1>
              <SourceBadge label="《天机道》·《黄帝内经》·《神农本草经》·《天纪笔记》" />
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              贯通天纪（五宫五星、河图洛书、天干地支、六十花甲子纳音）与人纪（五脏六腑、五味五色、十二经脉时辰流注），并清晰区分<strong>先天（体）</strong>与<strong>后天（用）</strong>五维体系。
            </p>
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                { id: 'overview', label: '五行生克图谱' },
                { id: 'xiantian', label: '先天 vs 后天辨析' },
                { id: 'ganzhi', label: '干支河洛与花甲子' },
                { id: 'meridian', label: '十二经脉时辰流注' },
                { id: 'astronomy', label: '天机五宫五星' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubView(t.id)}
                className="min-h-[36px] shrink-0 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition"
                style={{
                  background:
                    subView === t.id
                      ? 'var(--accent-cinnabar)'
                      : 'var(--bg-elevated)',
                  color: subView === t.id ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 视图 1：交互式五行生克环 + 详情 */}
      {subView === 'overview' && active && (
        <div className="grid gap-6 xl:grid-cols-[440px_1fr]">
          <div className="wisdom-card flex flex-col items-center p-5">
            <div className="mb-2 flex w-full items-center justify-between text-xs">
              <span style={{ color: 'var(--ink-muted)' }}>
                点击任一行查看生克链路与典籍原文
              </span>
              <span className="flex items-center gap-3">
                <span style={{ color: 'var(--accent-jade)' }}>● 外环相生</span>
                <span style={{ color: 'var(--accent-cinnabar)' }}>● 内星相克</span>
              </span>
            </div>

            <svg
              viewBox="0 0 420 420"
              className="h-auto w-full max-w-[400px] select-none"
              role="img"
              aria-label="五行生克交互图"
            >
              <defs>
                <marker
                  id="arrowGen"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-jade)" />
                </marker>
                <marker
                  id="arrowCtrl"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-cinnabar)" />
                </marker>
              </defs>

              <circle
                cx="210"
                cy="210"
                r="138"
                fill="none"
                stroke="var(--border-hairline)"
                strokeDasharray="4 4"
              />

              {/* 相克五角星连线 */}
              {CTRL_PAIRS.map(([from, to]) => {
                const p1 = nodeXY(from);
                const p2 = nodeXY(to);
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const len = Math.hypot(dx, dy);
                const ux = dx / len;
                const uy = dy / len;
                const activeLink = from === selected || to === selected;
                return (
                  <line
                    key={`ctrl-${from}-${to}`}
                    x1={p1.x + ux * 42}
                    y1={p1.y + uy * 42}
                    x2={p2.x - ux * 45}
                    y2={p2.y - uy * 45}
                    stroke="var(--accent-cinnabar)"
                    strokeWidth={activeLink ? 2.4 : 1.1}
                    strokeDasharray={activeLink ? 'none' : '4 3'}
                    opacity={activeLink ? 0.95 : 0.25}
                    markerEnd="url(#arrowCtrl)"
                  />
                );
              })}

              {/* 相生外环连线 */}
              {GEN_PAIRS.map(([from, to]) => {
                const p1 = nodeXY(from);
                const p2 = nodeXY(to);
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const len = Math.hypot(dx, dy);
                const ux = dx / len;
                const uy = dy / len;
                const activeLink = from === selected || to === selected;
                return (
                  <line
                    key={`gen-${from}-${to}`}
                    x1={p1.x + ux * 42}
                    y1={p1.y + uy * 42}
                    x2={p2.x - ux * 45}
                    y2={p2.y - uy * 45}
                    stroke="var(--accent-jade)"
                    strokeWidth={activeLink ? 2.8 : 1.3}
                    opacity={activeLink ? 0.95 : 0.32}
                    markerEnd="url(#arrowGen)"
                  />
                );
              })}

              {/* 五行节点 */}
              {wuxing.elements.map((el) => {
                const pos = nodeXY(el.key);
                const st = ELEMENT_STYLE[el.key];
                const isSel = el.key === selected;
                let relBadge = '';
                if (active.generates === el.key) relBadge = '我生';
                else if (active.generatedBy === el.key) relBadge = '生我';
                else if (active.controls === el.key) relBadge = '我克';
                else if (active.controlledBy === el.key) relBadge = '克我';

                return (
                  <g
                    key={el.key}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelected(el.key)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={isSel ? 42 : 36}
                      fill={isSel ? st.color : 'var(--bg-surface)'}
                      stroke={st.color}
                      strokeWidth={isSel ? 3 : 2}
                    />
                    <text
                      y={-5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="22"
                      fontWeight="700"
                      className="font-serif-cn"
                      fill={isSel ? '#fff' : st.color}
                    >
                      {el.name}
                    </text>
                    <text
                      y={16}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11"
                      fill={isSel ? 'rgba(255,255,255,0.92)' : 'var(--ink-secondary)'}
                    >
                      {el.zangfu.zang} · {el.zangfu.season}
                    </text>
                    {relBadge && (
                      <g transform="translate(0, -47)">
                        <rect
                          x={-20}
                          y={-10}
                          width={40}
                          height={18}
                          rx={9}
                          fill={
                            relBadge.includes('生')
                              ? 'var(--accent-jade)'
                              : 'var(--accent-cinnabar)'
                          }
                        />
                        <text
                          y={-1}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="10"
                          fontWeight="600"
                          fill="#fff"
                        >
                          {relBadge}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* 生克关系速览条 */}
            <div className="mt-3 grid w-full grid-cols-2 gap-2 text-xs">
              <div
                className="rounded-lg p-2.5"
                style={{ background: 'var(--accent-jade-soft)' }}
              >
                <span style={{ color: 'var(--ink-muted)' }}>生我（母）：</span>
                <strong style={{ color: 'var(--accent-jade)' }}>
                  {elemMap.get(active.generatedBy)?.name}生{active.name}
                </strong>
              </div>
              <div
                className="rounded-lg p-2.5"
                style={{ background: 'var(--accent-jade-soft)' }}
              >
                <span style={{ color: 'var(--ink-muted)' }}>我生（子）：</span>
                <strong style={{ color: 'var(--accent-jade)' }}>
                  {active.name}生{elemMap.get(active.generates)?.name}
                </strong>
              </div>
              <div
                className="rounded-lg p-2.5"
                style={{ background: 'var(--accent-cinnabar-soft)' }}
              >
                <span style={{ color: 'var(--ink-muted)' }}>我克：</span>
                <strong style={{ color: 'var(--accent-cinnabar)' }}>
                  {active.name}克{elemMap.get(active.controls)?.name}
                </strong>
              </div>
              <div
                className="rounded-lg p-2.5"
                style={{ background: 'var(--accent-cinnabar-soft)' }}
              >
                <span style={{ color: 'var(--ink-muted)' }}>克我：</span>
                <strong style={{ color: 'var(--accent-cinnabar)' }}>
                  {elemMap.get(active.controlledBy)?.name}克{active.name}
                </strong>
              </div>
            </div>
          </div>

          {/* 右侧：该行在天纪与人纪中的全维映射 */}
          <div className="space-y-4">
            <div className="wisdom-card space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className="font-serif-cn flex h-12 w-12 items-center justify-center rounded-2xl text-2xl font-bold text-white"
                    style={{ background: ELEMENT_STYLE[active.key].color }}
                  >
                    {active.name}
                  </span>
                  <div>
                    <h2 className="font-serif-cn text-2xl font-bold">
                      {active.name}行 · 天人相应总览
                    </h2>
                    <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {active.tianjiGongStar}
                    </div>
                  </div>
                </div>
                <SourceBadge label="《天机道》p.15,48 · 《黄帝内经》" />
              </div>

              {/* 天纪对应 */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoTile label="所属天干" value={active.tiangan.join(' 、 ')} />
                <InfoTile label="所属地支" value={active.dizhi.join(' 、 ')} />
                <InfoTile label="河图地支数" value={active.hetuNumbers} />
                <InfoTile
                  label="归属八卦"
                  value={active.trigrams
                    .map((k) => {
                      const b = baguaMap.get(k);
                      return b ? `${b.symbol}${b.name}` : k;
                    })
                    .join(' 、 ')}
                />
              </div>

              {/* 人纪五脏六腑对应 */}
              <div>
                <h3 className="font-serif-cn mb-2 text-sm font-bold" style={{ color: 'var(--accent-jade)' }}>
                  人纪脏腑五味五色对应（《黄帝内经》阴阳应象大论 / 金匮真言论）
                </h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <InfoTile label="五脏（阴）" value={active.zangfu.zang} />
                  <InfoTile label="六腑（阳）" value={active.zangfu.fu} />
                  <InfoTile label="四季" value={active.zangfu.season} />
                  <InfoTile label="方位" value={active.zangfu.direction} />
                  <InfoTile label="五色" value={active.zangfu.color} />
                  <InfoTile label="五味" value={active.zangfu.flavor} />
                  <InfoTile label="五志" value={active.zangfu.emotion} />
                  <InfoTile label="开窍" value={active.zangfu.orifice} />
                </div>
              </div>

              {active.shennongSummary && (
                <div
                  className="rounded-xl p-3.5 text-sm leading-7"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <div className="mb-1 text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                    《神农本草经》五味药性要点
                  </div>
                  {active.shennongSummary}
                </div>
              )}

              {/* 黄帝内经原句摘录 */}
              {active.neijingQuotes.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="font-serif-cn text-sm font-bold">
                    《黄帝内经》原典佐证摘录
                  </h3>
                  {active.neijingQuotes.map((q, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl p-4"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderLeft: `3px solid ${ELEMENT_STYLE[active.key].color}`,
                      }}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-serif-cn text-xs font-bold">
                          {q.chapter}
                        </span>
                        <SourceBadge source={q.source} />
                      </div>
                      <p
                        className="text-sm leading-7"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {q.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 视图 2：先天 vs 后天深度辨析 */}
      {subView === 'xiantian' && (
        <div className="space-y-4">
          <div className="wisdom-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" style={{ color: 'var(--accent-gold)' }} />
                <h2 className="font-serif-cn text-xl font-bold">
                  先天（体）与 后天（用）全维度辨析
                </h2>
              </div>
              <SourceBadge label="《天机道》·《地脉道》·《天纪笔记》" />
            </div>

            <div className="space-y-3">
              {wuxing.xiantianVsHoutian.map((row, idx) => (
                <div
                  key={idx}
                  className="grid gap-3 rounded-xl p-4 lg:grid-cols-[180px_1fr_1fr]"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <div className="flex flex-col justify-between gap-2">
                    <span className="font-serif-cn text-base font-bold">
                      {row.dimension}
                    </span>
                    <SourceBadge source={row.source} />
                  </div>
                  <div
                    className="rounded-lg p-3.5 text-sm leading-7"
                    style={{
                      background: 'var(--bg-surface)',
                      borderTop: '2.5px solid var(--accent-gold)',
                    }}
                  >
                    <div
                      className="mb-1 text-xs font-bold"
                      style={{ color: 'var(--accent-gold)' }}
                    >
                      先天（体 / 本）
                    </div>
                    <div style={{ color: 'var(--ink-secondary)' }}>
                      {row.xiantian}
                    </div>
                  </div>
                  <div
                    className="rounded-lg p-3.5 text-sm leading-7"
                    style={{
                      background: 'var(--bg-surface)',
                      borderTop: '2.5px solid var(--accent-jade)',
                    }}
                  >
                    <div
                      className="mb-1 text-xs font-bold"
                      style={{ color: 'var(--accent-jade)' }}
                    >
                      后天（用 / 变）
                    </div>
                    <div style={{ color: 'var(--ink-secondary)' }}>
                      {row.houtian}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 八卦先天 vs 后天逐卦对照表 */}
          <div className="wisdom-card overflow-x-auto p-5">
            <h3 className="font-serif-cn mb-3 text-lg font-bold">
              八卦先天数位 vs 后天洛书九宫逐卦对照表
            </h3>
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <thead>
                <tr
                  style={{
                    background: 'var(--bg-elevated)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <th className="px-3 py-2.5 text-left">卦象</th>
                  <th className="px-3 py-2.5 text-left">五行</th>
                  <th className="px-3 py-2.5 text-left">先天数 · 方位</th>
                  <th className="px-3 py-2.5 text-left">后天洛书数 · 方位</th>
                  <th className="px-3 py-2.5 text-left">后天家庭定位</th>
                  <th className="px-3 py-2.5 text-left">《天机道》纳甲干支（下 / 上）</th>
                </tr>
              </thead>
              <tbody>
                {baguaList.map((b) => (
                  <tr
                    key={b.key}
                    style={{ borderBottom: '1px solid var(--border-hairline)' }}
                  >
                    <td className="font-serif-cn px-3 py-2.5 font-bold">
                      {b.symbol} {b.name}（{b.nature}）
                    </td>
                    <td className="px-3 py-2.5">{b.wuxingLabel}</td>
                    <td className="px-3 py-2.5">
                      {b.xiantian.number} · {b.xiantian.direction}
                    </td>
                    <td className="px-3 py-2.5">
                      {b.houtian.luoshuNumber} · {b.houtian.direction}
                    </td>
                    <td className="px-3 py-2.5">{b.houtian.familyRole}</td>
                    <td className="font-mono-cn px-3 py-2.5 text-xs">
                      {b.najia.lower.join(',')} / {b.najia.upper.join(',')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 视图 3：十干十二支河洛配数 + 六十花甲子纳音 */}
      {subView === 'ganzhi' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* 十天干表 */}
            <div className="wisdom-card overflow-x-auto p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-serif-cn text-base font-bold">
                  十天干阴阳五行与洛书配数
                </h3>
                <SourceBadge label="《天机道》p.15, 48" />
              </div>
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)' }}>
                    <th className="p-2">天干</th>
                    <th className="p-2">阴阳</th>
                    <th className="p-2">五行</th>
                    <th className="p-2">后天洛书配数</th>
                    <th className="p-2">纳卦</th>
                  </tr>
                </thead>
                <tbody>
                  {wuxing.tianganTable.map((row) => (
                    <tr
                      key={row.stem}
                      style={{ borderBottom: '1px solid var(--border-hairline)' }}
                    >
                      <td className="font-serif-cn p-2 text-sm font-bold">{row.stem}</td>
                      <td className="p-2">{row.yinyang}</td>
                      <td className="p-2 font-medium">{row.wuxing}</td>
                      <td className="font-mono-cn p-2 font-bold">{row.luoshuNumber}</td>
                      <td className="p-2">{row.trigram}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 十二地支表 */}
            <div className="wisdom-card overflow-x-auto p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-serif-cn text-base font-bold">
                  十二地支阴阳五行生肖与河图取数
                </h3>
                <SourceBadge label="《天机道》p.15, 48" />
              </div>
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)' }}>
                    <th className="p-2">地支</th>
                    <th className="p-2">阴阳</th>
                    <th className="p-2">五行</th>
                    <th className="p-2">生肖</th>
                    <th className="p-2">河图配数</th>
                  </tr>
                </thead>
                <tbody>
                  {wuxing.dizhiTable.map((row) => (
                    <tr
                      key={row.branch}
                      style={{ borderBottom: '1px solid var(--border-hairline)' }}
                    >
                      <td className="font-serif-cn p-2 text-sm font-bold">{row.branch}</td>
                      <td className="p-2">{row.yinyang}</td>
                      <td className="p-2 font-medium">{row.wuxing}</td>
                      <td className="p-2">{row.zodiac}</td>
                      <td className="font-mono-cn p-2 font-bold">
                        {row.hetuNumbers.join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 六十花甲子纳音速查 */}
          <div className="wisdom-card p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-serif-cn text-lg font-bold">
                  六十花甲子纳音五行速查表
                </h3>
                <SourceBadge label="《天机道》第 17 页原表" className="mt-1" />
              </div>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--ink-muted)' }}
                />
                <input
                  type="text"
                  value={jiaziSearch}
                  onChange={(e) => setJiaziSearch(e.target.value)}
                  placeholder="搜干支或纳音（如 甲子、海中金）"
                  className="w-full rounded-xl py-2 pr-3 pl-9 text-xs outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
              {filteredJiazi.map((item) => (
                <div
                  key={item.ganzhi}
                  className="rounded-xl p-2.5 text-center"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <div className="font-serif-cn text-sm font-bold">{item.ganzhi}</div>
                  <div className="mt-0.5 text-xs" style={{ color: 'var(--accent-gold)' }}>
                    {item.nayin}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 视图 4：十二经脉时辰流注 */}
      {subView === 'meridian' && (
        <div className="wisdom-card space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5" style={{ color: 'var(--accent-jade)' }} />
              <h2 className="font-serif-cn text-xl font-bold">
                十二地支 · 十二经脉气血流注时辰图谱
              </h2>
            </div>
            <SourceBadge source={wuxing.meridianSong.source} />
          </div>

          <div
            className="font-serif-cn rounded-xl p-4 text-center text-base font-bold tracking-wider"
            style={{
              background: 'var(--accent-jade-soft)',
              color: 'var(--accent-jade)',
              border: '1px solid var(--accent-jade)',
            }}
          >
            {wuxing.meridianSong.text}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {wuxing.dizhiTable.map((row) => (
              <div
                key={row.branch}
                className="rounded-xl p-4"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif-cn text-lg font-bold">
                    {row.branch}时
                  </span>
                  <span className="font-mono-cn text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {row.hours}
                  </span>
                </div>
                <div
                  className="mt-2 font-serif-cn text-base font-bold"
                  style={{ color: 'var(--accent-cinnabar)' }}
                >
                  {row.meridian}
                </div>
                <div className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  五行属{row.wuxing} · 肖{row.zodiac}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 视图 5：天机道五宫与五星 */}
      {subView === 'astronomy' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="wisdom-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5" style={{ color: 'var(--accent-gold)' }} />
                <h2 className="font-serif-cn text-lg font-bold">
                  《天机道》壹、论五宫
                </h2>
              </div>
              <SourceBadge label="《天机道》第 5–8 页" />
            </div>
            {wuxing.tianjiFivePalaces.map((p, i) => (
              <div
                key={i}
                className="rounded-xl p-4"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <h3 className="font-serif-cn text-base font-bold">{p.title}</h3>
                <p
                  className="mt-1.5 whitespace-pre-line text-sm leading-7"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {p.excerpt}
                </p>
              </div>
            ))}
          </div>

          <div className="wisdom-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5" style={{ color: 'var(--accent-cinnabar)' }} />
                <h2 className="font-serif-cn text-lg font-bold">
                  《天机道》二、论五星
                </h2>
              </div>
              <SourceBadge label="《天机道》第 8–12 页" />
            </div>
            {wuxing.tianjiFiveStars.map((s, i) => (
              <div
                key={i}
                className="rounded-xl p-4"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <h3 className="font-serif-cn text-base font-bold">{s.title}</h3>
                <p
                  className="mt-1.5 whitespace-pre-line text-sm leading-7"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {s.excerpt}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-xl px-3.5 py-2.5"
      style={{
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-hairline)',
      }}
    >
      <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        {label}
      </div>
      <div className="font-serif-cn mt-0.5 text-sm font-bold">{value}</div>
    </div>
  );
}
