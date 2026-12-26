import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Compass, Search, X } from 'lucide-react';
import { loadClinical, loadJingui, loadNeijing, loadShanghan, loadShennong } from '../hooks/useWisdomData';
import { searchVault, type Books, type SearchHit } from '../engine/vaultSearch';
import type { BaguaItem, Hexagram64, TianjiDataset, TrigramKey } from '../types/wisdom';
import type { RenjiSubTab } from './RenjiLibraryModule';
import './GlobalSearch.css';

interface GlobalSearchModalProps {
  initialQuery: string;
  onClose: () => void;
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  tianji: TianjiDataset;
  onJumpToHexagram: (num: number) => void;
  onJumpToBagua: (key: TrigramKey) => void;
  onJumpToStar: (name: string) => void;
  onJumpToRenji: (tab: RenjiSubTab, query: string, id: string) => void;
}

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q || !text.includes(q)) return text;
  return text.split(q).map((part, i) => (
    <Fragment key={i}>{i > 0 && <mark>{q}</mark>}{part}</Fragment>
  ));
}

export function GlobalSearchModal({
  initialQuery, onClose, baguaList, hexagrams, tianji, onJumpToHexagram,
  onJumpToBagua, onJumpToStar, onJumpToRenji,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [books, setBooks] = useState<Books>();
  const [category, setCategory] = useState('');
  const [selection, setSelection] = useState('');
  const [limit, setLimit] = useState(30);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const q = query.trim();
  const matches = useMemo(() => searchVault(q, baguaList, hexagrams, tianji, books),
    [q, baguaList, hexagrams, tianji, books]);
  const categories = useMemo(() => [...new Set(matches.map(hit => hit.category))], [matches]);
  const hits = category ? matches.filter(hit => hit.category === category) : matches;
  const active = Math.max(0, hits.findIndex(hit => hit.key === selection));

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    input.current?.focus();
    return () => el.close();
  }, []);

  useEffect(() => {
    if (!q || books) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const data = await Promise.all([
        loadShanghan().catch(() => null), loadJingui().catch(() => null),
        loadShennong().catch(() => null), loadNeijing().catch(() => null),
        loadClinical().catch(() => null),
      ]);
      if (!cancelled) setBooks(data);
    }, 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, books]);

  useEffect(() => {
    if (selection) document.getElementById('hit-' + active)?.scrollIntoView({block: 'nearest'});
  }, [selection, active]);

  function changeQuery(value: string) {
    setQuery(value);
    chooseCategory('');
  }

  function chooseCategory(name: string) {
    setCategory(name);
    setSelection('');
    setLimit(30);
    results.current?.scrollTo(0, 0);
    input.current?.focus();
  }

  function choose({destination: dest}: SearchHit) {
    dialog.current?.close();
    onClose();
    switch (dest.tab) {
      case 'bagua': return onJumpToBagua(dest.key);
      case 'liuyao': return onJumpToHexagram(dest.number);
      case 'tianji': return onJumpToStar(dest.name);
      default: return onJumpToRenji(dest.tab, q, dest.id);
    }
  }

  const visibleCount = Math.max(limit, active + 1);
  return (
    <dialog className="lookup" ref={dialog} onCancel={onClose} aria-label="检索倪师原典"
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="lookup-frame">
        <div className="lookup-bar">
          <Search size={21} />
          <input ref={input} value={query} role="combobox" aria-label="检索关键词"
            aria-expanded={!!hits.length} aria-controls="lookup-options" autoComplete="off"
            aria-activedescendant={hits.length ? 'hit-' + active : undefined}
            placeholder="搜索卦名、方剂、本草、医案…"
            onChange={e => changeQuery(e.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing || !hits.length) return;
              if (event.key === 'Enter') {
                event.preventDefault();
                choose(hits[active]);
              } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                const delta = event.key === 'ArrowDown' ? 1 : -1;
                const next = Math.max(0, Math.min(hits.length - 1, active + delta));
                setSelection(hits[next].key);
              }
            }} />
          {query && <button onClick={() => changeQuery('')}>清空</button>}
          <button aria-label="关闭搜索" onClick={onClose}><X size={19} /></button>
        </div>
        {categories.length > 1 && (
          <div className="lookup-categories" role="group" aria-label="按来源筛选">
            {['', ...categories].map(name => (
              <button key={name} aria-pressed={name === category} onClick={() => chooseCategory(name)}>
                {name || '全部'}
              </button>
            ))}
          </div>
        )}
        <div className="lookup-body" ref={results}>
          {!q ? (
            <div className="lookup-hints">
              <strong className="font-serif-cn">检索倪师原典</strong>
              <p>可输入关键词，或用 1 至 64 的卦序直达卦象。</p>
              {['地天泰', '水雷屯', '桂枝汤', '人参', '小柴胡汤', '紫微', '五行', '阴阳'].map(term =>
                <button key={term} onClick={() => changeQuery(term)}>{term}</button>)}
            </div>
          ) : (
            <>
              <div role="status" className="lookup-count">
                {!books ? '正在检索医典和地纪…' : hits.length ? '找到 ' + hits.length + ' 条相关内容' : '当前未找到匹配内容，试试更短的关键词。'}
                {books?.includes(null) && <button onClick={() => setBooks(undefined)}>部分文献载入失败，点击重试</button>}
              </div>
              <div role="listbox" id="lookup-options" aria-label="检索结果">
                {hits.slice(0, visibleCount).map((hit, i) => (
                  <button key={hit.key} role="option" id={'hit-' + i} aria-selected={active === i}
                    tabIndex={-1} className="lookup-hit" onClick={() => choose(hit)}>
                    {hit.category.includes('卦') ? <Compass size={17} /> : <BookOpen size={17} />}
                    <span>
                      <span className="lookup-title"><small>{hit.category}</small>
                        <strong className="font-serif-cn"><Highlight text={hit.title} q={q} /></strong>
                      </span>
                      <span className="lookup-snippet"><Highlight text={hit.snippet} q={q} /></span>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </div>
              {hits.length > visibleCount && <button className="lookup-more" onClick={() => setLimit(visibleCount + 30)}>查看更多结果</button>}
            </>
          )}
        </div>
        <div className="lookup-footer">↑ ↓ 选择　　回车打开　　Esc 关闭</div>
      </div>
    </dialog>
  );
}
