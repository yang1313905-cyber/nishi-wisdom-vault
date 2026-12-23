import { useEffect, useState } from 'react';
import { BookOpen, Compass, Search, Stethoscope, X } from 'lucide-react';
import {
  loadClinical,
  loadJingui,
  loadNeijing,
  loadShanghan,
  loadShennong,
} from '../hooks/useWisdomData';
import type { BaguaItem, Hexagram64, TianjiDataset } from '../types/wisdom';
import type { AppSection } from './OverviewHub';
import type { RenjiSubTab } from './RenjiLibraryModule';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  tianji: TianjiDataset;
  onJumpToHexagram: (num: number) => void;
  onJumpToSection: (section: AppSection) => void;
  onJumpToRenji: (tab: RenjiSubTab, query: string) => void;
}

interface SearchHit {
  id: string;
  category: string;
  title: string;
  snippet: string;
  action: () => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  baguaList,
  hexagrams,
  tianji,
  onJumpToHexagram,
  onJumpToSection,
  onJumpToRenji,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searchingDeep, setSearchingDeep] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q) {
      setHits([]);
      return;
    }

    let cancelled = false;
    const quick: SearchHit[] = [];

    // 1. 八卦
    for (const b of baguaList) {
      if (
        b.name.includes(q) ||
        b.nature.includes(q) ||
        b.xingwuText.includes(q) ||
        b.houtian.familyRole.includes(q)
      ) {
        quick.push({
          id: `bg-${b.key}`,
          category: '八卦 · 天机道',
          title: `${b.symbol} ${b.name}卦（${b.nature} · ${b.houtian.familyRole}）`,
          snippet: b.xingwuText.slice(0, 90),
          action: () => {
            onJumpToSection('bagua');
            onClose();
          },
        });
      }
    }

    // 2. 六十四卦（人间道 + 地脉道）
    for (const h of hexagrams) {
      if (
        h.name.includes(q) ||
        h.shortName.includes(q) ||
        h.renjiandao.fullText.includes(q) ||
        h.dimaidao.fullText.includes(q)
      ) {
        const idxRj = h.renjiandao.fullText.indexOf(q);
        const idxDm = h.dimaidao.fullText.indexOf(q);
        const snippet =
          idxRj >= 0
            ? `【人间道】${h.renjiandao.fullText.slice(Math.max(0, idxRj - 15), idxRj + 75)}`
            : idxDm >= 0
              ? `【地脉道】${h.dimaidao.fullText.slice(Math.max(0, idxDm - 15), idxDm + 75)}`
              : h.renjiandao.keXiang || h.dimaidao.summary.slice(0, 80);

        quick.push({
          id: `hex-${h.number}`,
          category: '六十四卦 · 人间道/地脉道',
          title: `${h.unicode} 第 ${h.number} 卦 · ${h.name}`,
          snippet,
          action: () => {
            onJumpToHexagram(h.number);
            onClose();
          },
        });
        if (quick.length >= 16) break;
      }
    }

    // 3. 紫微/面相笔记
    for (const st of tianji.ziweiNotes.stars) {
      if (st.name.includes(q) || st.traits.includes(q)) {
        quick.push({
          id: `star-${st.name}`,
          category: '紫微星曜 · 听课笔记',
          title: st.name,
          snippet: st.traits.slice(0, 90),
          action: () => {
            onJumpToSection('tianji');
            onClose();
          },
        });
      }
    }

    setHits(quick);

    // 异步跨人纪 5 部典籍与临床实录深度检索
    if (q.length >= 2) {
      setSearchingDeep(true);
      const timer = setTimeout(async () => {
        try {
          const [sh, jg, sn, nj, cl] = await Promise.all([
            loadShanghan().catch(() => null),
            loadJingui().catch(() => null),
            loadShennong().catch(() => null),
            loadNeijing().catch(() => null),
            loadClinical().catch(() => null),
          ]);
          if (cancelled) return;

          const deep: SearchHit[] = [...quick];

          if (sh) {
            for (const c of sh.clauses) {
              if (c.original.includes(q) || c.commentary.includes(q) || c.formulas.some((f) => f.includes(q))) {
                deep.push({
                  id: `sh-${c.id}`,
                  category: `伤寒论 · ${c.section}`,
                  title: c.original.slice(0, 55) || c.title,
                  snippet: c.commentary.slice(0, 90),
                  action: () => {
                    onJumpToRenji('shanghan', q);
                    onClose();
                  },
                });
                if (deep.filter((d) => d.id.startsWith('sh-')).length >= 6) break;
              }
            }
          }

          if (sn) {
            for (const h of sn.herbs) {
              if (h.name.includes(q) || h.originalText.includes(q) || h.commentary.includes(q)) {
                deep.push({
                  id: `sn-${h.id}`,
                  category: `神农本草经 · ${h.grade}`,
                  title: `${h.name}（${h.nature || h.taste.join('')}）`,
                  snippet: (h.originalText || h.commentary).slice(0, 90),
                  action: () => {
                    onJumpToRenji('shennong', h.name);
                    onClose();
                  },
                });
                if (deep.filter((d) => d.id.startsWith('sn-')).length >= 6) break;
              }
            }
          }

          if (jg) {
            for (const ch of jg.chapters) {
              for (const e of ch.entries) {
                if (e.heading.includes(q) || e.content.includes(q)) {
                  deep.push({
                    id: `jg-${e.id}`,
                    category: `金匮要略 · ${ch.title}`,
                    title: e.heading,
                    snippet: e.content.slice(0, 90),
                    action: () => {
                      onJumpToRenji('jingui', q);
                      onClose();
                    },
                  });
                  break;
                }
              }
              if (deep.filter((d) => d.id.startsWith('jg-')).length >= 5) break;
            }
          }

          if (nj) {
            for (const ch of nj.chapters) {
              const p = ch.paragraphs.find((item) => item.text.includes(q));
              if (p) {
                deep.push({
                  id: `nj-${ch.id}`,
                  category: `黄帝内经 · ${ch.title}`,
                  title: ch.title,
                  snippet: p.text.slice(0, 90),
                  action: () => {
                    onJumpToRenji('neijing', q);
                    onClose();
                  },
                });
                if (deep.filter((d) => d.id.startsWith('nj-')).length >= 5) break;
              }
            }
          }

          if (cl) {
            for (const item of cl.yian.cases) {
              if (item.title.includes(q) || item.content.includes(q)) {
                deep.push({
                  id: `ya-${item.id}`,
                  category: `倪师医案 · ${item.date}`,
                  title: item.title,
                  snippet: item.content.slice(0, 90),
                  action: () => {
                    onJumpToRenji('yian', q);
                    onClose();
                  },
                });
                if (deep.filter((d) => d.id.startsWith('ya-')).length >= 5) break;
              }
            }
          }

          if (!cancelled) {
            setHits(deep);
            setSearchingDeep(false);
          }
        } catch {
          if (!cancelled) setSearchingDeep(false);
        }
      }, 180);

      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    } else {
      setSearchingDeep(false);
    }

    return () => {
      cancelled = true;
    };
  }, [
    open,
    query,
    baguaList,
    hexagrams,
    tianji,
    onJumpToHexagram,
    onJumpToSection,
    onJumpToRenji,
    onClose,
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-3 pt-4 backdrop-blur-xs sm:px-4 sm:pt-16"
      onClick={onClose}
    >
      <div
        className="wisdom-card w-full max-w-2xl overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2.5 px-3.5 py-3 sm:gap-3 sm:px-4 sm:py-3.5"
          style={{ borderBottom: '1px solid var(--border-hairline)' }}
        >
          <Search className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-cinnabar)' }} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜卦名、方剂、症状、本草、星曜..."
            className="w-full bg-transparent text-base outline-none sm:text-sm"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:opacity-75"
            aria-label="关闭搜索"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[76dvh] overflow-y-auto p-3 sm:max-h-[65vh]">
          {!query.trim() ? (
            <div className="space-y-3 p-4 text-xs" style={{ color: 'var(--ink-muted)' }}>
              <div>试试输入热门关键词立即跨典籍检索：</div>
              <div className="flex flex-wrap gap-2">
                {['地天泰', '水雷屯', '桂枝汤', '附子', '小柴胡汤', '紫微', '五行', '舌癌'].map(
                  (kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setQuery(kw)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 font-medium"
                      style={{
                        background: 'var(--bg-elevated)',
                        color: 'var(--ink-primary)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      {kw}
                    </button>
                  ),
                )}
              </div>
            </div>
          ) : hits.length === 0 && !searchingDeep ? (
            <div className="p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              未在 11 份文献中检索到「{query}」
            </div>
          ) : (
            <div className="space-y-1.5">
              {searchingDeep && (
                <div className="px-2 py-1 text-xs" style={{ color: 'var(--accent-gold)' }}>
                  正在深度检索《伤寒论》《金匮》《神农本草经》《黄帝内经》《医案》...
                </div>
              )}
              {hits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={hit.action}
                  className="flex w-full cursor-pointer items-start gap-3 rounded-xl p-3 text-left transition hover:opacity-90"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <span className="mt-0.5 shrink-0" style={{ color: 'var(--accent-gold)' }}>
                    {hit.category.includes('卦') ? (
                      <Compass className="h-4 w-4" />
                    ) : hit.category.includes('伤寒') ||
                      hit.category.includes('金匮') ||
                      hit.category.includes('医案') ? (
                      <Stethoscope className="h-4 w-4" />
                    ) : (
                      <BookOpen className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          background: 'var(--bg-surface)',
                          color: 'var(--accent-cinnabar)',
                        }}
                      >
                        {hit.category}
                      </span>
                      <span className="font-serif-cn truncate text-sm font-bold">
                        {hit.title}
                      </span>
                    </div>
                    <p
                      className="mt-1 line-clamp-2 text-xs leading-5"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {hit.snippet}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
