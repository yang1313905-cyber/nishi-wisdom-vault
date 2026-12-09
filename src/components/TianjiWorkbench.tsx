import { useMemo, useState } from 'react';
import {
  Calculator,
  Compass,
  Eye,
  Home,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  computeYangzhaiHexagram,
  getYangzhaiAllDirectionsForPerson,
} from '../engine/ichingEngine';
import {
  BRANCHES,
  STEMS,
  computeTuimingChart,
  type TuimingInput,
} from '../engine/tuimingEngine';
import {
  inferBirthHoursByFeatures,
  lookupMingShenPalace,
} from '../engine/ziweiEngine';
import type {
  BaguaItem,
  Hexagram64,
  TianjiDataset,
  TrigramKey,
} from '../types/wisdom';
import { HexagramGlyph } from './HexagramGlyph';
import { HexagramManualCard } from './HexagramManualCard';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import { SourceBadge } from './SourceBadge';

interface TianjiWorkbenchProps {
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  tianji: TianjiDataset;
}

type TianjiTool = 'yangzhai' | 'tuiming' | 'ziwei';

// 后天八卦九宫布局（传统上南下北左东右西）
const JIUGONG_GRID: Array<TrigramKey | 'center'> = [
  'xun',
  'li',
  'kun',
  'zhen',
  'center',
  'dui',
  'gen',
  'kan',
  'qian',
];

// 生成合法的六十甲子列表供下拉选择，杜绝非法干支组合
const SIXTY_JIAZI: string[] = Array.from({ length: 60 }, (_, i) => {
  return `${STEMS[i % 10]}${BRANCHES[i % 12]}`;
});

// 紫微十二宫逆排名称（与《天纪听课笔记》p.1 及《天机道》一致）
const TWELVE_PALACE_ORDER = [
  '命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫',
  '迁移宫', '仆役宫', '官禄宫', '田宅宫', '福德宫', '父母宫',
] as const;

// 紫微十二宫标准外框布局（4×4 外圈，中间 2×2 为中宫信息区）
const ZIWEI_GRID_CELLS: Array<string | null> = [
  '巳', '午', '未', '申',
  '辰', null, null, '酉',
  '卯', null, null, '戌',
  '寅', '丑', '子', '亥',
];

