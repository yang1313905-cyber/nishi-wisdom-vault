import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookMarked, BookOpen, Compass, House, LibraryBig, Moon, Orbit, RefreshCw,
  ScrollText, Search, Sun, Waypoints,
} from 'lucide-react';
import { OverviewHub, type AppSection } from './components/OverviewHub';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import type { RenjiSubTab } from './components/RenjiLibraryModule';
import { SourceVisibilityProvider, useSourceVisibility } from './hooks/useSourceVisibility';
import { useCoreWisdomData } from './hooks/useWisdomData';
import type { TrigramKey } from './types/wisdom';

const BaguaCompassModule = lazy(() => import('./components/BaguaCompassModule').then(m => ({ default: m.BaguaCompassModule })));
const LiuyaoWorkbench = lazy(() => import('./components/LiuyaoWorkbench').then(m => ({ default: m.LiuyaoWorkbench })));
const WuxingModule = lazy(() => import('./components/WuxingModule').then(m => ({ default: m.WuxingModule })));
const TianjiWorkbench = lazy(() => import('./components/TianjiWorkbench').then(m => ({ default: m.TianjiWorkbench })));
const RenjiLibraryModule = lazy(() => import('./components/RenjiLibraryModule').then(m => ({ default: m.RenjiLibraryModule })));
const GaimingVaultModule = lazy(() => import('./components/GaimingVaultModule').then(m => ({ default: m.GaimingVaultModule })));

const NAV_ITEMS: Array<{ id: AppSection; label: string; short: string; icon: typeof Compass }> = [
  { id: 'overview', label: '总览', short: '总览', icon: House },
  { id: 'bagua', label: '八卦罗盘', short: '八卦', icon: Compass },
  { id: 'liuyao', label: '六爻起卦', short: '六爻', icon: ScrollText },
  { id: 'wuxing', label: '五行生克', short: '五行', icon: Waypoints },
  { id: 'tianji', label: '天纪推演', short: '天纪', icon: Orbit },
  { id: 'renji', label: '人纪医典', short: '人纪', icon: BookOpen },
  { id: 'gaiming', label: '改命实录', short: '改命', icon: LibraryBig },
];

function currentSection(): AppSection {
  return NAV_ITEMS.find(item => item.id === window.location.hash.slice(1))?.id ?? 'overview';
}

function LoadState({ failed = false }: { failed?: boolean }) {
  return (
    <div role={failed ? 'alert' : 'status'} className="load-state">
      <img width="42" height="42" src="./favicon.svg" alt="" />
      {failed ? <>暂时无法载入内容
        <button onClick={() => location.reload()} className="inline-flex items-center gap-1">
          <RefreshCw size={15} /> 刷新重试
        </button></> : '正在载入…'}
    </div>
  );
}

class SectionBoundary extends Component<{children: ReactNode}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <LoadState failed /> : this.props.children;
  }
}

export default function App() {
  return <SourceVisibilityProvider><AppShell /></SourceVisibilityProvider>;
}

