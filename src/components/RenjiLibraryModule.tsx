import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import './LibraryReader.css';
import {
  BookMarked,
  Compass,
  FileSearch,
  Leaf,
  MapPin,
  ScrollText,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import { useLazyJson } from '../hooks/useWisdomData';
import type {
  ClinicalDataset,
  JinguiDataset,
  NeijingDataset,
  ShanghanDataset,
  ShennongDataset,
} from '../types/wisdom';
import { SourceBadge } from './SourceBadge';

export type RenjiSubTab =
  | 'shanghan'
  | 'jingui'
  | 'shennong'
  | 'neijing'
  | 'yian'
  | 'genzhen'
  | 'diji';

interface RenjiLibraryModuleProps {
  initialTab?: RenjiSubTab;
  initialQuery?: string;
  jumpRequest?: {
    tab: RenjiSubTab;
    query: string;
    nonce: number;
    itemId?: string | number;
  };
}

const TASTES = ['全部', '甘', '苦', '辛', '酸', '咸', '淡', '涩'];
const GRADES = ['全部', '上经', '中经', '下经', '增补'] as const;

export function RenjiLibraryModule({
  initialTab = 'shanghan',
  initialQuery = '',
  jumpRequest,
}: RenjiLibraryModuleProps) {
  const { showSources } = useSourceVisibility();
  const [subTab, setSubTab] = useState<RenjiSubTab>(
    jumpRequest?.nonce ? jumpRequest.tab : initialTab,
  );
  const [query, setQuery] = useState(
    jumpRequest?.nonce ? jumpRequest.query : initialQuery,
  );

  const [pendingId, setPendingId] = useState('');
  const [hitLimit, setHitLimit] = useState(40);
  const [largeType, setLargeType] = useState(false);
  const [passage, setPassage] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!jumpRequest || jumpRequest.nonce === 0) return;
    setSubTab(jumpRequest.tab);
    setQuery(jumpRequest.query);
    setPendingId(String(jumpRequest.itemId ?? ''));
    setShowGeneralTheory(false);
    setNjOnlyOriginal(false);
    setShSection('全部');
    setSnGrade('全部');
    setSnTaste('全部');
    setSelectedHerbId('');
    setSelectedTag('全部');
    setPassage(null);
  }, [jumpRequest]);

  // 伤寒论状态
  const [shSection, setShSection] = useState<string>('全部');
  const [shLimit, setShLimit] = useState(30);

  // 金匮要略状态
  const [jgChapterId, setJgChapterId] = useState<string>('');

  // 神农本草经状态
  const [snGrade, setSnGrade] = useState<(typeof GRADES)[number]>('全部');
  const [snTaste, setSnTaste] = useState<string>('全部');
  const [selectedHerbId, setSelectedHerbId] = useState<string>('');
  const [showGeneralTheory, setShowGeneralTheory] = useState(false);

  // 黄帝内经状态
  const [njChapterId, setNjChapterId] = useState<string>('');
  const [njOnlyOriginal, setNjOnlyOriginal] = useState(false);

  // 医案状态
  const [selectedTag, setSelectedTag] = useState<string>('全部');
  const [caseLimit, setCaseLimit] = useState(24);

  // 地纪状态
  const [diaryId, setDiaryId] = useState('');

  const shanghan = useLazyJson<ShanghanDataset>(
    subTab === 'shanghan' ? '/data/shanghanlun.json' : null,
  );
  const jingui = useLazyJson<JinguiDataset>(
    subTab === 'jingui' ? '/data/jingui.json' : null,
  );
  const shennong = useLazyJson<ShennongDataset>(
    subTab === 'shennong' ? '/data/shennong.json' : null,
  );
  const neijing = useLazyJson<NeijingDataset>(
    subTab === 'neijing' ? '/data/neijing.json' : null,
  );
  const clinical = useLazyJson<ClinicalDataset>(
    subTab === 'yian' || subTab === 'genzhen' || subTab === 'diji'
      ? '/data/clinical.json'
      : null,
  );

  const q = query.trim();

  // 全局检索传入条目 ID，等对应文献加载完再进入原篇。无法解析时保留原查询。
  useEffect(() => {
    if (!pendingId) return;
    let target: string | undefined;
    switch (subTab) {
      case 'shanghan':
        if (!shanghan.data) return;
        target = shanghan.data.clauses.find(c => c.id === pendingId)?.id;
        break;
      case 'jingui': {
        if (!jingui.data) return;
        const chapter = jingui.data.chapters.find(c => c.entries.some(e => e.id === pendingId));
        if (chapter) {
          setJgChapterId(chapter.id);
          target = 'jingui-' + pendingId;
        }
        break;
      }
      case 'neijing': {
        if (!neijing.data) return;
        const chapter = neijing.data.chapters.find(c => c.id === pendingId);
        if (chapter) {
          setNjChapterId(chapter.id);
          const index = chapter.paragraphs.findIndex(p => p.text.includes(q));
          target = index >= 0 ? 'neijing-' + index : chapter.id;
        }
        break;
      }
      case 'diji':
        if (!clinical.data) return;
        target = clinical.data.dijiDiary.entries.find(entry => entry.id === pendingId)?.id;
        if (target) setDiaryId(target);
        break;
      case 'genzhen':
        if (!clinical.data) return;
        target = clinical.data.genzhen.sections.find(sec => sec.id === pendingId)?.id;
        break;
      case 'shennong':
        if (!shennong.data) return;
        target = shennong.data.herbs.find(h => h.id === pendingId)?.id;
        if (target) setSelectedHerbId(target);
        break;
      case 'yian':
        if (!clinical.data) return;
        target = clinical.data.yian.cases.find(c => c.id === pendingId)?.id;
        break;
    }
    if (target) {
      setPassage(target);
      setQuery('');
    }
    setPendingId('');
  }, [pendingId, q, subTab, shanghan.data, jingui.data, shennong.data, neijing.data, clinical.data]);

  useEffect(() => {
    setHitLimit(40);
    setShLimit(Math.max(30, (shanghan.data?.clauses.findIndex(c => c.id === passage) ?? -1) + 1));
    setCaseLimit(Math.max(24, (clinical.data?.yian.cases.findIndex(c => c.id === passage) ?? -1) + 1));
  }, [q, subTab, passage, shanghan.data, clinical.data]);

  useEffect(() => {
    if (!passage || q) return;
    const target = document.getElementById('folio-' + passage);
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [passage, q, shLimit, caseLimit]);

  const searchFormula = (formula: string) => {
    setQuery(formula);
    setPassage(null);
    searchRef.current?.focus({ preventScroll: true });
    searchRef.current?.scrollIntoView({ block: 'center' });
  };

  const resetFilters = () => {
    setQuery('');
    if (subTab === 'shanghan') setShSection('全部');
    if (subTab === 'shennong') {
      setSnGrade('全部');
      setSnTaste('全部');
    }
    if (subTab === 'yian') setSelectedTag('全部');
    searchRef.current?.focus();
  };

  // 伤寒筛选
  const filteredShanghan = useMemo(() => {
    if (!shanghan.data) return [];
    return shanghan.data.clauses.filter((c) => {
      if (shSection !== '全部' && c.section !== shSection) return false;
      if (!q) return true;
      return (
        c.title.includes(q) ||
        c.original.includes(q) ||
        c.commentary.includes(q) ||
        c.formulas.some((f) => f.includes(q))
      );
    });
  }, [shanghan.data, shSection, q]);

  // 金匮筛选
  const activeJinguiChapter = useMemo(() => {
    if (!jingui.data || jingui.data.chapters.length === 0) return null;
    if (jgChapterId) {
      return (
        jingui.data.chapters.find((c) => c.id === jgChapterId) ??
        jingui.data.chapters[0]
      );
    }
    return jingui.data.chapters[0];
  }, [jingui.data, jgChapterId]);

  const jinguiSearchHits = useMemo(() => {
    if (!jingui.data || !q) return [];
    const hits: Array<{
      chapterTitle: string;
      chapterId: string;
      entryId: string;
      heading: string;
      content: string;
      page: number;
    }> = [];
    for (const ch of jingui.data.chapters) {
      for (const e of ch.entries) {
        if (
          ch.title.includes(q) ||
          e.heading.includes(q) ||
          e.content.includes(q)
        ) {
          hits.push({
            chapterTitle: ch.title,
            chapterId: ch.id,
            entryId: e.id,
            heading: e.heading,
            content: e.content,
            page: e.page,
          });
        }
      }
    }
    return hits;
  }, [jingui.data, q]);

  // 神农筛选
  const filteredHerbs = useMemo(() => {
    if (!shennong.data) return [];
    return shennong.data.herbs.filter((h) => {
      if (snGrade !== '全部' && h.grade !== snGrade) return false;
      if (snTaste !== '全部' && !h.taste.includes(snTaste)) return false;
      if (!q) return true;
      return (
        h.name.includes(q) ||
        h.taste.some(taste => taste.includes(q)) ||
        h.nature.includes(q) ||
        h.originalText.includes(q) ||
        h.commentary.includes(q)
      );
    });
  }, [shennong.data, snGrade, snTaste, q]);

  const activeHerb = useMemo(() => {
    if (filteredHerbs.length === 0) return null;
    return (
      filteredHerbs.find((h) => h.id === selectedHerbId) ?? filteredHerbs[0]
    );
  }, [filteredHerbs, selectedHerbId]);

  // 黄帝内经
  const activeNeijingChapter = useMemo(() => {
    if (!neijing.data || neijing.data.chapters.length === 0) return null;
    if (njChapterId) {
      return (
        neijing.data.chapters.find((c) => c.id === njChapterId) ??
        neijing.data.chapters[0]
      );
    }
    return neijing.data.chapters[0];
  }, [neijing.data, njChapterId]);

  const neijingSearchHits = useMemo(() => {
    if (!neijing.data || !q) return [];
    const res: Array<{
      chapterId: string;
      chapterTitle: string;
      paragraphIndex: number;
      kind: string;
      text: string;
      page: number;
    }> = [];
    for (const ch of neijing.data.chapters) {
      for (const [paragraphIndex, p] of ch.paragraphs.entries()) {
        if (p.text.includes(q)) {
          res.push({
            chapterId: ch.id,
            chapterTitle: ch.title,
            paragraphIndex,
            kind: p.kind,
            text: p.text,
            page: p.page,
          });
        }
      }
    }
    return res;
  }, [neijing.data, q]);

  // 医案标签与筛选
  const caseTags = useMemo(() => {
    if (!clinical.data) return ['全部'];
    const counts = new Map<string, number>();
    for (const c of clinical.data.yian.cases) {
      for (const t of c.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    const top = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .map(([k]) => k);
    return ['全部', ...top];
  }, [clinical.data]);

  const filteredCases = useMemo(() => {
    if (!clinical.data) return [];
    return clinical.data.yian.cases.filter((c) => {
      if (selectedTag !== '全部' && !c.tags.includes(selectedTag)) return false;
      if (!q) return true;
      return (
        c.title.includes(q) ||
        c.date.includes(q) ||
        c.content.includes(q) ||
        c.formulas.some((f) => f.includes(q)) ||
        c.tags.some((t) => t.includes(q))
      );
    });
  }, [clinical.data, selectedTag, q]);

  const diary = clinical.data?.dijiDiary.entries.filter(entry =>
    !q || [entry.title, entry.location, entry.content].some(value => value.includes(q)),
  ) ?? [];
  const activeDiary = diary.find(entry => entry.id === diaryId) ?? diary[0];
  const followUps = clinical.data?.genzhen.sections.filter(section =>
    !q || section.title.includes(q) || section.content.includes(q),
  ) ?? [];

  const tabs: Array<{
    id: RenjiSubTab;
    label: string;
    sub: string;
    icon: typeof ScrollText;
  }> = [
    { id: 'shanghan', label: '伤寒论', sub: '六经辨证与条文', icon: ScrollText },
    { id: 'jingui', label: '金匮要略', sub: '杂病方证', icon: BookMarked },
    { id: 'shennong', label: '神农本草经', sub: '三品性味筛药', icon: Leaf },
    { id: 'neijing', label: '黄帝内经', sub: '经文/倪注对照', icon: FileSearch },
    { id: 'yian', label: '倪师医案', sub: '佛州临床实录', icon: Stethoscope },
    { id: 'genzhen', label: '跟诊实录', sub: '桃花岛经方心得', icon: Compass },
    { id: 'diji', label: '地纪日记', sub: '寻药访古纪行', icon: MapPin },
  ];

  const currentBook = tabs.find(book => book.id === subTab)!;
  const noResults = (
    <div className="folio-empty wisdom-card" role="status">
      <p>《{currentBook.label}》中没有符合条件的内容。</p>
      <button type="button" onClick={resetFilters}>清除搜索和筛选</button>
    </div>
  );
  const loadMore = (total: number) => total > hitLimit && (
    <button type="button" className="folio-more" onClick={() => setHitLimit(n => n + 40)}>
      加载更多（已显示 {hitLimit} / {total}）
    </button>
  );
  const chooseChapter = (id: string) => {
    if (subTab === 'jingui') setJgChapterId(id);
    else setNjChapterId(id);
    setPassage(null);
    articleRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="folio-reader renji-reader space-y-4" data-large={largeType}>
      <section className="wisdom-card folio-header">
        <div className="folio-intro">
          <div className="folio-identity">
            <span className="folio-seal" aria-hidden="true" />
            <div>
              <h1 className="font-serif-cn">人纪与临床库</h1>
              <p>经方典籍、临床实录与地纪纪行。仅供研读，请勿据此自行用药。</p>
            </div>
          </div>
          <button type="button" className="folio-tool" aria-pressed={largeType} onClick={() => setLargeType(v => !v)}>
            <span className="font-serif-cn text-lg">字</span> 大字阅读
          </button>
        </div>
        <nav className="folio-tabs renji-books" aria-label="选择典籍">
          {tabs.map(({ id, label, sub, icon: Icon }) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === subTab}
              onClick={() => { setSubTab(id); setPassage(null); setPendingId(''); }}
              title={sub}
            >
              <span className="font-serif-cn"><Icon size={16} />{label}</span>
              <small>{sub}</small>
            </button>
          ))}
        </nav>
        <div className="folio-search">
          <Search size={17} />
          <input
            ref={searchRef}
            type="text"
            inputMode="search"
            value={query}
            onChange={e => { setQuery(e.target.value); setPassage(null); setPendingId(''); }}
            onKeyDown={e => { if (e.key === 'Escape') setQuery(''); }}
            aria-label={`搜索《${currentBook.label}》`}
            placeholder={`在《${currentBook.label}》中搜索${subTab === 'diji' ? '地点或正文' : subTab === 'shennong' ? '药名、性味或正文' : '关键词'}`}
          />
          {query && <button type="button" aria-label="清空搜索" onClick={() => { setQuery(''); searchRef.current?.focus(); }}><X size={18} /></button>}
        </div>
      </section>

      {/* 1. 伤寒论 */}
      {subTab === 'shanghan' && (
        <div className="space-y-4">
          {shanghan.loading && <LoadingBox label="正在加载《伤寒论》全量条文..." />}
          {shanghan.error && <ErrorBox message={shanghan.error} />}
          {shanghan.data && (
            <>
              <div className="wisdom-card p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {['全部', ...shanghan.data.sections].map((sec) => (
                      <button
                        key={sec}
                        title={sec}
                        aria-pressed={shSection === sec}
                        type="button"
                        onClick={() => {
                          setShSection(sec);
                          setPassage(null);
                          setShLimit(30);
                        }}
                        className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition"
                        style={{
                          background:
                            shSection === sec
                              ? 'var(--accent-cinnabar)'
                              : 'var(--bg-elevated)',
                          color:
                            shSection === sec ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
                        }}
                      >
                        {sec === '全部' ? '全部' : sec.replace(/^辨/, '').replace('病脉证并治法', '')}
                      </button>
                    ))}
                  </div>
                  <SourceBadge source={shanghan.data.source} />
                </div>
                <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  匹配 <strong>{filteredShanghan.length}</strong> / {shanghan.data.clauses.length} 条
                </div>
              </div>

              <div className="space-y-3">
                {!filteredShanghan.length && noResults}
                {filteredShanghan.slice(0, shLimit).map((clause) => (
                  <article key={clause.id} tabIndex={-1} id={'folio-' + clause.id} data-located={passage === clause.id} className="wisdom-card folio-clause p-5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="seal-tag">{clause.section}</span>
                        <span
                          className="rounded px-2 py-0.5 text-xs font-medium"
                          style={{
                            background: 'var(--bg-elevated)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          第 {clause.clauseNumber} 条
                        </span>
                        {showSources && (
                          <span
                            className="font-mono-cn text-xs"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            第 {clause.page} 页
                          </span>
                        )}
                      </div>
                      {clause.formulas.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {clause.formulas.slice(0, 6).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => searchFormula(f)}
                              className="cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium"
                              style={{
                                background: 'var(--accent-gold-soft)',
                                color: 'var(--accent-gold)',
                              }}
                              title="点击按该经方检索"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <h3 className="font-serif-cn text-base font-bold leading-relaxed">
                      <Marked text={clause.original || clause.title} query={q} />
                    </h3>
                    {clause.commentary && (
                      <details className="folio-commentary" key={q} open={passage === clause.id || Boolean(q && clause.commentary.includes(q))}>
                        <summary>倪师解说</summary>
                        <p className="whitespace-pre-line"><Marked text={clause.commentary} query={q} /></p>
                      </details>
                    )}
                  </article>
                ))}
                {filteredShanghan.length > shLimit && (
                  <button
                    type="button"
                    onClick={() => setShLimit((n) => n + 40)}
                    className="w-full cursor-pointer rounded-xl py-3 text-sm font-medium"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    加载更多条文（剩余 {filteredShanghan.length - shLimit} 条）
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* 2. 金匮要略 */}
      {subTab === 'jingui' && (
        <div className="space-y-4">
          {jingui.loading && <LoadingBox label="正在加载《金匮要略》全量篇章..." />}
          {jingui.error && <ErrorBox message={jingui.error} />}
          {jingui.data && (
            <>
              {q ? (
                <div className="space-y-3">
                  <div className="wisdom-card flex items-center justify-between p-4 text-sm">
                    <span>
                      关键词「<strong>{q}</strong>」在《金匮要略》命中{' '}
                      <strong>{jinguiSearchHits.length}</strong> 条
                    </span>
                    <SourceBadge source={jingui.data.source} />
                  </div>
                  {!jinguiSearchHits.length && noResults}
                  {jinguiSearchHits.slice(0, hitLimit).map((hit, i) => (
                    <div key={i} className="wisdom-card p-5">
                      <div className="mb-1.5 flex items-center gap-2">
                        <button
                          type="button"
                          className="seal-tag"
                          title="在原篇中阅读"
                          onClick={() => {
                            setJgChapterId(hit.chapterId);
                            setPassage('jingui-' + hit.entryId);
                            setQuery('');
                          }}
                        >
                          <BookMarked size={14} />{hit.chapterTitle}
                        </button>
                        {showSources && (
                          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            第 {hit.page} 页
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif-cn text-base font-bold"><Marked text={hit.heading} query={q} /></h3>
                      <p
                        className="mt-2 whitespace-pre-line text-sm leading-7"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <Marked text={hit.content} query={q} />
                      </p>
                    </div>
                  ))}
                  {loadMore(jinguiSearchHits.length)}
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
                  {/* 手机端下拉选篇，直接阅读正文 */}
                  <div className="wisdom-card p-3 lg:hidden">
                    <label className="block text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      切换篇目（共 {jingui.data.chapters.length} 篇）
                      <select
                        value={activeJinguiChapter?.id ?? ''}
                        onChange={(e) => chooseChapter(e.target.value)}
                        className="mt-1.5 w-full rounded-xl px-3 py-2.5 text-base font-medium"
                        style={{
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border-strong)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        {jingui.data.chapters.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.title}{showSources && ` (P.${ch.pageStart})`}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <aside className="wisdom-card hidden max-h-[680px] overflow-y-auto p-3 lg:block">
                    <div className="mb-2 flex items-center justify-between px-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        共 {jingui.data.chapters.length} 篇
                      </span>
                      <SourceBadge label="金匮要略" />
                    </div>
                    <div className="space-y-1">
                      {jingui.data.chapters.map((ch) => {
                        const active = activeJinguiChapter?.id === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            aria-current={active ? "location" : undefined}
                            onClick={() => chooseChapter(ch.id)}
                            className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-xs leading-relaxed transition"
                            style={{
                              background: active ? 'var(--accent-jade-soft)' : 'transparent',
                              color: active ? 'var(--accent-jade)' : 'var(--ink-primary)',
                              fontWeight: active ? 600 : 400,
                            }}
                          >
                            {ch.title}
                            {showSources && <span className="ml-1.5 opacity-60">(P.{ch.pageStart})</span>}
                          </button>
                        );
                      })}
                    </div>
                  </aside>

                  {activeJinguiChapter && (
                    <div ref={articleRef} className="wisdom-card folio-chapter space-y-4 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-serif-cn text-xl font-bold">
                          {activeJinguiChapter.title}
                        </h2>
                        <SourceBadge
                          label={`倪注《金匮要略》第 ${activeJinguiChapter.pageStart}–${activeJinguiChapter.pageEnd} 页`}
                        />
                      </div>
                      {activeJinguiChapter.formulas.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            本篇经方：
                          </span>
                          {activeJinguiChapter.formulas.map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => searchFormula(f)}
                              className="cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium"
                              style={{
                                background: 'var(--accent-gold-soft)',
                                color: 'var(--accent-gold)',
                              }}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="space-y-4">
                        {activeJinguiChapter.entries.map((entry) => (
                          <div
                            key={entry.id}
                            id={'folio-jingui-' + entry.id}
                            tabIndex={-1}
                            data-located={passage === 'jingui-' + entry.id}
                            className="rounded-xl p-4"
                            style={{
                              background: 'var(--bg-elevated)',
                              border: '1px solid var(--border-hairline)',
                            }}
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-2">
                              <h3 className="font-serif-cn text-base font-bold">
                                {entry.heading}
                              </h3>
                              {showSources && <span className="font-mono-cn text-xs">P.{entry.page}</span>}
                            </div>
                            <p
                              className="whitespace-pre-line text-sm leading-7"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {entry.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 3. 神农本草经 */}
      {subTab === 'shennong' && (
        <div className="space-y-4">
          {shennong.loading && <LoadingBox label="正在加载《神农本草经》全量本草..." />}
          {shennong.error && <ErrorBox message={shennong.error} />}
          {shennong.data && (
            <>
              <div className="wisdom-card space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                      分经：
                    </span>
                    {GRADES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={snGrade === g}
                        onClick={() => setSnGrade(g)}
                        className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium"
                        style={{
                          background:
                            snGrade === g ? 'var(--accent-jade)' : 'var(--bg-elevated)',
                          color: snGrade === g ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-expanded={showGeneralTheory}
                      onClick={() => setShowGeneralTheory((v) => !v)}
                      className="cursor-pointer rounded-lg px-3 py-1 text-xs font-medium"
                      style={{
                        background: 'var(--accent-gold-soft)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      {showGeneralTheory ? '收起药性总义' : '查看《药性总义》原文'}
                    </button>
                    <SourceBadge source={shennong.data.source} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    药味：
                  </span>
                  {TASTES.map((taste) => (
                    <button
                      key={taste}
                      type="button"
                      aria-pressed={snTaste === taste}
                      onClick={() => setSnTaste(taste)}
                      className="cursor-pointer rounded-md px-2.5 py-1 text-xs"
                      style={{
                        background:
                          snTaste === taste
                            ? 'var(--accent-cinnabar)'
                            : 'var(--bg-elevated)',
                        color: snTaste === taste ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
                      }}
                    >
                      {taste}
                    </button>
                  ))}
                  <span className="ml-auto text-xs" style={{ color: 'var(--ink-muted)' }}>
                    匹配 {filteredHerbs.length} / {shennong.data.herbs.length} 味本草
                  </span>
                </div>

                {showGeneralTheory && shennong.data.generalTheory && (
                  <div
                    className="rounded-xl p-4 text-sm leading-7"
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <h3 className="font-serif-cn mb-2 text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                      第二章 · 药性总义
                    </h3>
                    <p className="whitespace-pre-line">{shennong.data.generalTheory}</p>
                  </div>
                )}
              </div>

              <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
                {/* 手机端快速选药下拉框 */}
                <div className="wisdom-card p-3 lg:hidden">
                  <label className="block text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    快速选药（当前 {filteredHerbs.length} 味）
                    <select disabled={!filteredHerbs.length}
                      value={activeHerb?.id ?? ''}
                      onChange={(e) => setSelectedHerbId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl px-3 py-2.5 text-base font-medium"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {filteredHerbs.map((herb) => (
                        <option key={herb.id} value={herb.id}>
                          {herb.name} · {herb.grade}
                          {herb.nature ? ` · ${herb.nature}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="wisdom-card hidden max-h-[640px] overflow-y-auto p-3 lg:block">
                  <div className="grid grid-cols-2 gap-1.5">
                    {filteredHerbs.map((herb) => {
                      const active = activeHerb?.id === herb.id;
                      return (
                        <button
                          key={herb.id}
                          type="button"
                          aria-current={active ? "location" : undefined}
                          onClick={() => setSelectedHerbId(herb.id)}
                          className="cursor-pointer rounded-lg px-2.5 py-2 text-left transition"
                          style={{
                            background: active
                              ? 'var(--accent-jade-soft)'
                              : 'var(--bg-elevated)',
                            border: active
                              ? '1px solid var(--accent-jade)'
                              : '1px solid transparent',
                          }}
                        >
                          <div className="font-serif-cn text-sm font-bold">
                            {herb.name}
                          </div>
                          <div
                            className="mt-0.5 truncate text-[11px]"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {herb.grade}
                            {herb.nature ? ` · ${herb.nature}` : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeHerb ? (
                  <div tabIndex={-1} id={'folio-' + activeHerb.id} data-located={passage === activeHerb.id} className="wisdom-card space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="seal-tag">{activeHerb.grade}</span>
                          {activeHerb.nature && (
                            <span
                              className="rounded-md px-2 py-0.5 text-xs font-medium"
                              style={{
                                background: 'var(--accent-jade-soft)',
                                color: 'var(--accent-jade)',
                              }}
                            >
                              药性：{activeHerb.nature}
                            </span>
                          )}
                          {activeHerb.taste.map((t) => (
                            <span
                              key={t}
                              className="rounded-md px-2 py-0.5 text-xs"
                              style={{
                                background: 'var(--accent-gold-soft)',
                                color: 'var(--accent-gold)',
                              }}
                            >
                              味{t}
                            </span>
                          ))}
                        </div>
                        <h2 className="font-serif-cn mt-2 text-2xl font-bold">
                          {activeHerb.indexLabel ? `${activeHerb.indexLabel}、` : ''}
                          {activeHerb.name}
                        </h2>
                      </div>
                      <SourceBadge
                        label={`倪注《神农本草经》第 ${activeHerb.page} 页`}
                      />
                    </div>

                    {activeHerb.originalText && (
                      <div
                        className="rounded-xl p-4"
                        style={{
                          background: 'var(--accent-indigo-soft)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        <div
                          className="mb-1 text-xs font-semibold"
                          style={{ color: 'var(--accent-indigo)' }}
                        >
                          本经原文
                        </div>
                        <p className="font-serif-cn whitespace-pre-line text-sm leading-7">
                          <Marked text={activeHerb.originalText} query={q} />
                        </p>
                      </div>
                    )}

                    {activeHerb.commentary && (
                      <div>
                        <div
                          className="mb-1.5 text-xs font-semibold"
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          倪师注解与临床心法
                        </div>
                        <p
                          className="whitespace-pre-line text-sm leading-7"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <Marked text={activeHerb.commentary} query={q} />
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  noResults
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. 黄帝内经 */}
      {subTab === 'neijing' && (
        <div className="space-y-4">
          {neijing.loading && <LoadingBox label="正在加载《黄帝内经》原文与倪注..." />}
          {neijing.error && <ErrorBox message={neijing.error} />}
          {neijing.data && (
            <>
              {q ? (
                <div className="space-y-3">
                  <div className="wisdom-card flex items-center justify-between p-4 text-sm">
                    <span>
                      关键词「<strong>{q}</strong>」在《黄帝内经》命中{' '}
                      <strong>{neijingSearchHits.length}</strong> 段
                    </span>
                    <SourceBadge source={neijing.data.source} />
                  </div>
                  {!neijingSearchHits.length && noResults}
                  {neijingSearchHits.slice(0, hitLimit).map((hit, idx) => (
                    <div key={idx} className="wisdom-card p-4">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setNjChapterId(hit.chapterId);
                            setNjOnlyOriginal(false);
                            setPassage('neijing-' + hit.paragraphIndex);
                            setQuery('');
                          }}
                          className="seal-tag cursor-pointer"
                        >
                          {hit.chapterTitle}
                        </button>
                        <span className="font-mono-cn text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {hit.kind === 'original' ? '经文原文' : hit.kind === 'heading' ? '篇名' : '倪师解说'}{showSources && ` · P.${hit.page}`}
                        </span>
                      </div>
                      <p
                        className={`text-sm leading-7 ${hit.kind === 'original' ? 'font-serif-cn font-medium' : ''}`}
                        style={{
                          color:
                            hit.kind === 'original'
                              ? 'var(--accent-indigo)'
                              : 'var(--ink-secondary)',
                        }}
                      >
                        <Marked text={hit.text} query={q} />
                      </p>
                    </div>
                  ))}
                  {loadMore(neijingSearchHits.length)}
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
                  {/* 手机端下拉选篇 + 仅看经文开关 */}
                  <div className="wisdom-card space-y-2 p-3 lg:hidden">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        切换篇目（共 {neijing.data.chapters.length} 篇）
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                        <input
                          type="checkbox"
                          checked={njOnlyOriginal}
                          onChange={(e) => setNjOnlyOriginal(e.target.checked)}
                        />
                        仅看经文
                      </label>
                    </div>
                    <select
                      value={activeNeijingChapter?.id ?? ''}
                      aria-label="切换内经篇目"
                      onChange={(e) => chooseChapter(e.target.value)}
                      className="w-full rounded-xl px-3 py-2.5 text-base font-medium"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {neijing.data.chapters.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <aside className="wisdom-card hidden max-h-[680px] overflow-y-auto p-3 lg:block">
                    <div className="mb-2 flex items-center justify-between px-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        共 {neijing.data.chapters.length} 篇
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1 text-xs">
                        <input
                          type="checkbox"
                          checked={njOnlyOriginal}
                          onChange={(e) => setNjOnlyOriginal(e.target.checked)}
                        />
                        仅看经文
                      </label>
                    </div>
                    <div className="space-y-1">
                      {neijing.data.chapters.map((ch) => {
                        const active = activeNeijingChapter?.id === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            aria-current={active ? "location" : undefined}
                            onClick={() => chooseChapter(ch.id)}
                            className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-xs leading-relaxed transition"
                            style={{
                              background: active
                                ? 'var(--accent-indigo-soft)'
                                : 'transparent',
                              color: active
                                ? 'var(--accent-indigo)'
                                : 'var(--ink-primary)',
                              fontWeight: active ? 600 : 400,
                            }}
                          >
                            {ch.title}
                          </button>
                        );
                      })}
                    </div>
                  </aside>

                  {activeNeijingChapter && (
                    <div ref={articleRef} tabIndex={-1} id={'folio-' + activeNeijingChapter.id} data-located={passage === activeNeijingChapter.id} className="wisdom-card folio-chapter space-y-4 p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-serif-cn text-xl font-bold">
                          {activeNeijingChapter.title}
                        </h2>
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded-md px-2 py-0.5 text-xs"
                            style={{
                              background: 'var(--accent-indigo-soft)',
                              color: 'var(--accent-indigo)',
                            }}
                          >
                            靛蓝字：内经原文
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 text-xs"
                            style={{
                              background: 'var(--bg-elevated)',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            墨色字：倪师白话解
                          </span>
                          <SourceBadge
                            label={`P.${activeNeijingChapter.pageStart}–${activeNeijingChapter.pageEnd}`}
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        {activeNeijingChapter.paragraphs
                          .map((p, i) => (njOnlyOriginal && p.kind !== 'original') ? null : (
                            <p
                              key={i}
                              id={'folio-neijing-' + i}
                              tabIndex={-1}
                              data-located={passage === 'neijing-' + i}
                              className={
                                p.kind === 'original'
                                  ? 'font-serif-cn rounded-xl px-4 py-3 text-[15px] leading-8 font-medium'
                                  : p.kind === 'heading'
                                    ? 'font-serif-cn pt-2 text-lg font-bold'
                                    : 'px-2 text-sm leading-8'
                              }
                              style={
                                p.kind === 'original'
                                  ? {
                                      background: 'var(--accent-indigo-soft)',
                                      color: 'var(--accent-indigo)',
                                      borderLeft: '3px solid var(--accent-indigo)',
                                    }
                                  : { color: 'var(--ink-secondary)' }
                              }
                            >
                              {p.text}
                            </p>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 5. 倪师医案 */}
      {subTab === 'yian' && (
        <div className="space-y-4">
          {clinical.loading && <LoadingBox label="正在加载《倪海厦先生医案》..." />}
          {clinical.error && <ErrorBox message={clinical.error} />}
          {clinical.data && (
            <>
              <div className="wisdom-card p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {caseTags.map((tag) => (
                      <button
                        key={tag}
                        aria-pressed={selectedTag === tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setPassage(null);
                          setCaseLimit(24);
                        }}
                        className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium"
                        style={{
                          background:
                            selectedTag === tag
                              ? 'var(--accent-cinnabar)'
                              : 'var(--bg-elevated)',
                          color:
                            selectedTag === tag ? 'var(--ink-on-accent)' : 'var(--ink-secondary)',
                        }}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <SourceBadge source={clinical.data.yian.source} />
                </div>
                <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  共匹配 {filteredCases.length} / {clinical.data.yian.cases.length} 则临床医案实录
                </div>
              </div>

              {!filteredCases.length && noResults}
              <div className="grid gap-4 md:grid-cols-2">
                {filteredCases.slice(0, caseLimit).map((item) => (
                  <article key={item.id} tabIndex={-1} id={'folio-' + item.id} data-located={passage === item.id} className="wisdom-card flex flex-col p-5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="seal-tag">{item.date || '临床医案'}</span>
                      {showSources && (
                        <span className="font-mono-cn text-xs" style={{ color: 'var(--ink-muted)' }}>
                          第 {item.page} 页
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif-cn text-base font-bold leading-snug">
                      <Marked text={item.title} query={q} />
                    </h3>
                    {(item.tags.length > 0 || item.formulas.length > 0) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded px-2 py-0.5 text-[11px]"
                            style={{
                              background: 'var(--accent-jade-soft)',
                              color: 'var(--accent-jade)',
                            }}
                          >
                            {t}
                          </span>
                        ))}
                        {item.formulas.slice(0, 5).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => searchFormula(f)}
                            className="cursor-pointer rounded px-2 py-0.5 text-[11px]"
                            style={{
                              background: 'var(--accent-gold-soft)',
                              color: 'var(--accent-gold)',
                            }}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                    <p
                      className="mt-3 flex-1 whitespace-pre-line text-sm leading-7"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      <Marked text={item.content} query={q} />
                    </p>
                  </article>
                ))}
              </div>
              {filteredCases.length > caseLimit && (
                <button
                  type="button"
                  onClick={() => setCaseLimit((n) => n + 24)}
                  className="w-full cursor-pointer rounded-xl py-3 text-sm font-medium"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  展开更多医案（剩余 {filteredCases.length - caseLimit} 则）
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* 6. 传统中医跟诊过程 */}
      {subTab === 'genzhen' && (
        <div className="space-y-4">
          {clinical.loading && <LoadingBox label="正在加载《传统中医跟诊过程》..." />}
          {clinical.error && <ErrorBox message={clinical.error} />}
          {clinical.data && (
            <>
              <div className="wisdom-card flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <h2 className="font-serif-cn text-lg font-bold">
                    桃花岛跟诊实录与经方临床心得
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    匹配 {followUps.length} / {clinical.data.genzhen.sections.length} 个主题段落
                  </p>
                </div>
                <SourceBadge source={clinical.data.genzhen.source} />
              </div>
              <div className="space-y-3">
                {!followUps.length && noResults}
                {followUps.map((sec) => (
                    <article key={sec.id} id={'folio-' + sec.id} tabIndex={-1} data-located={passage === sec.id} className="wisdom-card p-5">
                      <h3 className="font-serif-cn text-base font-bold"><Marked text={sec.title} query={q} /></h3>
                      <p
                        className="mt-2.5 whitespace-pre-line text-sm leading-7"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <Marked text={sec.content} query={q} />
                      </p>
                    </article>
                  ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* 7. 地纪日记 0-7 */}
      {subTab === 'diji' && (
        <div className="space-y-4">
          {clinical.loading && <LoadingBox label="正在加载《倪海厦地纪日记 0–7》..." />}
          {clinical.error && <ErrorBox message={clinical.error} />}
          {clinical.data && !diary.length && noResults}
          {clinical.data && diary.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
              {/* 手机端横向滚动选篇 */}
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:hidden">
                {diary.map(entry => {
                  const active = activeDiary?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDiaryId(entry.id)}
                      className="shrink-0 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
                      style={{
                        background: active
                          ? 'var(--accent-gold)'
                          : 'var(--bg-surface)',
                        color: active ? 'var(--ink-on-accent)' : 'var(--ink-primary)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      {entry.location || '前言'}
                    </button>
                  );
                })}
              </div>

              <aside className="wisdom-card hidden space-y-1.5 p-3 lg:block">
                <div className="mb-2 px-2">
                  <SourceBadge source={clinical.data.dijiDiary.source} />
                </div>
                {diary.map(entry => {
                  const active = activeDiary?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDiaryId(entry.id)}
                      className="w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition"
                      style={{
                        background: active
                          ? 'var(--accent-gold-soft)'
                          : 'transparent',
                        border: active
                          ? '1px solid var(--accent-gold)'
                          : '1px solid transparent',
                      }}
                    >
                      <div className="font-serif-cn text-sm font-bold">
                        {entry.title}
                      </div>
                      {entry.location && (
                        <div
                          className="mt-0.5 text-xs"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          地点：{entry.location}
                        </div>
                      )}
                    </button>
                  );
                })}
              </aside>
              {activeDiary && (
                <article id={'folio-' + activeDiary.id} tabIndex={-1} data-located={passage === activeDiary.id} className="wisdom-card space-y-3 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif-cn text-xl font-bold">
                      {activeDiary.title}
                    </h2>
                    {activeDiary.location && (
                      <span className="seal-tag">
                        {activeDiary.location}
                      </span>
                    )}
                  </div>
                  <p
                    className="whitespace-pre-line text-sm leading-8"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    <Marked text={activeDiary.content} query={q} />
                  </p>
                </article>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Marked({ text, query }: { text: string; query: string }) {
  if (!query || !text.includes(query)) return text;
  return text.split(query).map((part, index) => (
    <Fragment key={index}>{index > 0 && <mark>{query}</mark>}{part}</Fragment>
  ));
}

function LoadingBox({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="wisdom-card p-10 text-center text-sm"
      style={{ color: 'var(--ink-muted)' }}
    >
      {label}
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl p-5 text-sm"
      style={{
        background: 'var(--accent-cinnabar-soft)',
        color: 'var(--accent-cinnabar)',
        border: '1px solid var(--accent-cinnabar)',
      }}
    >
      {message}
    </div>
  );
}
