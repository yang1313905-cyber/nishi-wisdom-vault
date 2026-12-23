import { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Compass,
  Dices,
  Flame,
  Home,
  Moon,
  Search,
  Sparkles,
  Stethoscope,
  Sun,
} from 'lucide-react';
import { BaguaCompassModule } from './components/BaguaCompassModule';
import { GaimingVaultModule } from './components/GaimingVaultModule';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { LiuyaoWorkbench } from './components/LiuyaoWorkbench';
import { OverviewHub, type AppSection } from './components/OverviewHub';
import {
  RenjiLibraryModule,
  type RenjiSubTab,
} from './components/RenjiLibraryModule';
import { TianjiWorkbench } from './components/TianjiWorkbench';
import { WuxingModule } from './components/WuxingModule';
import {
  SourceVisibilityProvider,
  useSourceVisibility,
} from './hooks/useSourceVisibility';
import { useCoreWisdomData } from './hooks/useWisdomData';

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: typeof Compass;
}> = [
  { id: 'overview', label: '智慧库总览', shortLabel: '总览', icon: BookOpen },
  { id: 'bagua', label: '八卦大罗盘', shortLabel: '八卦', icon: Compass },
  { id: 'liuyao', label: '六爻起卦查解', shortLabel: '六爻', icon: Dices },
  { id: 'wuxing', label: '五行与先后天', shortLabel: '五行', icon: Flame },
  { id: 'tianji', label: '天纪算演台', shortLabel: '天纪', icon: Home },
  { id: 'renji', label: '人纪与临床库', shortLabel: '人纪', icon: Stethoscope },
  { id: 'gaiming', label: '改命实录', shortLabel: '改命', icon: Sparkles },
];

export default function App() {
  return (
    <SourceVisibilityProvider>
      <AppShell />
    </SourceVisibilityProvider>
  );
}

