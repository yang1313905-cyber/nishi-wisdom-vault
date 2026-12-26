import { useEffect, useRef, useState } from 'react';
import {
  Compass,
  FileText,
  Home,
  Layers,
  RefreshCw,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import { assetUrl } from '../hooks/useWisdomData';
import type { BaguaItem, Hexagram64 } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { SourceBadge } from './SourceBadge';
import './OracleWorkbench.css';

interface HexagramManualCardProps {
  hexagram: Hexagram64;
  baguaList: BaguaItem[];
  movingPositions?: number[]; // 1..6
  defaultTab?: 'renjiandao' | 'dimaidao' | 'najia' | 'fulltext';
  onJumpToHexagram?: (num: number, target?: 'mutual' | 'changed') => void;
  mutualHexagram?: Hexagram64 | null;
  changedHexagram?: Hexagram64 | null;
}

const YAO_POS_LABELS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

export function TaijiDial({ angle }: { angle?: number }) {
  return (
    <svg className="oracle-dial" viewBox="-50 -50 100 100" aria-hidden="true">
      <g fill="none" stroke="var(--accent-gold)">
        <circle r="42" strokeWidth="1" />
        <circle r="38" strokeWidth="4" strokeDasharray="1 3.974" />
      </g>
      <g fill="currentColor" transform="rotate(-28)">
        <circle r="32" />
        <path fill="var(--bg-surface)" d="M0 -31a31 31 0 0 1 0 62a15.5 15.5 0 0 1 0 -31a15.5 15.5 0 0 0 0 -31Z" />
        <circle cy="-15.5" r="4.6" fill="var(--bg-surface)" />
        <circle cy="15.5" r="4.6" />
      </g>
      {angle !== undefined && (
        <path className="dial-pointer" style={{ transform: `rotate(${angle}deg)` }} d="M0 -50L6 -34H-6Z" fill="var(--accent-cinnabar)" />
      )}
    </svg>
  );
}

export function HexagramManualCard({
  hexagram,
  baguaList,
  movingPositions = [],
  defaultTab = 'renjiandao',
  onJumpToHexagram,
  mutualHexagram,
  changedHexagram,
}: HexagramManualCardProps) {
  const { showSources } = useSourceVisibility();
  const [tab, setTab] = useState<'renjiandao' | 'dimaidao' | 'najia' | 'fulltext'>(
    defaultTab,
  );
  const [selectedYao, setSelectedYao] = useState<number | null>(
    movingPositions.length > 0 ? movingPositions[0] : null,
  );
  const [imgAttempt, setImgAttempt] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const lightbox = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setImgAttempt(0);
    setImgFailed(false);
  }, [hexagram.number, hexagram.imagePath]);

  const baguaMap = new Map(baguaList.map((b) => [b.key, b]));
  const upper = baguaMap.get(hexagram.upperTrigram);
  const lower = baguaMap.get(hexagram.lowerTrigram);
  const movingSet = new Set(movingPositions);

  const movingYaoItems = hexagram.renjiandao.yaoList.filter((y) =>
    movingSet.has(y.position),
  );

  // 原文 pictureDescription 自带「圖中：」前缀，展示时剥离避免出现「图中景物：圖中：」叠字
  const cleanPictureDesc = hexagram.renjiandao.pictureDescription.replace(
    /^[卦圭]?[圖图][中内內曰]?[：:]\s*/,
    '',
  );

  const resolvedImgSrc = hexagram.imagePath
    ? `${assetUrl(hexagram.imagePath)}${imgAttempt > 0 ? `?r=${imgAttempt}` : ''}`
    : null;

  const handleImageError = () => {
    if (imgAttempt < 1) {
      setImgAttempt((n) => n + 1);
    } else {
      setImgFailed(true);
    }
  };

  return (
    <div className="wisdom-card oracle-manual overflow-hidden">
      {/* 头部总览：古卦图 + 卦画 + 核心元信息 */}
      <div
        className="p-4 sm:p-6"
        style={{
          borderBottom: '1px solid var(--border-hairline)',
          background:
            'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)',
        }}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-5">
          <div className="flex items-start gap-3.5 sm:gap-5">
            <div
              className="flex shrink-0 flex-col items-center justify-center rounded-xl p-2.5 pr-5 sm:p-3.5 sm:pr-6"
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
                className="font-mono-cn mt-2 text-[11px] sm:text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                第 {String(hexagram.number).padStart(2, '0')} 卦
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-serif-cn text-xl font-bold tracking-wide sm:text-3xl">
                  {hexagram.unicode} {hexagram.name}
                </h2>
                {showSources && hexagram.traditionalName !== hexagram.name && (
                  <span
                    className="font-serif-cn text-xs sm:text-sm"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    原书题：{hexagram.traditionalName}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2 sm:text-xs">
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
                  {hexagram.palaceLabel} · {hexagram.shiYingGroup}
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
                      onClick={() => onJumpToHexagram?.(mutualHexagram.number, 'mutual')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition hover:opacity-85"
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
                      onClick={() => onJumpToHexagram?.(changedHexagram.number, 'changed')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition hover:opacity-85"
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

          {/* 原书高清古卦图（支持点击放大全屏看图 + 失败重试） */}
          {resolvedImgSrc && (
            <div className="w-full shrink-0 lg:w-auto">
              <div
                className="overflow-hidden rounded-xl p-2"
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {!imgFailed ? (
                  <button
                    type="button"
                    onClick={() => lightbox.current?.showModal()}
                    className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg bg-white text-left"
                    title="点击放大查看高清原书古卦图"
                  >
                    <img
                      src={resolvedImgSrc}
                      alt={`${hexagram.name} 原书卦图`}
                      decoding="async"
                      onError={handleImageError}
                      className="mx-auto max-h-48 w-full rounded-lg object-contain sm:h-40 sm:w-auto"
                    />
                    <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white opacity-90 transition sm:opacity-0 sm:group-hover:opacity-100">
                      <ZoomIn className="h-3 w-3" />
                      放大
                    </span>
                  </button>
                ) : (
                  <div className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-lg bg-[#f6f2e9] px-4 text-center sm:w-52">
                    <span className="text-xs text-[#564e44]">
                      {hexagram.name}古卦图加载失败
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setImgFailed(false);
                        setImgAttempt((n) => n + 1);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-white"
                      style={{ background: '#b63b2a' }}
                    >
                      <RefreshCw className="h-3 w-3" />
                      重新加载
                    </button>
                  </div>
                )}
                <div
                  className="mt-1.5 text-center text-[11px]"
                  style={{ color: '#564e44' }}
                >
                  {showSources
                    ? `《人间道》原书古卦图 · 第 ${hexagram.renjiandao.pageStart} 页（点击放大）`
                    : '原书古卦图（点击放大）'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 窄屏下的四个页签分两行显示 */}
      <div
        className="oracle-sections" role="group" aria-label="解卦内容"
        style={{ borderBottom: '1px solid var(--border-hairline)' }}
      >
        {[
          { id: 'renjiandao' as const, label: '人间道 · 卦辞六爻', icon: Sparkles },
          { id: 'dimaidao' as const, label: '地脉道 · 阳宅论断', icon: Home },
          { id: 'najia' as const, label: '天机道 · 纳甲世应', icon: Compass },
          { id: 'fulltext' as const, label: '原书全文核对', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(item.id)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-t-lg px-3 py-2.5 text-xs font-medium whitespace-nowrap transition sm:px-3.5 sm:text-sm"
              style={{
                color: active ? 'var(--accent-cinnabar)' : 'var(--ink-secondary)',
                borderBottom: active
                  ? '2px solid var(--accent-cinnabar)'
                  : '2px solid transparent',
                background: active ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 页签内容区 */}
      <div className="space-y-4 p-4 sm:space-y-5 sm:p-6">
        {tab === 'renjiandao' && (
          <>
            {/* 若有动爻，置顶高亮展示说明书直达卡片 */}
            {movingYaoItems.length > 0 && (
              <div
                className="space-y-3 rounded-xl p-3.5 sm:p-4"
                style={{
                  background: 'var(--accent-cinnabar-soft)',
                  border: '1px solid var(--accent-cinnabar)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                      className="rounded-lg p-3 sm:p-3.5"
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
                          className="mt-1.5 whitespace-pre-line text-sm leading-7"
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
                className="space-y-3 rounded-xl p-3.5 sm:p-4"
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
                {cleanPictureDesc && (
                  <p
                    className="font-serif-cn text-sm leading-relaxed"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    图中景物：{cleanPictureDesc}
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

            {/* 序卦总论 + 卦辞总义 */}
            {(hexagram.renjiandao.introText || hexagram.renjiandao.guaCi) && (
              <div
                className="space-y-3 rounded-xl p-3.5 sm:p-4"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <h3 className="font-serif-cn text-base font-bold">
                  卦辞与大象总解
                </h3>
                {hexagram.renjiandao.introText && (
                  <p
                    className="rounded-lg p-3 text-sm leading-7"
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {hexagram.renjiandao.introText}
                  </p>
                )}
                {hexagram.renjiandao.guaCi && (
                  <p
                    className="whitespace-pre-line text-sm leading-7"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {hexagram.renjiandao.guaCi}
                  </p>
                )}
              </div>
            )}

            {/* 六爻逐爻卡片 */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h3 className="font-serif-cn text-base font-bold">
                  六爻辞与倪师《人间道》逐爻解说
                </h3>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  点击任意一爻可在上方卦画高亮定位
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
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSel}
                        aria-label={`定位${yao.label}`}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setSelectedYao(yao.position);
                          }
                        }}
                        onClick={() => setSelectedYao(yao.position)}
                        className="cursor-pointer rounded-xl p-3.5 transition sm:p-4"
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
                              color: isMoving ? 'var(--ink-on-accent)' : 'var(--ink-primary)',
                            }}
                          >
                            {yao.label}
                          </span>
                          {isSel && <span className="oracle-current-yao">已定位</span>}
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

            {/* 乾、坤两卦专属：《彖曰》《象曰》《文言曰》详注 */}
            {hexagram.renjiandao.wenYanText && (
              <div
                className="rounded-xl p-3.5 sm:p-4"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <h3 className="font-serif-cn mb-2 text-base font-bold">
                  {hexagram.number === 1
                    ? '《彖曰》《象曰》《文言曰》详注'
                    : '《文言曰》详注'}
                </h3>
                <p
                  className="whitespace-pre-line text-sm leading-7"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {hexagram.renjiandao.wenYanText}
                </p>
              </div>
            )}
          </>
        )}

        {tab === 'dimaidao' && (
          <div className="space-y-4">
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl p-3.5 sm:p-4"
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
                className="rounded-xl p-3.5 text-sm leading-7 sm:p-4"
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
                {showSources
                  ? `查看《地脉道》本卦完整原文（第 ${hexagram.dimaidao.pageStart}–${hexagram.dimaidao.pageEnd} 页）`
                  : '查看《地脉道》本卦完整原文'}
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
              <SourceBadge
                source={hexagram.tianjidaoShiYing.source}
                className="max-w-full"
              />
            </div>

            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="纳甲世应表">
              <table className="w-full min-w-[320px] border-collapse text-xs sm:text-sm">
                <thead>
                  <tr
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <th className="rounded-tl-lg px-2.5 py-2.5 text-left sm:px-3">爻位</th>
                    <th className="px-2 py-2.5 text-center sm:px-3">卦画</th>
                    <th className="px-2 py-2.5 text-left sm:px-3">六亲</th>
                    <th className="px-2 py-2.5 text-left sm:px-3">纳甲干支</th>
                    <th className="rounded-tr-lg px-2 py-2.5 text-left sm:px-3">世/应</th>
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
                        <td className="px-2.5 py-2.5 font-medium whitespace-nowrap sm:px-3">
                          {YAO_POS_LABELS[idx]}
                          {isMoving && (
                            <span
                              className="ml-1 text-xs font-bold"
                              style={{ color: 'var(--accent-cinnabar)' }}
                            >
                              动
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center sm:px-3">
                          <div className="inline-flex items-center justify-center">
                            <HexagramGlyph lines={[hexagram.lines[idx]]} size="sm" />
                          </div>
                        </td>
                        <td className="px-2 py-2.5 font-semibold whitespace-nowrap sm:px-3">
                          {hexagram.tianjidaoShiYing.sixRelatives[idx]}
                        </td>
                        <td className="font-mono-cn px-2 py-2.5 whitespace-nowrap sm:px-3">
                          {hexagram.tianjidaoShiYing.najiaGanZhi[idx]}
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap sm:px-3">
                          {isShi && <span className="seal-tag">世</span>}
                          {isYing && (
                            <span
                              className="rounded-md px-2 py-0.5 text-xs font-medium"
                              style={{
                                background: 'var(--accent-jade-soft)',
                                color: 'var(--accent-jade)',
                              }}
                            >
                              应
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
              className="rounded-xl p-3.5 sm:p-4"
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
              className="rounded-xl p-3.5 sm:p-4"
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

      {/* 高清古卦图放大 Lightbox 弹层 */}
      {resolvedImgSrc && !imgFailed && (
        <dialog
          ref={lightbox}
          onKeyDown={event => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') lightbox.current?.close();
          }}
          className="oracle-lightbox"
          onClick={() => lightbox.current?.close()}
          aria-label={`${hexagram.name}原书古卦图放大`}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[#fffdf8] p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="font-serif-cn text-lg font-bold text-[#1f1b16]">
                {hexagram.unicode} {hexagram.name} · 原书古卦图
                {showSources && `（第 ${hexagram.renjiandao.pageStart} 页）`}
              </div>
              <button
                type="button"
                onClick={() => lightbox.current?.close()}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[#eae2d0] text-[#1f1b16]"
                aria-label="关闭放大图"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl border border-[#e0d7c5] bg-white p-2">
              <img
                src={resolvedImgSrc}
                loading="lazy"
                alt={`${hexagram.name} 高清原书古卦图`}
                className="mx-auto max-h-[62dvh] w-full object-contain"
              />
            </div>
            {cleanPictureDesc && (
              <p className="font-serif-cn mt-3 text-sm leading-relaxed text-[#564e44]">
                <strong className="text-[#9a6d23]">图中景物：</strong>
                {cleanPictureDesc}
              </p>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
