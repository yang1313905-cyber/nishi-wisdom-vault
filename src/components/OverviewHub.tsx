import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, Search } from 'lucide-react';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import type { BaguaItem, CorpusManifest, Hexagram64, TrigramKey } from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { TaijiDial } from './TaijiDial';

export type AppSection = 'overview' | 'bagua' | 'liuyao' | 'wuxing' | 'tianji' | 'renji' | 'gaiming';

interface OverviewHubProps {
  manifest: CorpusManifest;
  bagua: BaguaItem[];
  hexagrams: Hexagram64[];
  onNavigate: (section: AppSection) => void;
  onJumpToHexagram: (hexNumber: number) => void;
  onJumpToBagua: (key: TrigramKey) => void;
  onOpenSearch: (keyword?: string) => void;
}

const portals = [
  ['bagua', '八卦罗盘', '先后天方位与重卦组合'],
  ['liuyao', '六爻起卦', '铜钱摇卦与动爻解读'],
  ['wuxing', '五行生克', '生克关系与干支对照'],
  ['tianji', '天纪推演', '阳宅九宫与紫微星曜'],
  ['renji', '人纪医典', '经方本草与临床医案'],
] as const;
const moduleLabels: Record<string, string> = {
  hexagrams64: '六十四卦', bagua: '八卦罗盘', wuxing: '五行生克', tianji: '天纪推演',
  shanghanlun: '伤寒论', jingui: '金匮要略', shennong: '神农本草经', neijing: '黄帝内经', clinical: '临床与地纪',
};
const featured = [1, 2, 3, 11, 12, 29, 30, 59, 63, 64];

export function OverviewHub({ manifest, bagua, hexagrams, onNavigate, onJumpToHexagram, onJumpToBagua, onOpenSearch }: OverviewHubProps) {
  const { showSources } = useSourceVisibility();
  const [manifestOpen, setManifestOpen] = useState(showSources);
  const [allHexagrams, setAllHexagrams] = useState(false);
  const archive = useRef<HTMLElement>(null);
  const { totals } = manifest;
  useEffect(() => { setManifestOpen(showSources); }, [showSources]);

  const featuredHexagrams = allHexagrams ? hexagrams : hexagrams.filter(h => featured.includes(h.number));
  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <filter id="ink-on-dark" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -2 -2 -2 5.75 0" />
          </filter>
        </defs>
      </svg>
      <section className="landscape">
        <div className="site-width landscape-inner">
          <div className="intro">
            <div className="dynasties font-serif-cn"><i />天纪<span>·</span>人纪<span>·</span>地纪<i /></div>
            <h1>倪师超级智慧库<span aria-hidden="true" className="name-seal font-serif-cn">研习</span></h1>
            <p>汇集 {totals.documentsIncluded} 份倪海厦先生文献，研习易理与中医。</p>
          </div>
          <TaijiDial bagua={bagua} onChoose={onJumpToBagua} onOpen={() => onNavigate('bagua')} />
          <div className="home-search">
            <button className="search-entry" aria-haspopup="dialog" onClick={() => onOpenSearch()}>
              <Search size={21} strokeWidth={1.8} />
              <span>搜索卦象、方剂、本草、医案…</span>
              <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
            </button>
            <div className="quick-search">
              <span>常用</span>
              {['乾为天', '阴阳', '桂枝汤', '人参', '紫微'].map(keyword =>
                <button key={keyword} onClick={() => onOpenSearch(keyword)}>{keyword}</button>)}
            </div>
          </div>
        </div>
      </section>

      <div className="site-width library-home">
        <section>
          <div className="shelf-heading">
            <h2 className="font-serif-cn">研习入口</h2>
            <button onClick={() => {
              setManifestOpen(true);
              requestAnimationFrame(() => {
                archive.current?.focus({ preventScroll: true });
                archive.current?.scrollIntoView({ block: 'start' });
              });
            }}><BookOpen size={16} />原典目录 <ArrowRight size={15} /></button>
          </div>
          <div className="portals">
            {portals.map(([id, name, caption], i) => (
              <button key={id} onClick={() => onNavigate(id)} className="portal">
                <span aria-hidden="true" className="portal-number font-serif-cn">{'壹贰叁肆伍'[i]}</span>
                <span aria-hidden="true" className="ink-figure" />
                <span className="portal-title font-serif-cn">{name}</span>
                <span className="portal-caption">{caption}</span>
                <ArrowUpRight className="portal-arrow" size={17} strokeWidth={1.65} />
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="shelf-heading">
            <h2 className="font-serif-cn">卦象速查</h2>
            <button aria-expanded={allHexagrams} onClick={() => setAllHexagrams(value => !value)}>
              {allHexagrams ? '收起卦表' : '全部 ' + totals.hexagrams + ' 卦'}<ChevronDown size={16} />
            </button>
          </div>
          <div className="gua-index">
            {featuredHexagrams.map(h => (
              <button key={h.number} onClick={() => onJumpToHexagram(h.number)}>
                <HexagramGlyph lines={h.lines} size="sm" />
                <span><strong className="font-serif-cn">{h.name}</strong><small>第 {h.number} 卦 · {h.palaceLabel}</small></span>
              </button>
            ))}
          </div>
        </section>

        <section ref={archive} tabIndex={-1} className="wisdom-card archive">
          <button onClick={() => setManifestOpen(value => !value)} aria-expanded={manifestOpen} className="archive-toggle">
            <span className="ink-figure" aria-hidden="true" />
            <span>
              <strong className="font-serif-cn">原典目录</strong>
              <small>收录 {totals.documentsIncluded} 份文献 · {totals.hexagramImages} 幅卦图 · {totals.shanghanClauses} 条伤寒条文 · {totals.shennongHerbs} 味本草 · {totals.neijingChapters} 篇内经 · {totals.clinicalCases} 则医案</small>
            </span>
            <ChevronDown size={20} />
          </button>
          {manifestOpen && (
            <div className="archive-list">
              {manifest.includedFiles.map(file => (
                <div key={file.file}>
                  <span>{file.category}</span>
                  <strong>{file.file}</strong>
                  <small>{file.pages ? file.pages + ' 页 · ' : ''}{file.chars.toLocaleString()} 字</small>
                  <span>{file.itemCountLabel}</span>
                  {showSources && <small>{file.moduleTarget.split(', ').map(key => moduleLabels[key] ?? key).join(' · ')}</small>}
                </div>
              ))}
              {manifest.excludedFiles.length > 0 && <details>
                <summary>未收录文件（{manifest.excludedFiles.length}）</summary>
                {manifest.excludedFiles.map(f => <p key={f.file}>{f.file}　{f.reason}</p>)}
              </details>}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