function AppShell() {
  const { data, error, loading } = useCoreWisdomData();
  const { showSources, toggleSources } = useSourceVisibility();
  const [section, setSection] = useState<AppSection>('overview');
  const [visitedSections, setVisitedSections] = useState<Set<AppSection>>(
    () => new Set<AppSection>(['overview']),
  );
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [searchOpen, setSearchOpen] = useState(false);
  const [liuyaoJump, setLiuyaoJump] = useState<{
    hexNumber: number;
    nonce: number;
  } | null>(null);
  const [renjiTarget, setRenjiTarget] = useState<{
    tab: RenjiSubTab;
    query: string;
    nonce: number;
  }>({ tab: 'shanghan', query: '', nonce: 0 });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0e1114' : '#f6f2e9');
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const markVisited = (target: AppSection) => {
    setVisitedSections((prev) => {
      if (prev.has(target)) return prev;
      const next = new Set(prev);
      next.add(target);
      return next;
    });
  };

  const handleJumpToHexagram = (hexNumber: number) => {
    setLiuyaoJump((prev) => ({ hexNumber, nonce: (prev?.nonce ?? 0) + 1 }));
    markVisited('liuyao');
    setSection('liuyao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (next: AppSection) => {
    markVisited(next);
    setSection(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToRenji = (tab: RenjiSubTab, query: string) => {
    setRenjiTarget((prev) => ({ tab, query, nonce: prev.nonce + 1 }));
    markVisited('renji');
    setSection('renji');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="paper-bg min-h-screen">
      {/* 顶部常驻导航栏（手机端精简单行，主导航固定在底部方便单手拇指操作） */}
      <header
        className="safe-pt sticky top-0 z-40 backdrop-blur-md"
        style={{
          background:
            theme === 'dark'
              ? 'rgba(14, 17, 20, 0.9)'
              : 'rgba(246, 242, 233, 0.92)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          {/* 品牌印章 */}
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="flex min-w-0 cursor-pointer items-center gap-2 text-left sm:gap-2.5"
          >
            <span
              className="font-serif-cn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white sm:h-9 sm:w-9 sm:text-lg"
              style={{ background: 'var(--accent-cinnabar)' }}
            >
              易
            </span>
            <div className="min-w-0">
              <div className="font-serif-cn truncate text-sm font-bold leading-tight sm:text-base">
                倪师超级智慧库
              </div>
              <div
                className="truncate text-[10px] leading-tight sm:text-[11px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                天纪 · 人纪 · 地纪交互原典
              </div>
            </div>
          </button>

          {/* 桌面主导航 */}
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
                  style={{
                    background: active ? 'var(--accent-cinnabar)' : 'transparent',
                    color: active ? '#fff' : 'var(--ink-secondary)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* 右侧：全局搜索 + 来源溯源开关 + 主题切换 */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition hover:opacity-90 sm:gap-2 sm:px-3"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink-secondary)',
              }}
              aria-label="跨全库检索"
            >
              <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="text-xs sm:inline">检索</span>
              <kbd
                className="font-mono-cn hidden rounded px-1.5 py-0.5 text-[10px] sm:inline"
                style={{ background: 'var(--bg-elevated)' }}
              >
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleSources}
              aria-pressed={showSources}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition hover:opacity-90"
              style={{
                background: showSources
                  ? 'var(--accent-gold-soft)'
                  : 'var(--bg-surface)',
                border: showSources
                  ? '1px solid var(--accent-gold)'
                  : '1px solid var(--border-strong)',
                color: showSources
                  ? 'var(--accent-gold)'
                  : 'var(--ink-muted)',
              }}
              title={
                showSources
                  ? '隐藏原典页码与来源标注（当前已显示）'
                  : '显示原典页码与来源标注（当前已隐藏）'
              }
              aria-label="切换原典来源标注显示"
            >
              <BookMarked className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">
                {showSources ? '溯源开' : '溯源'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition hover:opacity-85"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
              title={theme === 'light' ? '切换玄夜星盘主题' : '切换明昼宣纸主题'}
              aria-label="切换主题"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* 主内容容器 */}
      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 sm:py-6">
        {loading && (
          <div className="wisdom-card flex flex-col items-center justify-center py-24 text-center">
            <div className="font-serif-cn text-xl font-bold">
              正在载入倪师文献超级智慧库...
            </div>
            <p className="mt-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
              正在读取八卦、六十四卦、五行与天机道结构化原典数据
            </p>
          </div>
        )}

        {error && (
          <div
            className="rounded-2xl p-6 text-sm"
            style={{
              background: 'var(--accent-cinnabar-soft)',
              border: '1px solid var(--accent-cinnabar)',
              color: 'var(--accent-cinnabar)',
            }}
          >
            <strong>数据载入失败：</strong>
            {error}
          </div>
        )}

        {data && (
          <>
            <div className={section === 'overview' ? 'block' : 'hidden'}>
              <OverviewHub
                manifest={data.manifest}
                hexagrams={data.hexagrams}
                onNavigate={handleNavigate}
                onJumpToHexagram={handleJumpToHexagram}
                onOpenSearch={() => setSearchOpen(true)}
              />
            </div>

            {visitedSections.has('bagua') && (
              <div className={section === 'bagua' ? 'block' : 'hidden'}>
                <BaguaCompassModule
                  baguaList={data.bagua}
                  hexagrams={data.hexagrams}
                  onJumpToLiuyao={handleJumpToHexagram}
                />
              </div>
            )}

            {visitedSections.has('liuyao') && (
              <div className={section === 'liuyao' ? 'block' : 'hidden'}>
                <LiuyaoWorkbench
                  baguaList={data.bagua}
                  hexagrams={data.hexagrams}
                  yaoLevelGuide={data.tianji.renjiandaoYaoLevelGuide}
                  jumpRequest={liuyaoJump}
                />
              </div>
            )}

            {visitedSections.has('wuxing') && (
              <div className={section === 'wuxing' ? 'block' : 'hidden'}>
                <WuxingModule wuxing={data.wuxing} baguaList={data.bagua} />
              </div>
            )}

            {visitedSections.has('tianji') && (
              <div className={section === 'tianji' ? 'block' : 'hidden'}>
                <TianjiWorkbench
                  baguaList={data.bagua}
                  hexagrams={data.hexagrams}
                  tianji={data.tianji}
                />
              </div>
            )}

            {visitedSections.has('renji') && (
              <div className={section === 'renji' ? 'block' : 'hidden'}>
                <RenjiLibraryModule jumpRequest={renjiTarget} />
              </div>
            )}

            {visitedSections.has('gaiming') && (
              <div className={section === 'gaiming' ? 'block' : 'hidden'}>
                <GaimingVaultModule />
              </div>
            )}
          </>
        )}
      </main>

      {/* 底部精简页脚（手机端留出底部导航栏安全距离） */}
      <footer
        className="mt-8 px-4 pt-5 pb-24 text-center text-[11px] leading-relaxed sm:mt-10 sm:text-xs lg:py-6"
        style={{
          borderTop: '1px solid var(--border-hairline)',
          color: 'var(--ink-muted)',
        }}
      >
        <span>倪海厦《天纪 · 人纪 · 地纪》超级智慧库 · 仅供传统文化与中医典籍研习参考</span>
        {showSources && (
          <span className="ml-2">
            （已开启原典出处与页码标注，可在顶部「溯源」按钮随时隐藏）
          </span>
        )}
      </footer>

      {/* 手机/平板底部固定单手导航栏 */}
      <nav
        className="safe-pb fixed right-0 bottom-0 left-0 z-40 grid grid-cols-7 backdrop-blur-md lg:hidden"
        style={{
          background:
            theme === 'dark'
              ? 'rgba(14, 17, 20, 0.94)'
              : 'rgba(255, 253, 248, 0.95)',
          borderTop: '1px solid var(--border-strong)',
          boxShadow: '0 -4px 18px rgba(0, 0, 0, 0.06)',
        }}
        aria-label="主模块导航"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className="flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 pt-1.5 pb-1 transition"
              style={{
                color: active ? 'var(--accent-cinnabar)' : 'var(--ink-secondary)',
              }}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className="flex h-7 w-10 items-center justify-center rounded-full transition"
                style={{
                  background: active ? 'var(--accent-cinnabar-soft)' : 'transparent',
                }}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="text-[10px] font-semibold leading-none">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {data && (
        <GlobalSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          baguaList={data.bagua}
          hexagrams={data.hexagrams}
          tianji={data.tianji}
          onJumpToHexagram={handleJumpToHexagram}
          onJumpToSection={handleNavigate}
          onJumpToRenji={handleJumpToRenji}
        />
      )}
    </div>
  );
}