function AppShell() {
  const { data, error, loading } = useCoreWisdomData();
  const { showSources, toggleSources } = useSourceVisibility();
  const [section, setSection] = useState(currentSection);
  const [visited, setVisited] = useState(() => new Set([section]));
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [search, setSearch] = useState<string | null>(null);
  const [baguaJump, setBaguaJump] = useState<{key: TrigramKey; nonce: number} | null>(null);
  const [liuyaoJump, setLiuyaoJump] = useState<{hexNumber: number; nonce: number} | null>(null);
  const [starJump, setStarJump] = useState<{name: string; nonce: number} | null>(null);
  const [renjiTarget, setRenjiTarget] = useState<{
    tab: RenjiSubTab; query: string; nonce: number; itemId?: string | number;
  }>({ tab: 'shanghan', query: '', nonce: 0 });
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101e1e' : '#f8f7f1');
    try { localStorage.setItem('nishi-theme', theme); } catch { /* Session-only theme. */ }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.isComposing) {
        e.preventDefault();
        setSearch(value => value === null ? '' : null);
      }
    };
    const onHashChange = () => {
      setSearch(null);
      main.current?.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close());
      const next = currentSection();
      setVisited(prev => prev.has(next) ? prev : new Set(prev).add(next));
      setSection(next);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    const title = NAV_ITEMS.find(item => item.id === section)?.label;
    document.title = section === 'overview' ? '倪师超级智慧库 · 天纪 · 人纪 · 地纪' : title + ' · 倪师超级智慧库';
  }, [section]);

  function navigate(next: AppSection) {
    if (section !== next) {
      history.pushState(null, '', '#' + next);
      setVisited(prev => prev.has(next) ? prev : new Set(prev).add(next));
      setSection(next);
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }
  function jumpToBagua(key: TrigramKey) {
    setBaguaJump(prev => ({ key, nonce: (prev?.nonce ?? 0) + 1 }));
    navigate('bagua');
  }
  function jumpToHexagram(hexNumber: number) {
    setLiuyaoJump(prev => ({ hexNumber, nonce: (prev?.nonce ?? 0) + 1 }));
    navigate('liuyao');
  }
  function jumpToStar(name: string) {
    setStarJump(prev => ({ name, nonce: (prev?.nonce ?? 0) + 1 }));
    navigate('tianji');
  }
  function jumpToRenji(tab: RenjiSubTab, query: string, itemId?: string | number) {
    setRenjiTarget(prev => ({ tab, query, itemId, nonce: prev.nonce + 1 }));
    navigate('renji');
  }

  const modules = data && {
    overview: <OverviewHub manifest={data.manifest} bagua={data.bagua} hexagrams={data.hexagrams}
      onNavigate={navigate} onJumpToHexagram={jumpToHexagram} onJumpToBagua={jumpToBagua}
      onOpenSearch={(keyword = '') => setSearch(keyword)} />,
    bagua: <BaguaCompassModule baguaList={data.bagua} hexagrams={data.hexagrams}
      jumpRequest={baguaJump} onJumpToLiuyao={jumpToHexagram} />,
    liuyao: <LiuyaoWorkbench baguaList={data.bagua} hexagrams={data.hexagrams}
      yaoLevelGuide={data.tianji.renjiandaoYaoLevelGuide} jumpRequest={liuyaoJump} />,
    wuxing: <WuxingModule wuxing={data.wuxing} baguaList={data.bagua} />,
    tianji: <TianjiWorkbench baguaList={data.bagua} hexagrams={data.hexagrams}
      tianji={data.tianji} starRequest={starJump} />,
    renji: <RenjiLibraryModule jumpRequest={renjiTarget} />,
    gaiming: <GaimingVaultModule />,
  };

  const nav = (compact: boolean) => NAV_ITEMS.map(({ id, label, short, icon: Icon }) => (
    <a key={id} href={'#' + id} aria-label={label} aria-current={section === id ? 'page' : undefined}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(id);
      }}>
      {compact ? <><Icon size={19} strokeWidth={1.7} />{short}</> : label}
    </a>
  ));

  return (
    <div className="paper-bg min-h-screen">
      <header className="masthead safe-pt">
        <div className="site-width masthead-inner">
          <button className="wordmark font-serif-cn" onClick={() => navigate('overview')} aria-label="倪师超级智慧库，返回总览">
            <img src="./favicon.svg" width="39" height="39" alt="" />倪师超级智慧库
          </button>
          <nav aria-label="主导航" className="desktop-nav">{nav(false)}</nav>
          <div className="mast-tools">
            <button title="检索原典 (⌘/Ctrl K)" onClick={() => setSearch('')} aria-label="跨全库检索"><Search /></button>
            <button onClick={toggleSources} aria-pressed={showSources} aria-label="切换原典来源标注显示"
              title={showSources ? '隐藏原典出处和页码' : '显示原典出处和页码'}>
              <BookMarked /><span>溯源</span>
            </button>
            <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="切换主题" title={theme === 'light' ? '切换至夜间' : '切换至日间'}>
              {theme === 'light' ? <Moon /> : <Sun />}
            </button>
          </div>
        </div>
      </header>

      <main ref={main} tabIndex={-1} className="outline-none">
        {(loading || error) && <LoadState failed={!!error} />}
        {modules && [...visited].map(id => (
          <div key={id} hidden={section !== id} className={id === 'overview' ? 'home' : 'workspace site-width'}>
            <SectionBoundary>
              <Suspense fallback={<LoadState />}>{modules[id]}</Suspense>
            </SectionBoundary>
          </div>
        ))}
      </main>

      <footer className="site-footer site-width">
        <span className="font-serif-cn">倪师超级智慧库</span>
        <span>仅供传统文化与中医典籍研习参考</span>
        {showSources && <span>已显示原典出处与页码</span>}
      </footer>
      <nav aria-label="主模块导航" className="mobile-nav safe-pb">{nav(true)}</nav>
      {data && search !== null && <GlobalSearchModal initialQuery={search} onClose={() => setSearch(null)}
        baguaList={data.bagua} hexagrams={data.hexagrams} tianji={data.tianji}
        onJumpToHexagram={jumpToHexagram} onJumpToBagua={jumpToBagua} onJumpToStar={jumpToStar}
        onJumpToRenji={jumpToRenji} />}
    </div>
  );
}
