import { useMemo, useState } from 'react';
import { Clock, Flame, Search, Sparkles, Star } from 'lucide-react';
import type { BaguaItem, WuxingDataset, WuxingKey } from '../types/wisdom';
import { SourceBadge } from './SourceBadge';
import './Cosmology.css';

interface WuxingModuleProps {
  wuxing: WuxingDataset;
  baguaList: BaguaItem[];
}

const ANGLES: Record<WuxingKey, number> = {
  wood: -90, fire: -18, earth: 54, metal: 126, water: 198,
};

function nodeXY(key: WuxingKey, offset = 0) {
  const rad = ((ANGLES[key] + offset) * Math.PI) / 180;
  return { x: 148 * Math.cos(rad), y: 148 * Math.sin(rad) };
}

function relationPath(from: WuxingKey, to: WuxingKey, generates: boolean) {
  if (generates) {
    const a = nodeXY(from, 21);
    const b = nodeXY(to, -23);
    return `M${a.x} ${a.y} A148 148 0 0 1 ${b.x} ${b.y}`;
  }
  const a = nodeXY(from);
  const b = nodeXY(to);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const dx = (b.x - a.x) / length;
  const dy = (b.y - a.y) / length;
  return `M${a.x + dx * 53} ${a.y + dy * 53} L${b.x - dx * 58} ${b.y - dy * 58}`;
}

const RELATIONS = [
  { key: 'generatedBy', label: '生我（母）', verb: '生', reverse: true },
  { key: 'generates', label: '我生（子）', verb: '生', reverse: false },
  { key: 'controlledBy', label: '克我', verb: '克', reverse: true },
  { key: 'controls', label: '我克', verb: '克', reverse: false },
] as const;

