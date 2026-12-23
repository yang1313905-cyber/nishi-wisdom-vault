import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Compass,
  Dices,
  Flame,
  Home,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import type { CorpusManifest, Hexagram64 } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';

export type AppSection =
  | 'overview'
  | 'bagua'
  | 'liuyao'
  | 'wuxing'
  | 'tianji'
  | 'renji'
  | 'gaiming';

interface OverviewHubProps {
  manifest: CorpusManifest;
  hexagrams: Hexagram64[];
  onNavigate: (section: AppSection) => void;
  onJumpToHexagram: (hexNumber: number) => void;
  onOpenSearch: () => void;
}

export function OverviewHub({
  manifest,
  hexagrams,
  onNavigate,
  onJumpToHexagram,
  onOpenSearch,
}: OverviewHubProps) {
  const { showSources } = useSourceVisibility();
  const [manifestOpen, setManifestOpen] = useState(showSources);

  useEffect(() => {
    setManifestOpen(showSources);
  }, [showSources]);

  // 精选经典卦象快捷卡
  const featuredNumbers = [1, 2, 3, 11, 12, 29, 30, 59, 63, 64];
  const featuredHexagrams = featuredNumbers
    .map((n) => hexagrams.find((h) => h.number === n))
    .filter((h): h is Hexagram64 => Boolean(h));

  const portals = [
    {
      id: 'bagua' as const,
      badge: '核心模块',
      title: '八卦大罗盘与重卦合成',
      desc: '超大可交互八卦图，先天（体）/ 后天（用）/ 双环一键切换；点击单卦读倪师《八卦之性悟》，两两组合即时合成六十四卦全解与原书古卦图。',
      icon: Compass,
      accent: 'var(--accent-gold)',
      soft: 'var(--accent-gold-soft)',
    },
    {
      id: 'liuyao' as const,
      badge: '执行说明书',
      title: '六爻起卦与结果速查台',
      desc: '内置完整六爻起卦执行步骤；手工录入实算六爻或体验三枚铜钱摇卦，瞬间给出本卦/互卦/变卦、动爻直达解说、纳甲世应六亲排盘与《人间道》六爻层级定位。',
      icon: Dices,
      accent: 'var(--accent-cinnabar)',
      soft: 'var(--accent-cinnabar-soft)',
    },
    {
      id: 'wuxing' as const,
      badge: '天人相应',
      title: '五行生克与先天后天对照',
      desc: '交互式五行相生相克星环，贯通五宫五星、河图洛书、十干十二支、六十花甲子纳音、五脏六腑与十二经脉时辰流注，并分五维厘清先天与后天。',
      icon: Flame,
      accent: 'var(--accent-jade)',
      soft: 'var(--accent-jade-soft)',
    },
    {
      id: 'tianji' as const,
      badge: '可执行算演',
      title: '天纪实战算演工作台',
      desc: '① 阳宅九宫人位排卦器（名在上卦、位在下卦，查《地脉道》）；②《天机道》易经推命先/后天卦演算器（含三至尊卦特例）；③ 紫微定生时、安命身宫与面相气色速查。',
      icon: Home,
      accent: 'var(--accent-indigo)',
      soft: 'var(--accent-indigo-soft)',
    },
    {
      id: 'renji' as const,
      badge: '全量医典',
      title: '人纪经方与临床地纪库',
      desc: '结构化检索《伤寒论》六经条文、《金匮要略》杂病方证、《神农本草经》三品五味筛药、《黄帝内经》原文/倪注双色对照，以及百余则临床医案、跟诊实录与地纪日记 0–7。',
      icon: Stethoscope,
      accent: 'var(--accent-jade)',
      soft: 'var(--accent-jade-soft)',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero 面板 */}
      <section
        className="wisdom-card relative overflow-hidden p-6 sm:p-8"
        style={{
          background:
            'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)',
        }}
      >
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {showSources && (
                <span className="seal-tag">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  100% 原典溯源 · 零 AI 编造
                </span>
              )}
              <span
                className="rounded-md px-2.5 py-0.5 text-xs font-medium"
                style={{
                  background: 'var(--accent-gold-soft)',
                  color: 'var(--accent-gold)',
                }}
              >
                天纪 · 人纪 · 地纪全量整合
              </span>
            </div>

            <h1 className="font-serif-cn text-3xl font-bold tracking-wide sm:text-4xl">
              倪海厦文献交互式超级智慧库
            </h1>
            <p
              className="text-sm leading-7 sm:text-base"
              style={{ color: 'var(--ink-secondary)' }}
            >
              完整整合全部{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>
                {manifest.totals.documentsIncluded} 份
              </strong>{' '}
              倪海厦先生真实文献，将分散的典籍转化为可执行、可交互的八卦罗盘、六爻起卦说明书、五行先天后天体系、阳宅/推命/紫微算演器以及人纪经方临床检索库。
            </p>

            <div className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap sm:gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('bagua')}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ background: 'var(--accent-cinnabar)' }}
              >
                <Compass className="h-4 w-4" />
                打开八卦大罗盘
              </button>
              <button
                type="button"
                onClick={() => onNavigate('liuyao')}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:opacity-90"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              >
                <Dices className="h-4 w-4" />
                六爻起卦与查卦说明书
              </button>
              <button
                type="button"
                onClick={onOpenSearch}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition hover:opacity-90"
                style={{
                  background: 'var(--accent-gold-soft)',
                  color: 'var(--accent-gold)',
                }}
              >
                跨全库即时检索 <span className="hidden sm:inline">(⌘K)</span>
              </button>
            </div>
          </div>

          {/* 实时文献规模卡片 */}
          <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-[360px] lg:grid-cols-2">
            <StatTile label="已入库原典" value={`${manifest.totals.documentsIncluded} 份`} />
            <StatTile
              label="六十四卦 & 古图"
              value={`${manifest.totals.hexagrams} 卦 / ${manifest.totals.hexagramImages} 图`}
            />
            <StatTile
              label="伤寒条文 / 本草"
              value={`${manifest.totals.shanghanClauses} / ${manifest.totals.shennongHerbs}`}
            />
            <StatTile
              label="内经篇 / 医案"
              value={`${manifest.totals.neijingChapters} 篇 / ${manifest.totals.clinicalCases} 例`}
            />
          </div>
        </div>
      </section>

      {/* 五大核心交互模块入口 */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {portals.map((p) => {
          const Icon = p.icon;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onNavigate(p.id)}
              className="wisdom-card group flex cursor-pointer flex-col items-start p-5 text-left transition hover:-translate-y-0.5"
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ background: p.soft, color: p.accent }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span
                  className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                  style={{ background: p.soft, color: p.accent }}
                >
                  {p.badge}
                </span>
              </div>
              <h2 className="font-serif-cn mt-4 text-lg font-bold">{p.title}</h2>
              <p
                className="mt-1.5 flex-1 text-xs leading-6"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {p.desc}
              </p>
              <span
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold transition-transform group-hover:translate-x-1"
                style={{ color: p.accent }}
              >
                进入工作台 <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}
      </section>

      {/* 常用核心卦象速查直通车 */}
      {featuredHexagrams.length > 0 && (
        <section className="wisdom-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-cn text-lg font-bold">
                精选经典卦象说明书直达
              </h2>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                点击任一卦即可进入六爻说明书工作台查看原书古卦图、《人间道》《地脉道》与世应纳甲
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('liuyao')}
              className="cursor-pointer text-xs font-semibold"
              style={{ color: 'var(--accent-cinnabar)' }}
            >
              查看全部 64 卦 →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {featuredHexagrams.map((h) => (
              <button
                key={h.number}
                type="button"
                onClick={() => onJumpToHexagram(h.number)}
                className="flex cursor-pointer items-center gap-3 rounded-xl p-3 text-left transition hover:opacity-90"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <HexagramGlyph lines={h.lines} size="sm" />
                <div className="min-w-0">
                  <div className="font-serif-cn truncate text-sm font-bold">
                    {h.name}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    第 {h.number} 卦 · {h.palaceLabel}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 全量源文献档案核实表（默认折叠为隐藏版，点击或开启顶部「溯源」可展开） */}
      <section className="wisdom-card overflow-hidden">
        <button
          type="button"
          onClick={() => setManifestOpen((v) => !v)}
          aria-expanded={manifestOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-2 px-5 py-3.5 text-left transition hover:opacity-90"
          style={{
            background: manifestOpen ? 'var(--bg-elevated)' : 'transparent',
            borderBottom: manifestOpen
              ? '1px solid var(--border-hairline)'
              : 'none',
          }}
        >
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
            <span className="font-serif-cn text-sm font-bold sm:text-base">
              文献档案与来源核查清单（已入库 {manifest.totals.documentsIncluded} 份原典）
            </span>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1 text-xs"
            style={{ color: 'var(--ink-muted)' }}
          >
            {manifestOpen ? '收起' : '展开查看'}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${manifestOpen ? 'rotate-180' : ''}`}
            />
          </span>
        </button>

        {manifestOpen && (
          <div className="p-5">
            {showSources && (
              <div
                className="font-mono-cn mb-3 text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                源路径：{manifest.sourceDirectory}
              </div>
            )}

            <div className="mb-2 text-[11px] sm:hidden" style={{ color: 'var(--ink-muted)' }}>
              ← 左右滑动查看完整文献核查清单 →
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-xs">
                <thead>
                  <tr
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <th className="px-3 py-2.5 text-left">文献文件</th>
                    <th className="px-3 py-2.5 text-left">体系分类</th>
                    <th className="px-3 py-2.5 text-right">页数 / 字数</th>
                    <th className="px-3 py-2.5 text-left">结构化提取成果</th>
                    <th className="px-3 py-2.5 text-left">对应交互模块</th>
                  </tr>
                </thead>
                <tbody>
                  {manifest.includedFiles.map((f) => (
                    <tr
                      key={f.file}
                      style={{ borderBottom: '1px solid var(--border-hairline)' }}
                    >
                      <td className="px-3 py-2.5 font-medium">{f.file}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className="rounded px-2 py-0.5 text-[11px]"
                          style={{
                            background:
                              f.category === '天纪'
                                ? 'var(--accent-gold-soft)'
                                : f.category === '人纪'
                                  ? 'var(--accent-jade-soft)'
                                  : 'var(--accent-indigo-soft)',
                            color:
                              f.category === '天纪'
                                ? 'var(--accent-gold)'
                                : f.category === '人纪'
                                  ? 'var(--accent-jade)'
                                  : 'var(--accent-indigo)',
                          }}
                        >
                          {f.category}
                        </span>
                      </td>
                      <td className="font-mono-cn px-3 py-2.5 text-right">
                        {f.pages ? `${f.pages} 页 / ` : ''}
                        {f.chars.toLocaleString()} 字
                      </td>
                      <td className="px-3 py-2.5" style={{ color: 'var(--ink-secondary)' }}>
                        {f.itemCountLabel}
                      </td>
                      <td className="px-3 py-2.5 font-medium">{f.moduleTarget}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {manifest.excludedFiles.length > 0 && (
              <div
                className="mt-4 rounded-xl p-3.5 text-xs leading-6"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px dashed var(--border-strong)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <strong style={{ color: 'var(--ink-primary)' }}>
                  已核查排除的非倪师无关文件（{manifest.excludedFiles.length} 个）：
                </strong>
                <ul className="mt-1 list-disc pl-5">
                  {manifest.excludedFiles.map((ex) => (
                    <li key={ex.file}>
                      <code className="font-mono-cn">{ex.file}</code> — {ex.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-xl p-3.5"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
      }}
    >
      <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        {label}
      </div>
      <div className="font-serif-cn mt-1 text-lg font-bold">{value}</div>
    </div>
  );
}
