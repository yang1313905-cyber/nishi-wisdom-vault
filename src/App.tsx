import { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Dices,
  Flame,
  Home,
  Moon,
  Search,
  Stethoscope,
  Sun,
} from 'lucide-react';
import { BaguaCompassModule } from './components/BaguaCompassModule';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { LiuyaoWorkbench } from './components/LiuyaoWorkbench';
import { OverviewHub, type AppSection } from './components/OverviewHub';
import {
  RenjiLibraryModule,
  type RenjiSubTab,
} from './components/RenjiLibraryModule';
import { TianjiWorkbench } from './components/TianjiWorkbench';
import { WuxingModule } from './components/WuxingModule';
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
];

export default function App() {
  const { data, error, loading } = useCoreWisdomData();
  const [section, setSection] = useState<AppSection>('overview');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [searchOpen, setSearchOpen] = useState(false);
  const [liuyaoTargetHex, setLiuyaoTargetHex] = useState<number | null>(null);
  const [renjiTarget, setRenjiTarget] = useState<{
    tab: RenjiSubTab;
    query: string;
    nonce: number;
  }>({ tab: 'shanghan', query: '', nonce: 0 });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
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

  const handleJumpToHexagram = (hexNumber: number) => {
    setLiuyaoTargetHex(hexNumber);
    setSection('liuyao');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (next: AppSection) => {
    setSection(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToRenji = (tab: RenjiSubTab, query: string) => {
    setRenjiTarget((prev) => ({ tab, query, nonce: prev.nonce + 1 }));
    setSection('renji');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="paper-bg min-h-screen">
      {/* 顶部常驻导航栏 */}
      <header
        className="sticky top-0 z-40 backdrop-blur-md"
        style={{
          background:
            theme === 'dark'
              ? 'rgba(14, 17, 20, 0.86)'
              : 'rgba(246, 242, 233, 0.88)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* 品牌印章 */}
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <span
              className="font-serif-cn flex h-9 w-9 items-center justify-center rounded-xl text-lg font-bold text-white"
              style={{ background: 'var(--accent-cinnabar)' }}
            >
              易
            </span>
            <div>
              <div className="font-serif-cn text-base font-bold leading-tight">
                倪师超级智慧库
              </div>
              <div
                className="text-[11px] leading-tight"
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

          {/* 右侧：全局搜索 + 主题切换 */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition hover:opacity-90"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink-secondary)',
              }}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">跨全库检索</span>
              <kbd
                className="font-mono-cn hidden rounded px-1.5 py-0.5 text-[10px] sm:inline"
                style={{ background: 'var(--bg-elevated)' }}
              >
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl p-2 transition hover:opacity-85"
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

        {/* 移动端/平板横向切换条 */}
        <div
          className="flex gap-1 overflow-x-auto px-4 pb-2.5 lg:hidden"
          style={{ scrollbarWidth: 'none' }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                style={{
                  background: active
                    ? 'var(--accent-cinnabar)'
                    : 'var(--bg-surface)',
                  color: active ? '#fff' : 'var(--ink-secondary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </header>

      {/* 主内容容器 */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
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
            {section === 'overview' && (
              <OverviewHub
                manifest={data.manifest}
                hexagrams={data.hexagrams}
                onNavigate={handleNavigate}
                onJumpToHexagram={handleJumpToHexagram}
                onOpenSearch={() => setSearchOpen(true)}
              />
            )}

            {section === 'bagua' && (
              <BaguaCompassModule
                baguaList={data.bagua}
                hexagrams={data.hexagrams}
                onJumpToLiuyao={handleJumpToHexagram}
              />
            )}

            {section === 'liuyao' && (
              <LiuyaoWorkbench
                key={liuyaoTargetHex ?? 'default'}
                baguaList={data.bagua}
                hexagrams={data.hexagrams}
                yaoLevelGuide={data.tianji.renjiandaoYaoLevelGuide}
                initialHexNumber={liuyaoTargetHex}
              />
            )}

            {section === 'wuxing' && (
              <WuxingModule wuxing={data.wuxing} baguaList={data.bagua} />
            )}

            {section === 'tianji' && (
              <TianjiWorkbench
                baguaList={data.bagua}
                hexagrams={data.hexagrams}
                tianji={data.tianji}
              />
            )}

            {section === 'renji' && (
              <RenjiLibraryModule
                key={`${renjiTarget.tab}-${renjiTarget.nonce}`}
                initialTab={renjiTarget.tab}
                initialQuery={renjiTarget.query}
              />
            )}
          </>
        )}
      </main>

      {/* 底部来源声明 */}
      <footer
        className="mt-10 py-6 text-center text-xs"
        style={{
          borderTop: '1px solid var(--border-hairline)',
          color: 'var(--ink-muted)',
        }}
      >
        倪海厦《天纪·人纪·地纪》交互式超级智慧库 · 全部典籍正文、卦图、排盘与医案均溯源至本地原始文献 · 仅供传统文化与中医典籍研习参考
      </footer>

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