export function WuxingModule({ wuxing, baguaList }: WuxingModuleProps) {
  const [selected, setSelected] = useState<WuxingKey>('wood');
  const [subView, setSubView] = useState<
    'overview' | 'xiantian' | 'ganzhi' | 'meridian' | 'astronomy'
  >('overview');
  const [links, setLinks] = useState<'all' | 'generates' | 'controls'>('all');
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
    <div className="cosmology space-y-5">
      <header className="atlas-heading">
        <div>
          <h1 className="font-serif-cn">五行与先后天</h1>
          <SourceBadge label="《天机道》·《黄帝内经》·《神农本草经》·《天纪笔记》" />
        </div>
        <div className="atlas-switch phase-tabs" role="group" aria-label="五行图谱与查表">
          {([
            ['overview', '五行生克'], ['xiantian', '先后天辨析'], ['ganzhi', '干支与纳音'],
            ['meridian', '经脉时辰'], ['astronomy', '五宫五星'],
          ] as const).map(([key, title]) => (
            <button key={key} type="button" aria-pressed={subView === key} onClick={() => setSubView(key)}>
              {title}
            </button>
          ))}
        </div>
      </header>

      {subView === 'overview' && active && (
        <div className="atlas-spread wisdom-card">
          <div className="atlas-plate">
            <div className="atlas-switch" role="group" aria-label="显示生克连线">
              {([['all', '生克全图'], ['generates', '相生'], ['controls', '相克']] as const).map(([key, title]) => (
                <button key={key} type="button" aria-pressed={links === key} onClick={() => setLinks(key)}>
                  {key !== 'all' && <i className={`phase-symbol ${key}`} aria-hidden="true" />}
                  {title}
                </button>
              ))}
            </div>
            <svg viewBox="-220 -220 440 440" className="atlas-dial phase-dial font-serif-cn" role="group"
              textAnchor="middle" dominantBaseline="central" aria-label="五行生克交互图，外环相生，内星相克">
              <defs>
                {(['generates', 'controls'] as const).map(key => (
                  <marker key={key} id={`phase-${key}`} viewBox="0 0 12 12"
                    refX="11" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto">
                    <path d="M0 1L12 6L0 11L3 6Z" fill={key === 'generates' ? 'var(--accent-jade)' : 'var(--accent-cinnabar)'} />
                  </marker>
                ))}
              </defs>
              <circle r="213" fill="var(--bg-surface)" stroke="var(--accent-gold)" strokeWidth="1.2" />
              <circle r="201" fill="none" stroke="var(--atlas-rule)" />
              {Array.from({ length: 120 }, (_, i) => (
                <path key={i} d={i % 6 === 0 ? 'M0 -212V-202' : 'M0 -212V-208'} transform={`rotate(${i * 3})`}
                  stroke="var(--accent-gold)" opacity={i % 6 === 0 ? .8 : .5} />
              ))}
              <circle r="148" fill="var(--accent-gold-soft)" stroke="var(--atlas-rule)" />
              <circle r="120" fill="var(--bg-surface)" stroke="var(--atlas-rule)" />
              {(['controls', 'generates'] as const).map(kind => (links === 'all' || links === kind) &&
                wuxing.elements.map(el => {
                  const target = el[kind];
                  const connected = el.key === active.key || target === active.key;
                  return (
                    <path key={kind + el.key} className="phase-link" fill="none"
                      d={relationPath(el.key, target, kind === 'generates')}
                      stroke={kind === 'generates' ? 'var(--accent-jade)' : 'var(--accent-cinnabar)'}
                      strokeWidth={connected ? 2.8 : 1.5}
                      strokeDasharray={kind === 'controls' ? '6 3' : undefined}
                      opacity={connected ? 1 : .4}
                      markerEnd={`url(#phase-${kind})`} />
                  );
                }),
              )}
              <g className="atlas-needle" style={{ transform: `rotate(${ANGLES[active.key] + 90}deg)` }} aria-hidden="true">
                <circle r="33" fill="#123a38" stroke="#cda967" strokeWidth="1.5" />
                <path d="M0 -29A29 29 0 0 1 0 29A14.5 14.5 0 0 1 0 0A14.5 14.5 0 0 0 0 -29" fill="#fff6df" />
                <circle cy="-14.5" r="4.5" fill="#fff6df" />
                <circle cy="14.5" r="4.5" fill="#123a38" />
              </g>
              {wuxing.elements.map(el => {
                const pos = nodeXY(el.key);
                const current = el.key === active.key;
                const relation = RELATIONS.find(rel => active[rel.key] === el.key);
                return (
                  <g key={el.key} className="phase-node" transform={`translate(${pos.x},${pos.y})`}
                    role="button" tabIndex={0} aria-pressed={current}
                    aria-label={`${el.name}，${el.zangfu.zang}，${el.zangfu.season}${relation ? '，' + relation.label : ''}`}
                    onClick={() => setSelected(el.key)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelected(el.key);
                      }
                    }}
                    style={{ color: `var(--phase-${el.key})` }}>
                    <circle r="48" className="phase-outer" fill="var(--bg-surface)" stroke="currentColor" strokeWidth="1.2" />
                    <circle r="44" fill="currentColor" opacity={current ? 1 : .08} />
                    <g fill={current ? 'var(--bg-surface)' : 'currentColor'}>
                      <text y="-8" fontSize="32" fontWeight="700">{el.name}</text>
                      <text y="20" fontSize={el.zangfu.season.length > 2 ? 12 : 15} fontWeight="600">
                        {el.zangfu.zang}·{el.zangfu.season}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
            <div className="phase-relations" aria-live="polite">
              {RELATIONS.map(rel => {
                const other = elemMap.get(active[rel.key]);
                if (!other || (links === 'controls' && rel.verb === '生') || (links === 'generates' && rel.verb === '克')) return null;
                const text = rel.reverse ? other.name + rel.verb + active.name : active.name + rel.verb + other.name;
                return (
                  <button type="button" key={rel.key} data-verb={rel.verb}
                    aria-label={`${text}，查看${other.name}行`} onClick={() => setSelected(other.key)}>
                    <span>{rel.label}</span><b className="font-serif-cn">{text}</b>
                  </button>
                );
              })}
            </div>
            <p className="atlas-caption">点选五行或生克关系，查看对应原文</p>
          </div>

          <div className="atlas-notes">
            <section className="phase-notes">
              <div className="atlas-identity" aria-live="polite">
                <div className="phase-seal font-serif-cn" style={{ background: `var(--phase-${active.key})` }}>
                  {active.name}
                </div>
                <div>
                  <h2 className="font-serif-cn">{active.name}行 · 天人相应</h2>
                  <p>{active.tianjiGongStar}</p>
                </div>
              </div>
              <SourceBadge label="《天机道》p.15,48 · 《黄帝内经》" />
              <div className="phase-data">
                <InfoTile label="所属天干" value={active.tiangan.join('、')} />
                <InfoTile label="所属地支" value={active.dizhi.join('、')} />
                <InfoTile label="河图地支数" value={active.hetuNumbers} />
                <InfoTile label="归属八卦" value={active.trigrams.map(key => {
                  const b = baguaMap.get(key);
                  return b ? b.symbol + b.name : key;
                }).join(' ')} />
              </div>
              <div>
                <h3 className="font-serif-cn mb-2 text-base font-bold">《黄帝内经》脏腑与五行</h3>
                <p className="mb-4 text-xs" style={{ color: 'var(--ink-secondary)' }}>阴阳应象大论 · 金匮真言论</p>
                <div className="phase-data">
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
                <div className="text-sm leading-7">
                  <h3 className="font-serif-cn text-base font-bold">《神农本草经》五味药性要点</h3>
                  {active.shennongSummary}
                </div>
              )}
              {active.neijingQuotes.map((quote, index) => (
                <div key={index} className="atlas-quote" style={{ borderColor: `var(--phase-${active.key})` }}>
                  <h3 style={{ color: `var(--phase-${active.key})` }}>{quote.chapter}</h3>
                  <blockquote className="font-serif-cn">{quote.text}</blockquote>
                  <SourceBadge source={quote.source} />
                </div>
              ))}
            </section>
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
                  先天为体，后天为用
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
              先天数位与后天洛书九宫逐卦对照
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
                  type="search"
                  aria-label="按干支、纳音或五行查询"
                  value={jiaziSearch}
                  onChange={(e) => setJiaziSearch(e.target.value)}
                  placeholder="搜干支、纳音或五行"
                  className="min-h-11 w-full rounded-xl py-2 pr-3 pl-9 text-base sm:text-sm"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                />
              </div>
            </div>
            <div role="status" className="mb-3 flex flex-wrap items-center gap-3 text-sm">
              {filteredJiazi.length ? `共 ${filteredJiazi.length} 条` : '未找到匹配项，试试“甲子”或“海中金”。'}
              {jiaziSearch && <button className="atlas-action" type="button" onClick={() => setJiaziSearch('')}>清空查询</button>}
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
                <div className="flex flex-wrap items-center justify-between gap-1">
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
    <div>
      <span>{label}</span>
      <b className="font-serif-cn">{value}</b>
    </div>
  );
}
