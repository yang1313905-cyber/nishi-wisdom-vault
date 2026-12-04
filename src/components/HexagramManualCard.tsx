import { useState } from 'react';
import {
  Compass,
  FileText,
  Home,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { BaguaItem, Hexagram64 } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { SourceBadge } from './SourceBadge';

interface HexagramManualCardProps {
  hexagram: Hexagram64;
  baguaList: BaguaItem[];
  movingPositions?: number[]; // 1..6
  defaultTab?: 'renjiandao' | 'dimaidao' | 'najia' | 'fulltext';
  onJumpToHexagram?: (num: number) => void;
  mutualHexagram?: Hexagram64 | null;
  changedHexagram?: Hexagram64 | null;
}

const YAO_POS_LABELS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

export function HexagramManualCard({
  hexagram,
  baguaList,
  movingPositions = [],
  defaultTab = 'renjiandao',
  onJumpToHexagram,
  mutualHexagram,
  changedHexagram,
}: HexagramManualCardProps) {
  const [tab, setTab] = useState<'renjiandao' | 'dimaidao' | 'najia' | 'fulltext'>(
    defaultTab,
  );
  const [selectedYao, setSelectedYao] = useState<number | null>(
    movingPositions.length > 0 ? movingPositions[0] : null,
  );

  const baguaMap = new Map(baguaList.map((b) => [b.key, b]));
  const upper = baguaMap.get(hexagram.upperTrigram);
  const lower = baguaMap.get(hexagram.lowerTrigram);
  const movingSet = new Set(movingPositions);

  const movingYaoItems = hexagram.renjiandao.yaoList.filter((y) =>
    movingSet.has(y.position),
  );

  return (
    <div className="wisdom-card overflow-hidden">
      {/* 头部总览：古卦图 + 卦画 + 核心元信息 */}
      <div
        className="p-5 sm:p-6"
        style={{
          borderBottom: '1px solid var(--border-hairline)',
          background:
            'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)',
        }}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-5">
            <div
              className="flex flex-col items-center justify-center rounded-xl p-3.5"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <HexagramGlyph
                lines={hexagram.lines}
                movingPositions={movingPositions}
                highlightPosition={selectedYao}
                size="md"
              />
              <span
                className="font-mono-cn mt-2 text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                第 {String(hexagram.number).padStart(2, '0')} 卦
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-serif-cn text-2xl font-bold tracking-wide sm:text-3xl">
                  {hexagram.unicode} {hexagram.name}
                </h2>
                {hexagram.traditionalName !== hexagram.name && (
                  <span
                    className="font-serif-cn text-sm"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    原书题：{hexagram.traditionalName}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="seal-tag">
                  上{upper?.name}({upper?.nature}) · 下{lower?.name}({lower?.nature})
                </span>
                <span
                  className="rounded-md px-2 py-0.5 font-medium"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  {hexagram.palaceLabel}宫 · {hexagram.shiYingGroup}
                </span>
                <span
                  className="rounded-md px-2 py-0.5"
                  style={{
                    background: 'var(--accent-jade-soft)',
                    color: 'var(--accent-jade)',
                  }}
                >
                  世在{YAO_POS_LABELS[hexagram.shiYao - 1]} · 应在
                  {YAO_POS_LABELS[hexagram.yingYao - 1]}
                </span>
              </div>

              {hexagram.renjiandao.keXiang && (
                <p
                  className="font-serif-cn text-sm font-medium"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  {hexagram.renjiandao.keXiang}
                </p>
              )}

              {hexagram.renjiandao.historicalNote && (
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {hexagram.renjiandao.historicalNote}
                </p>
              )}

              {/* 互卦与变卦快捷跳转条 */}
              {(mutualHexagram || changedHexagram) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {mutualHexagram && (
                    <button
                      type="button"
                      onClick={() => onJumpToHexagram?.(mutualHexagram.number)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition hover:opacity-85"
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      <span style={{ color: 'var(--ink-muted)' }}>互卦</span>
                      <span className="font-serif-cn font-semibold">
                        {mutualHexagram.unicode} {mutualHexagram.name}
                      </span>
                    </button>
                  )}
                  {changedHexagram && (
                    <button
                      type="button"
                      onClick={() => onJumpToHexagram?.(changedHexagram.number)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition hover:opacity-85"
                      style={{
                        background: 'var(--accent-cinnabar-soft)',
                        border: '1px solid var(--accent-cinnabar)',
                        color: 'var(--accent-cinnabar)',
                      }}
                    >
                      <span>变卦</span>
                      <span className="font-serif-cn font-semibold">
                        {changedHexagram.unicode} {changedHexagram.name}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 原书古卦图 */}
          {hexagram.imagePath && (
            <div className="shrink-0">
              <div
                className="overflow-hidden rounded-xl p-2"
                style={{
                  background: '#fffdf8',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <img
                  src={hexagram.imagePath}
                  alt={`${hexagram.name} 原书卦图`}
                  className="h-32 w-auto rounded-lg object-contain sm:h-36"
                  loading="lazy"
                />
                <div
                  className="mt-1 text-center text-[11px]"
                  style={{ color: '#564e44' }}
                >
                  《人间道》原书古卦图 · 第 {hexagram.renjiandao.pageStart} 页
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 导航页签 */}
      <div
        className="flex flex-wrap gap-1 px-4 pt-3"
        style={{ borderBottom: '1px solid var(--border-hairline)' }}
      >
        {[
          { id: 'renjiandao' as const, label: '人间道 · 卦辞与六爻', icon: Sparkles },
          { id: 'dimaidao' as const, label: '地脉道 · 阳宅论断', icon: Home },
          { id: 'najia' as const, label: '天机道 · 纳甲世应六亲', icon: Compass },
          { id: 'fulltext' as const, label: '原书全文核对', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-t-lg px-3.5 py-2.5 text-sm font-medium transition"
              style={{
                color: active ? 'var(--accent-cinnabar)' : 'var(--ink-secondary)',
                borderBottom: active
                  ? '2px solid var(--accent-cinnabar)'
                  : '2px solid transparent',
                background: active ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 页签内容区 */}
      <div className="space-y-5 p-5 sm:p-6">
        {tab === 'renjiandao' && (
          <>
            {/* 若有动爻，置顶高亮展示说明书直达卡片 */}
            {movingYaoItems.length > 0 && (
              <div
                className="space-y-3 rounded-xl p-4"
                style={{
                  background: 'var(--accent-cinnabar-soft)',
                  border: '1px solid var(--accent-cinnabar)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className="font-serif-cn text-base font-bold"
                    style={{ color: 'var(--accent-cinnabar)' }}
                  >
                    动爻直达解说（本次起卦焦点）
                  </h3>
                  <SourceBadge source={hexagram.renjiandao.source} />
                </div>
                <div className="space-y-3">
                  {movingYaoItems.map((item) => (
                    <div
                      key={`${item.position}-${item.label}`}
                      className="rounded-lg p-3.5"
                      style={{ background: 'var(--bg-surface)' }}
                    >
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="seal-tag">{item.label}</span>
                        {item.roleLevel && (
                          <span
                            className="text-xs"
                            style={{ color: 'var(--accent-gold)' }}
                          >
                            {item.roleLevel}
                          </span>
                        )}
                      </div>
                      {item.original && (
                        <p className="font-serif-cn text-sm font-semibold leading-relaxed">
                          {item.original}
                        </p>
                      )}
                      {item.commentary && (
                        <p
                          className="mt-1.5 whitespace-pre-line text-sm leading-relaxed"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {item.commentary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 卦图景物 + 卦图象解 */}
            {(hexagram.renjiandao.pictureDescription ||
              hexagram.renjiandao.pictureInterpretations.length > 0) && (
              <div
                className="space-y-3 rounded-xl p-4"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif-cn text-base font-bold">
                    卦图象解（原书读图断事）
                  </h3>
                  <SourceBadge source={hexagram.renjiandao.source} />
                </div>
                {hexagram.renjiandao.pictureDescription && (
                  <p
                    className="font-serif-cn text-sm leading-relaxed"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    图中景物：{hexagram.renjiandao.pictureDescription}
                  </p>
                )}
                {hexagram.renjiandao.pictureInterpretations.length > 0 && (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {hexagram.renjiandao.pictureInterpretations.map((line, i) => (
                      <li
                        key={i}
                        className="rounded-lg px-3 py-2 text-sm leading-relaxed"
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-hairline)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* 卦辞总义 */}
            {hexagram.renjiandao.guaCi && (
              <div
                className="rounded-xl p-4"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <h3 className="font-serif-cn mb-2 text-base font-bold">
                  卦辞与大象总解
                </h3>
                <p
                  className="whitespace-pre-line text-sm leading-7"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {hexagram.renjiandao.guaCi}
                </p>
              </div>
            )}

            {/* 六爻逐爻卡片 */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-cn text-base font-bold">
                  六爻辞与倪师《人间道》逐爻解说
                </h3>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  点击任意一爻可在左侧卦画高亮定位
                </span>
              </div>
              {hexagram.renjiandao.yaoList.length > 0 ? (
                <div className="space-y-2.5">
                  {hexagram.renjiandao.yaoList.map((yao) => {
                    const isMoving = movingSet.has(yao.position);
                    const isSel = selectedYao === yao.position;
                    return (
                      <div
                        key={`${yao.position}-${yao.label}`}
                        onClick={() => setSelectedYao(yao.position)}
                        className="cursor-pointer rounded-xl p-4 transition"
                        style={{
                          background: isMoving
                            ? 'var(--accent-cinnabar-soft)'
                            : isSel
                              ? 'var(--accent-gold-soft)'
                              : 'var(--bg-surface)',
                          border: isMoving
                            ? '1px solid var(--accent-cinnabar)'
                            : isSel
                              ? '1px solid var(--accent-gold)'
                              : '1px solid var(--border-hairline)',
                        }}
                      >
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-md px-2 py-0.5 text-xs font-bold"
                            style={{
                              background: isMoving
                                ? 'var(--accent-cinnabar)'
                                : 'var(--bg-elevated)',
                              color: isMoving ? '#fff' : 'var(--ink-primary)',
                            }}
                          >
                            {yao.label}
                          </span>
                          {yao.roleLevel && (
                            <span
                              className="text-xs font-medium"
                              style={{ color: 'var(--accent-gold)' }}
                            >
                              {yao.roleLevel}
                            </span>
                          )}
                          {isMoving && (
                            <span
                              className="text-xs font-semibold"
                              style={{ color: 'var(--accent-cinnabar)' }}
                            >
                              ● 动爻
                            </span>
                          )}
                        </div>
                        {yao.original && (
                          <p className="font-serif-cn text-[15px] font-semibold leading-relaxed">
                            {yao.original}
                          </p>
                        )}
                        {yao.commentary && (
                          <p
                            className="mt-1.5 whitespace-pre-line text-sm leading-7"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {yao.commentary}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p
                  className="whitespace-pre-line rounded-xl p-4 text-sm leading-7"
                  style={{
                    background: 'var(--bg-elevated)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {hexagram.renjiandao.fullText}
                </p>
              )}
            </div>
          </>
        )}

        {tab === 'dimaidao' && (
          <div className="space-y-4">
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl p-4"
              style={{
                background: 'var(--accent-jade-soft)',
                border: '1px solid var(--accent-jade)',
              }}
            >
              <div>
                <div
                  className="text-xs font-semibold"
                  style={{ color: 'var(--accent-jade)' }}
                >
                  阳宅人位对应公式（上卦=居住者名分 · 下卦=卧室后天方位）
                </div>
                <div className="font-serif-cn mt-1 text-base font-bold">
                  {upper?.houtian.familyRole}（{upper?.name}） 居{' '}
                  {lower?.houtian.direction}位（{lower?.name}） → 成「
                  {hexagram.name}」局
                </div>
              </div>
              <SourceBadge source={hexagram.dimaidao.source} />
            </div>

            {hexagram.dimaidao.summary && (
              <div
                className="rounded-xl p-4 text-sm leading-7"
                style={{
                  background: 'var(--bg-elevated)',
                  color: 'var(--ink-primary)',
                }}
              >
                <p className="whitespace-pre-line">{hexagram.dimaidao.summary}</p>
              </div>
            )}

            {hexagram.dimaidao.points.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-serif-cn text-base font-bold">
                  《地脉道》分项论断（事业 · 婚姻 · 健康 · 子女）
                </h3>
                <ul className="space-y-2">
                  {hexagram.dimaidao.points.map((pt, i) => (
                    <li
                      key={i}
                      className="rounded-xl p-3.5 text-sm leading-7"
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-hairline)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <details
              className="rounded-xl p-4"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <summary className="cursor-pointer text-xs font-semibold">
                查看《地脉道》本卦完整原文（第 {hexagram.dimaidao.pageStart}–
                {hexagram.dimaidao.pageEnd} 页）
              </summary>
              <p
                className="mt-3 whitespace-pre-line text-sm leading-7"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {hexagram.dimaidao.fullText}
              </p>
            </details>
          </div>
        )}

        {tab === 'najia' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4" style={{ color: 'var(--accent-gold)' }} />
                <h3 className="font-serif-cn text-base font-bold">
                  六爻纳甲干支 · 六亲 · 世应排盘（对照《天机道》原表）
                </h3>
              </div>
              <SourceBadge source={hexagram.tianjidaoShiYing.source} />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <th className="rounded-tl-lg px-3 py-2.5 text-left">爻位</th>
                    <th className="px-3 py-2.5 text-center">卦画</th>
                    <th className="px-3 py-2.5 text-left">六亲</th>
                    <th className="px-3 py-2.5 text-left">纳甲干支</th>
                    <th className="rounded-tr-lg px-3 py-2.5 text-left">世 / 应</th>
                  </tr>
                </thead>
                <tbody>
                  {[5, 4, 3, 2, 1, 0].map((idx) => {
                    const pos = idx + 1;
                    const isShi = hexagram.shiYao === pos;
                    const isYing = hexagram.yingYao === pos;
                    const isMoving = movingSet.has(pos);
                    return (
                      <tr
                        key={pos}
                        style={{
                          borderBottom: '1px solid var(--border-hairline)',
                          background: isMoving
                            ? 'var(--accent-cinnabar-soft)'
                            : isShi
                              ? 'var(--accent-gold-soft)'
                              : 'transparent',
                        }}
                      >
                        <td className="px-3 py-2.5 font-medium">
                          {YAO_POS_LABELS[idx]}
                          {isMoving && (
                            <span
                              className="ml-1.5 text-xs font-bold"
                              style={{ color: 'var(--accent-cinnabar)' }}
                            >
                              动
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex items-center justify-center">
                            <HexagramGlyph lines={[hexagram.lines[idx]]} size="sm" />
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          {hexagram.tianjidaoShiYing.sixRelatives[idx]}
                        </td>
                        <td className="font-mono-cn px-3 py-2.5">
                          {hexagram.tianjidaoShiYing.najiaGanZhi[idx]}
                        </td>
                        <td className="px-3 py-2.5">
                          {isShi && <span className="seal-tag">世爻</span>}
                          {isYing && (
                            <span
                              className="rounded-md px-2 py-0.5 text-xs font-medium"
                              style={{
                                background: 'var(--accent-jade-soft)',
                                color: 'var(--accent-jade)',
                              }}
                            >
                              应爻
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'fulltext' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div
              className="rounded-xl p-4"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif-cn text-base font-bold">《人间道》完整原文</h3>
                <SourceBadge source={hexagram.renjiandao.source} />
              </div>
              <pre
                className="max-h-[540px] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-7"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {hexagram.renjiandao.fullText}
              </pre>
            </div>
            <div
              className="rounded-xl p-4"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif-cn text-base font-bold">《地脉道》完整原文</h3>
                <SourceBadge source={hexagram.dimaidao.source} />
              </div>
              <pre
                className="max-h-[540px] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-7"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {hexagram.dimaidao.fullText}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