export function TianjiWorkbench({
  baguaList,
  hexagrams,
  tianji,
}: TianjiWorkbenchProps) {
  const { showSources } = useSourceVisibility();
  const [tool, setTool] = useState<TianjiTool>('yangzhai');

  // === 1. 阳宅排卦器状态 ===
  const [personKey, setPersonKey] = useState<TrigramKey>('kun'); // 默认母亲
  const [dirKey, setDirKey] = useState<TrigramKey>('qian'); // 默认西北 → 地天泰

  // === 2. 易经推命演算器状态（默认《天机道》p.53 经典原例）===
  const [tmInput, setTmInput] = useState<TuimingInput>({
    yearPillar: '甲午',
    monthPillar: '丙寅',
    dayPillar: '戊子',
    hourPillar: '乙卯',
    gender: 'male',
    yuan: 'middle',
    solarTermHalf: 'yang',
  });
  const [tmFocusHex, setTmFocusHex] = useState<'xiantian' | 'houtian'>('xiantian');

  // === 3. 紫微与面相状态 ===
  const [hairWhorl, setHairWhorl] = useState<'' | 'center_left' | 'right' | 'double'>('center_left');
  const [sleepPosture, setSleepPosture] = useState<'' | 'face_up' | 'side' | 'face_down'>('face_up');
  const [lunarMonth, setLunarMonth] = useState(1);
  const [birthBranch, setBirthBranch] = useState('子');
  const [noteSearch, setNoteSearch] = useState('');

  const baguaMap = useMemo(
    () => new Map(baguaList.map((b) => [b.key, b])),
    [baguaList],
  );
  const hexByNum = useMemo(
    () => new Map(hexagrams.map((h) => [h.number, h])),
    [hexagrams],
  );

  // 阳宅结果
  const yangzhaiAllDirs = useMemo(
    () => getYangzhaiAllDirectionsForPerson(personKey),
    [personKey],
  );
  const yangzhaiDirMap = useMemo(
    () => new Map(yangzhaiAllDirs.map((d) => [d.directionTrigram, d])),
    [yangzhaiAllDirs],
  );
  const yangzhaiCore = useMemo(
    () => computeYangzhaiHexagram(personKey, dirKey),
    [personKey, dirKey],
  );
  const yangzhaiHex = hexByNum.get(yangzhaiCore.number) ?? null;

  // 易经推命结果
  const tuimingRes = useMemo(() => {
    try {
      return { data: computeTuimingChart(tmInput), error: null as string | null };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }, [tmInput]);

  // 紫微结果
  const birthHourRes = useMemo(
    () =>
      inferBirthHoursByFeatures({
        hairWhorl: hairWhorl || undefined,
        sleepPosture: sleepPosture || undefined,
      }),
    [hairWhorl, sleepPosture],
  );

  const mingShenRes = useMemo(
    () => lookupMingShenPalace(lunarMonth, birthBranch),
    [lunarMonth, birthBranch],
  );

  const palaceInfoByBranch = useMemo(
    () =>
      new Map(tianji.ziweiNotes.twelvePalaces.map((p) => [p.branch, p])),
    [tianji.ziweiNotes.twelvePalaces],
  );

  const nq = noteSearch.trim();
  const filteredStars = useMemo(() => {
    if (!nq) return tianji.ziweiNotes.stars;
    return tianji.ziweiNotes.stars.filter(
      (s) => s.name.includes(nq) || s.group.includes(nq) || s.traits.includes(nq),
    );
  }, [tianji.ziweiNotes.stars, nq]);

  const filteredPatterns = useMemo(() => {
    if (!nq) return tianji.ziweiNotes.patterns;
    return tianji.ziweiNotes.patterns.filter(
      (p) => p.name.includes(nq) || p.condition.includes(nq) || p.meaning.includes(nq),
    );
  }, [tianji.ziweiNotes.patterns, nq]);

  const filteredFace = useMemo(() => {
    if (!nq) return tianji.ziweiNotes.faceAndQi;
    return tianji.ziweiNotes.faceAndQi.filter(
      (f) => f.topic.includes(nq) || f.content.includes(nq),
    );
  }, [tianji.ziweiNotes.faceAndQi, nq]);

  return (
    <div className="space-y-6">
      {/* 顶部工具切换器 */}
      <div className="wisdom-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif-cn text-2xl font-bold">
                天纪实战算演工作台
              </h1>
              <SourceBadge label="《地脉道》·《天机道》·《天纪听课笔记》" />
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              将倪师《天纪》三大实战体系转化为可执行引擎：<strong>阳宅九宫人位排卦</strong>、<strong>《天机道》易经推命先/后天卦演算</strong>、<strong>紫微定生时/安命身宫与面相气色速查</strong>。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'yangzhai', label: '① 阳宅地脉排卦器', icon: Home },
                { id: 'tuiming', label: '② 易经推命先后天卦', icon: Calculator },
                { id: 'ziwei', label: '③ 紫微命身宫与面相', icon: Eye },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTool(t.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
                  style={{
                    background: active
                      ? 'var(--accent-cinnabar)'
                      : 'var(--bg-elevated)',
                    color: active ? '#fff' : 'var(--ink-primary)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ==================== 工具 1：阳宅地脉九宫排卦器 ==================== */}
      {tool === 'yangzhai' && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
            {/* 左侧：选定家庭成员（上卦） */}
            <div className="wisdom-card space-y-4 p-5">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-serif-cn text-lg font-bold">
                    第一步：选择居住者名分（上卦）
                  </h2>
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  依据《地脉道》原书法则：<strong>名（人物身份）为上卦，位（卧室后天方位）为下卦</strong>。例如母亲（坤）居西北父位（乾）得「地天泰」大吉。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {baguaList.map((b) => {
                  const active = personKey === b.key;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setPersonKey(b.key)}
                      className="cursor-pointer rounded-xl p-3 text-left transition"
                      style={{
                        background: active
                          ? 'var(--accent-cinnabar-soft)'
                          : 'var(--bg-elevated)',
                        border: active
                          ? '1.5px solid var(--accent-cinnabar)'
                          : '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-serif-cn text-base font-bold">
                          {b.houtian.familyRole}
                        </span>
                        <span className="text-lg">{b.symbol}</span>
                      </div>
                      <div
                        className="mt-0.5 text-[11px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {b.name}卦({b.nature}) · 本位在{b.houtian.direction}
                      </div>
                    </button>
                  );
                })}
              </div>

              {tianji.ziweiNotes.yangzhaiNotes.length > 0 && (
                <div
                  className="rounded-xl p-3.5 text-xs leading-6"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <div className="mb-1.5 font-serif-cn font-bold" style={{ color: 'var(--accent-gold)' }}>
                    《天纪听课笔记》阳宅实操要点
                  </div>
                  <ul className="list-disc space-y-1 pl-4" style={{ color: 'var(--ink-secondary)' }}>
                    {tianji.ziweiNotes.yangzhaiNotes.slice(0, 6).map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* 右侧：可交互九宫阳宅平面图（下卦方位） */}
            <div className="wisdom-card p-3 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
                <div>
                  <h2 className="font-serif-cn text-base font-bold sm:text-lg">
                    第二步：点选卧室所在阳宅方位（下卦 · 后天九宫）
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    传统上南下北左东右西平面图，每宫已即时预览「
                    {baguaMap.get(personKey)?.houtian.familyRole}」住在此处所成卦象
                  </p>
                </div>
                <SourceBadge source={tianji.dimaidaoPrefaceAndGeo.source} />
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {JIUGONG_GRID.map((cell) => {
                  if (cell === 'center') {
                    const p = baguaMap.get(personKey);
                    return (
                      <div
                        key="center"
                        className="flex flex-col items-center justify-center rounded-xl p-2 text-center sm:rounded-2xl sm:p-4"
                        style={{
                          background: 'var(--accent-gold-soft)',
                          border: '1.5px dashed var(--accent-gold)',
                        }}
                      >
                        <Compass
                          className="h-4 w-4 sm:h-6 sm:w-6"
                          style={{ color: 'var(--accent-gold)' }}
                        />
                        <div className="font-serif-cn mt-1 text-xs font-bold sm:text-sm">
                          中宫
                        </div>
                        <div className="mt-0.5 text-[10px] leading-tight sm:mt-1 sm:text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                          {p?.houtian.familyRole}({p?.name})
                        </div>
                        <div className="mt-0.5 hidden text-[11px] sm:block" style={{ color: 'var(--ink-muted)' }}>
                          上南 · 下北 · 左东 · 右西
                        </div>
                      </div>
                    );
                  }

                  const dirBagua = baguaMap.get(cell);
                  const preview = yangzhaiDirMap.get(cell);
                  const isSelected = dirKey === cell;
                  const isHomePosition = personKey === cell;

                  return (
                    <button
                      key={cell}
                      type="button"
                      onClick={() => setDirKey(cell)}
                      className="flex min-w-0 cursor-pointer flex-col justify-between rounded-xl p-2 text-left transition sm:rounded-2xl sm:p-3.5"
                      style={{
                        background: isSelected
                          ? 'var(--accent-jade-soft)'
                          : 'var(--bg-elevated)',
                        border: isSelected
                          ? '2px solid var(--accent-jade)'
                          : '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-0.5 sm:gap-1">
                        <span className="text-[10px] font-bold sm:text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          {dirBagua?.houtian.direction}·{dirBagua?.name}
                        </span>
                        {isHomePosition && (
                          <span
                            className="rounded px-1 py-0.2 text-[9px] font-semibold sm:px-1.5 sm:text-[10px]"
                            style={{
                              background: 'var(--accent-cinnabar-soft)',
                              color: 'var(--accent-cinnabar)',
                              border: '1px solid var(--accent-cinnabar)',
                            }}
                          >
                            本位
                          </span>
                        )}
                      </div>
                      <div className="my-1 flex flex-col items-start gap-0.5 sm:my-2 sm:flex-row sm:items-center sm:gap-2">
                        <span className="text-xl leading-none sm:text-2xl">
                          {preview?.hexagram.unicode}
                        </span>
                        <div className="min-w-0">
                          <div className="font-serif-cn truncate text-xs font-bold sm:text-base">
                            {preview?.hexagram.name}
                          </div>
                          <div className="truncate text-[10px] sm:text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            {dirBagua?.houtian.familyRole}位
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 选中阳宅局对应的《地脉道》与《人间道》全解 */}
          {yangzhaiHex && (
            <HexagramManualCard
              key={`yz-${yangzhaiHex.number}`}
              hexagram={yangzhaiHex}
              baguaList={baguaList}
              defaultTab="dimaidao"
            />
          )}

          {/* 地脉道序言与地理篇总论 */}
          <details className="wisdom-card p-5">
            <summary className="cursor-pointer font-serif-cn text-base font-bold">
              展开阅读《地脉道》原书序言与《地理篇》总论
            </summary>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div
                className="rounded-xl p-4 text-sm leading-7"
                style={{ background: 'var(--bg-elevated)', color: 'var(--ink-secondary)' }}
              >
                <h3 className="font-serif-cn mb-2 font-bold" style={{ color: 'var(--ink-primary)' }}>
                  序言
                </h3>
                <p className="whitespace-pre-line">
                  {tianji.dimaidaoPrefaceAndGeo.preface}
                </p>
              </div>
              <div
                className="rounded-xl p-4 text-sm leading-7"
                style={{ background: 'var(--bg-elevated)', color: 'var(--ink-secondary)' }}
              >
                <h3 className="font-serif-cn mb-2 font-bold" style={{ color: 'var(--ink-primary)' }}>
                  壹、地理篇
                </h3>
                <p className="whitespace-pre-line">
                  {tianji.dimaidaoPrefaceAndGeo.geoChapter}
                </p>
              </div>
            </div>
          </details>
        </div>
      )}

      {/* ==================== 工具 2：易经推命先天/后天卦演算器 ==================== */}
      {tool === 'tuiming' && (
        <div className="space-y-6">
          <div className="wisdom-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif-cn text-lg font-bold">
                  《天机道》易经推命 · 先天卦 / 后天卦 / 元堂大运实时演算
                </h2>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {showSources ? '依据《天机道》第 48–62 页公式：' : ''}
                  天干洛书配数 + 地支河图取数 → 天地数相荡成先天卦 → 安元堂爻 → 翻变互易成后天卦（内置坎/屯/蹇三至尊卦特例）。
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setTmInput({
                      yearPillar: '甲午',
                      monthPillar: '丙寅',
                      dayPillar: '戊子',
                      hourPillar: '乙卯',
                      gender: 'male',
                      yuan: 'middle',
                      solarTermHalf: 'yang',
                    })
                  }
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  经典算例：风水涣→地风升{showSources ? ' (p.53)' : ''}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTmInput({
                      yearPillar: '己酉',
                      monthPillar: '戊辰',
                      dayPillar: '戊寅',
                      hourPillar: '甲寅',
                      gender: 'male',
                      yuan: 'middle',
                      solarTermHalf: 'yang',
                    })
                  }
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    background: 'var(--accent-jade-soft)',
                    color: 'var(--accent-jade)',
                  }}
                >
                  经典算例：己酉戊辰戊寅甲寅{showSources ? ' (p.48)' : ''}
                </button>
              </div>
            </div>

            {/* 四柱与命造参数表单 */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-7">
              {(
                [
                  { key: 'yearPillar', label: '年柱（立春换年）' },
                  { key: 'monthPillar', label: '月柱（按节划分）' },
                  { key: 'dayPillar', label: '日柱' },
                  { key: 'hourPillar', label: '时柱（定元堂）' },
                ] as const
              ).map((field) => (
                <label key={field.key} className="block text-xs">
                  <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    {field.label}
                  </span>
                  <select
                    value={tmInput[field.key]}
                    onChange={(e) =>
                      setTmInput((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    {SIXTY_JIAZI.map((gz) => (
                      <option key={gz} value={gz}>
                        {gz}
                      </option>
                    ))}
                  </select>
                </label>
              ))}

              <label className="block text-xs">
                <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  性别
                </span>
                <select
                  value={tmInput.gender}
                  onChange={(e) =>
                    setTmInput((prev) => ({
                      ...prev,
                      gender: e.target.value as 'male' | 'female',
                    }))
                  }
                  className="mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <option value="male">男命</option>
                  <option value="female">女命</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  三元寄宫
                </span>
                <select
                  value={tmInput.yuan}
                  onChange={(e) =>
                    setTmInput((prev) => ({
                      ...prev,
                      yuan: e.target.value as 'upper' | 'middle' | 'lower',
                    }))
                  }
                  className="mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <option value="upper">上元(1923前)</option>
                  <option value="middle">中元(1924-1983)</option>
                  <option value="lower">下元(1984后)</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  节气令
                </span>
                <select
                  value={tmInput.solarTermHalf}
                  onChange={(e) =>
                    setTmInput((prev) => ({
                      ...prev,
                      solarTermHalf: e.target.value as 'yang' | 'yin',
                    }))
                  }
                  className="mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <option value="yang">阳令(冬至后-夏至前)</option>
                  <option value="yin">阴令(夏至后-冬至前)</option>
                </select>
              </label>
            </div>
          </div>

          {tuimingRes.error && (
            <div
              className="rounded-xl p-4 text-sm"
              style={{
                background: 'var(--accent-cinnabar-soft)',
                color: 'var(--accent-cinnabar)',
              }}
            >
              {tuimingRes.error}
            </div>
          )}

          {tuimingRes.data && (
            <>
              {/* 天地数摘要 + 先天卦 & 后天卦双柱对照 */}
              <div className="grid gap-5 lg:grid-cols-2">
                {(
                  [
                    {
                      key: 'xiantian' as const,
                      title: '先天卦（前半生基础大运）',
                      phase: tuimingRes.data.xiantian,
                      accent: 'var(--accent-gold)',
                      soft: 'var(--accent-gold-soft)',
                    },
                    {
                      key: 'houtian' as const,
                      title: '后天卦（元堂变易 · 后半生大运）',
                      phase: tuimingRes.data.houtian,
                      accent: 'var(--accent-jade)',
                      soft: 'var(--accent-jade-soft)',
                    },
                  ] as const
                ).map((box) => {
                  const active = tmFocusHex === box.key;
                  return (
                    <div
                      key={box.key}
                      onClick={() => setTmFocusHex(box.key)}
                      className="wisdom-card cursor-pointer space-y-4 p-5 transition"
                      style={{
                        border: active
                          ? `2px solid ${box.accent}`
                          : '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-4">
                          <div
                            className="rounded-xl p-3"
                            style={{ background: box.soft }}
                          >
                            <HexagramGlyph
                              lines={box.phase.lines}
                              movingPositions={[box.phase.yuanTang]}
                              size="md"
                            />
                          </div>
                          <div>
                            <div
                              className="text-xs font-bold"
                              style={{ color: box.accent }}
                            >
                              {box.title}
                            </div>
                            <h3 className="font-serif-cn mt-1 text-2xl font-bold">
                              {box.phase.unicode} {box.phase.name}
                            </h3>
                            <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                              <span className="seal-tag">
                                元堂在第 {box.phase.yuanTang} 爻
                              </span>
                              <span
                                className="rounded px-2 py-0.5"
                                style={{ background: 'var(--bg-elevated)' }}
                              >
                                共管 {box.phase.totalYears} 年
                              </span>
                              <span
                                className="rounded px-2 py-0.5"
                                style={{ background: 'var(--bg-elevated)' }}
                              >
                                互卦：{box.phase.mutual.name}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px]" style={{ color: box.accent }}>
                          {active ? '● 下方详阅中' : '点此查阅全解'}
                        </span>
                      </div>

                      {/* 六爻大运年龄段表 */}
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {box.phase.dayun.map((dy, idx) => (
                          <div
                            key={dy.position}
                            className="rounded-lg px-3 py-2 text-xs"
                            style={{
                              background:
                                idx === 0 ? box.soft : 'var(--bg-elevated)',
                              border:
                                idx === 0
                                  ? `1px solid ${box.accent}`
                                  : '1px solid var(--border-hairline)',
                            }}
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span>{dy.label}</span>
                              <span>{dy.years}年</span>
                            </div>
                            <div
                              className="font-mono-cn mt-0.5"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {dy.startAge}–{dy.endAge} 岁
                              {idx === 0 ? ' (元堂起)' : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 演算透明日志 */}
              <details className="wisdom-card p-5" open>
                <summary className="flex cursor-pointer items-center justify-between font-serif-cn text-base font-bold">
                  <span>
                    完整推导步骤日志（{tuimingRes.data.birthType} · 天数总和{' '}
                    {tuimingRes.data.numbers.oddSum} 余{' '}
                    {tuimingRes.data.numbers.tianRemainder} · 地数总和{' '}
                    {tuimingRes.data.numbers.evenSum} 余{' '}
                    {tuimingRes.data.numbers.diRemainder}）
                  </span>
                  <SourceBadge label="《天机道》第 48–62 页" />
                </summary>
                <ol
                  className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-6"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {tuimingRes.data.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </details>

              {/* 点击先天卦或后天卦查看完整说明书 */}
              {(() => {
                const targetNum =
                  tmFocusHex === 'xiantian'
                    ? tuimingRes.data.xiantian.number
                    : tuimingRes.data.houtian.number;
                const targetYt =
                  tmFocusHex === 'xiantian'
                    ? tuimingRes.data.xiantian.yuanTang
                    : tuimingRes.data.houtian.yuanTang;
                const hex = hexByNum.get(targetNum);
                return hex ? (
                  <HexagramManualCard
                    key={`tm-${targetNum}-${targetYt}`}
                    hexagram={hex}
                    baguaList={baguaList}
                    movingPositions={[targetYt]}
                  />
                ) : null;
              })()}
            </>
          )}
        </div>
      )}

      {/* ==================== 工具 3：紫微斗数与面相速查 ==================== */}
      {tool === 'ziwei' && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
            {/* 左侧：定生时诀 + 安命宫/身宫输入 */}
            <div className="space-y-5">
              {/* 定生时诀 */}
              <div className="wisdom-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4" style={{ color: 'var(--accent-gold)' }} />
                    <h2 className="font-serif-cn text-base font-bold">
                      《天机道》定生时诀推断器
                    </h2>
                  </div>
                  <SourceBadge source={tianji.ziweiBirthHour.source} />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="text-xs">
                    <span className="font-semibold">头顶发旋特征</span>
                    <select
                      value={hairWhorl}
                      onChange={(e) =>
                        setHairWhorl(
                          e.target.value as '' | 'center_left' | 'right' | 'double',
                        )
                      }
                      className="mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      <option value="">不选</option>
                      <option value="center_left">单顶门，居中或偏左</option>
                      <option value="right">单顶门，偏居右边</option>
                      <option value="double">双顶门（两个发旋）</option>
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="font-semibold">小儿临盆睡相</span>
                    <select
                      value={sleepPosture}
                      onChange={(e) =>
                        setSleepPosture(
                          e.target.value as '' | 'face_up' | 'side' | 'face_down',
                        )
                      }
                      className="mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      <option value="">不选</option>
                      <option value="face_up">面向天（仰卧）</option>
                      <option value="side">侧身眠</option>
                      <option value="face_down">脸伏地（趴卧）</option>
                    </select>
                  </label>
                </div>

                <div
                  className="rounded-xl p-3 text-xs leading-6"
                  style={{
                    background: birthHourRes.conflict
                      ? 'var(--accent-cinnabar-soft)'
                      : 'var(--accent-jade-soft)',
                  }}
                >
                  {birthHourRes.conflict ? (
                    <div style={{ color: 'var(--accent-cinnabar)' }}>
                      <strong>两项特征分属不同时辰组：</strong>
                      发旋指向「{birthHourRes.hairWhorl?.group}」，睡相指向「
                      {birthHourRes.sleepPosture?.group}」，建议结合命盘六亲复核。
                    </div>
                  ) : birthHourRes.groups.length === 1 ? (
                    <div style={{ color: 'var(--accent-jade)' }}>
                      推断时辰范围：
                      <strong className="ml-1 text-sm">
                        {birthHourRes.groups[0].group} 时
                      </strong>
                      <div className="mt-1 opacity-90">
                        {birthHourRes.groups[0].hairWhorlVerse}{' '}
                        {birthHourRes.groups[0].sleepPostureVerse}
                      </div>
                    </div>
                  ) : (
                    <div style={{ color: 'var(--ink-secondary)' }}>
                      请选择发旋或睡相特征以推断生时组。
                    </div>
                  )}
                </div>
              </div>

              {/* 安命宫身宫计算器 */}
              <div className="wisdom-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-cinnabar)' }} />
                    <h2 className="font-serif-cn text-base font-bold">
                      安命宫与身宫（《天机道》p.16 原表）
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs">
                    <span className="font-semibold">农历生月</span>
                    <select
                      value={lunarMonth}
                      onChange={(e) => setLunarMonth(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>
                          农历 {m} 月
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="font-semibold">出生时辰地支</span>
                    <select
                      value={birthBranch}
                      onChange={(e) => setBirthBranch(e.target.value)}
                      className="mt-1 w-full rounded-xl px-3 py-2 text-sm font-semibold"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      {BRANCHES.map((b) => (
                        <option key={b} value={b}>
                          {b}时
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div
                    className="rounded-xl p-3"
                    style={{
                      background: 'var(--accent-cinnabar-soft)',
                      border: '1px solid var(--accent-cinnabar)',
                    }}
                  >
                    <div className="text-[11px]" style={{ color: 'var(--accent-cinnabar)' }}>
                      命宫（先天主宫）
                    </div>
                    <div className="font-serif-cn mt-0.5 text-2xl font-bold">
                      {mingShenRes.ming}宫
                    </div>
                  </div>
                  <div
                    className="rounded-xl p-3"
                    style={{
                      background: 'var(--accent-gold-soft)',
                      border: '1px solid var(--accent-gold)',
                    }}
                  >
                    <div className="text-[11px]" style={{ color: 'var(--accent-gold)' }}>
                      身宫（后天寄宫）
                    </div>
                    <div className="font-serif-cn mt-0.5 text-2xl font-bold">
                      {mingShenRes.shen}宫
                    </div>
                  </div>
                </div>
                <div
                  className="rounded-xl p-3 text-xs leading-6"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--ink-secondary)' }}
                >
                  <strong>命宫三方四正（右侧命盘高亮）：</strong>
                  本宫 <strong>{mingShenRes.sanfangSizheng.benGong}</strong> ·
                  迁移(对宫) <strong>{mingShenRes.sanfangSizheng.duiGong}</strong> ·
                  财帛 <strong>{mingShenRes.sanfangSizheng.caibo}</strong> ·
                  官禄 <strong>{mingShenRes.sanfangSizheng.guanlu}</strong>
                </div>
              </div>
            </div>

            {/* 右侧：紫微十二宫可视化方盘（联动三方四正 + 身体部位 + 十二经脉） */}
            <div className="wisdom-card p-3 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif-cn text-base font-bold sm:text-lg">
                    紫微斗数十二宫 · 三方四正 · 身体部位与十二经脉对照盘
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    依据《天纪天机道听课笔记》：十二地支同时对应十二经脉与身体部位，凶星落入何宫即知对应经脉与脏腑病变
                  </p>
                </div>
                <SourceBadge source={tianji.ziweiNotes.source} />
              </div>

              <div className="grid grid-cols-4 gap-1 sm:gap-2">
                {ZIWEI_GRID_CELLS.map((branch, idx) => {
                  if (branch === null) {
                    if (idx === 5) {
                      return (
                        <div
                          key="ziwei-center"
                          className="col-span-2 row-span-2 flex flex-col items-center justify-center rounded-xl p-2 text-center sm:rounded-2xl sm:p-4"
                          style={{
                            background: 'var(--bg-elevated)',
                            border: '1px dashed var(--border-strong)',
                          }}
                        >
                          <div className="font-serif-cn text-sm font-bold sm:text-lg">
                            三方四正
                          </div>
                          <div className="mt-1 space-y-0.5 text-[10px] sm:mt-2 sm:space-y-1 sm:text-xs" style={{ color: 'var(--ink-secondary)' }}>
                            <div>
                              农历 {lunarMonth} 月 {birthBranch} 时
                            </div>
                            <div>
                              命 <strong>{mingShenRes.ming}</strong> · 身{' '}
                              <strong>{mingShenRes.shen}</strong>
                            </div>
                            <div className="pt-0.5 text-[9px] leading-tight sm:pt-1 sm:text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              红=命 · 金=三方四正 · 青=身
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }

                  const info = palaceInfoByBranch.get(branch);
                  const isMing = mingShenRes.ming === branch;
                  const isShen = mingShenRes.shen === branch;
                  const mingIdx = BRANCHES.indexOf(mingShenRes.ming as (typeof BRANCHES)[number]);
                  const curIdx = BRANCHES.indexOf(branch as (typeof BRANCHES)[number]);
                  const dynamicPalaceName =
                    TWELVE_PALACE_ORDER[((mingIdx - curIdx) % 12 + 12) % 12];
                  const sf = mingShenRes.sanfangSizheng;
                  let sfRole = '';
                  if (isMing) sfRole = '命宫';
                  else if (sf.duiGong === branch) sfRole = '对宫';
                  else if (sf.caibo === branch || sf.guanlu === branch) sfRole = '三合';

                  return (
                    <div
                      key={branch}
                      className="flex min-h-[78px] min-w-0 flex-col justify-between rounded-lg p-1.5 text-[10px] sm:min-h-[104px] sm:rounded-xl sm:p-2.5 sm:text-xs"
                      style={{
                        background: isMing
                          ? 'var(--accent-cinnabar-soft)'
                          : sfRole
                            ? 'var(--accent-gold-soft)'
                            : 'var(--bg-elevated)',
                        border: isMing
                          ? '2px solid var(--accent-cinnabar)'
                          : sfRole
                            ? '1.5px solid var(--accent-gold)'
                            : '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-0.5">
                        <div className="flex flex-wrap items-baseline gap-0.5 sm:gap-1">
                          <span className="font-serif-cn text-xs font-bold sm:text-base">
                            {branch}
                          </span>
                          <span
                            className="text-[9px] font-semibold sm:text-[11px]"
                            style={{
                              color: isMing
                                ? 'var(--accent-cinnabar)'
                                : sfRole
                                  ? 'var(--accent-gold)'
                                  : 'var(--ink-primary)',
                            }}
                          >
                            {dynamicPalaceName.replace('宫', '')}
                            <span className="hidden sm:inline">宫</span>
                          </span>
                        </div>
                        <div className="flex gap-0.5">
                          {isShen && (
                            <span
                              className="rounded px-1 py-0.2 text-[8px] font-bold sm:px-1.5 sm:text-[10px]"
                              style={{
                                background: 'var(--accent-jade)',
                                color: '#fff',
                              }}
                            >
                              身
                            </span>
                          )}
                          {sfRole && !isMing && (
                            <span
                              className="hidden rounded px-1.5 py-0.5 text-[10px] font-bold sm:inline"
                              style={{
                                background: 'var(--accent-gold)',
                                color: '#fff',
                              }}
                            >
                              {sfRole}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-1 space-y-0.5 text-[9px] leading-tight sm:text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                        {info?.meridian && (
                          <div className="truncate">
                            <span className="hidden sm:inline">经脉：</span>
                            {info.meridian}
                          </div>
                        )}
                        {info?.bodyPart && (
                          <div className="truncate">
                            <span className="hidden sm:inline">部位：</span>
                            {info.bodyPart}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 听课笔记：四化、主星、经典格局、面相气色速查库 */}
          <div className="wisdom-card space-y-5 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif-cn text-lg font-bold">
                  《天纪天机道听课笔记》紫微星曜 · 格局 · 面相气色速查库
                </h2>
                <SourceBadge source={tianji.ziweiNotes.source} className="mt-1" />
              </div>
              <div className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--ink-muted)' }}
                />
                <input
                  type="text"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  placeholder="搜星曜/格局/面相（如 紫微、巨日格、鼻子）"
                  className="w-full rounded-xl py-2 pr-3 pl-9 text-xs outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                />
              </div>
            </div>

            {/* 四化星 */}
            {tianji.ziweiNotes.sihua.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {tianji.ziweiNotes.sihua.map((sh) => (
                  <div
                    key={sh.name}
                    className="rounded-xl p-3.5"
                    style={{
                      background: 'var(--accent-gold-soft)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    <div className="font-serif-cn text-base font-bold" style={{ color: 'var(--accent-gold)' }}>
                      {sh.name}
                    </div>
                    <div className="mt-1 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                      {sh.meaning}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 主星 / 格局 / 面相三栏 */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-2">
                <h3 className="font-serif-cn text-sm font-bold">
                  紫微诸星性情（{filteredStars.length}）
                </h3>
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {filteredStars.map((st, i) => (
                    <div
                      key={i}
                      className="rounded-xl p-3 text-xs leading-6"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <strong className="font-serif-cn text-sm">{st.name}</strong>
                        {st.group && (
                          <span style={{ color: 'var(--accent-jade)' }}>
                            {st.group}
                          </span>
                        )}
                      </div>
                      <p className="mt-1" style={{ color: 'var(--ink-secondary)' }}>
                        {st.traits}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-serif-cn text-sm font-bold">
                  紫微经典成格与凶格（{filteredPatterns.length}）
                </h3>
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {filteredPatterns.map((pt, i) => (
                    <div
                      key={i}
                      className="rounded-xl p-3 text-xs leading-6"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <strong className="font-serif-cn text-sm" style={{ color: 'var(--accent-cinnabar)' }}>
                        {pt.name}
                      </strong>
                      {pt.condition && (
                        <div className="mt-0.5 font-medium">{pt.condition}</div>
                      )}
                      <p className="mt-1" style={{ color: 'var(--ink-secondary)' }}>
                        {pt.meaning}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-serif-cn text-sm font-bold">
                  人相 · 手相 · 气色断验（{filteredFace.length}）
                </h3>
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {filteredFace.map((fc, i) => (
                    <div
                      key={i}
                      className="rounded-xl p-3 text-xs leading-6"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <strong className="font-serif-cn text-sm" style={{ color: 'var(--accent-indigo)' }}>
                        {fc.topic}
                      </strong>
                      <p className="mt-1" style={{ color: 'var(--ink-secondary)' }}>
                        {fc.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
