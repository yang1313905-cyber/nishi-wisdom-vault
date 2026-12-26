import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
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
import { HexagramManualCard, TaijiDial } from './HexagramManualCard';
import { useSourceVisibility } from '../hooks/useSourceVisibility';
import { SourceBadge } from './SourceBadge';

interface TianjiWorkbenchProps {
  baguaList: BaguaItem[];
  hexagrams: Hexagram64[];
  tianji: TianjiDataset;
  starRequest?: { name: string; nonce: number } | null;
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
  starRequest = null,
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
  const notesRef = useRef<HTMLInputElement>(null);
  const houseReadingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!starRequest) return;
    setTool('ziwei');
    setNoteSearch(starRequest.name);
    const frame = requestAnimationFrame(() => {
      notesRef.current?.focus({ preventScroll: true });
      notesRef.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [starRequest]);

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
  const person = baguaMap.get(personKey);
  const direction = baguaMap.get(dirKey);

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

  const filteredSihua = tianji.ziweiNotes.sihua.filter(
    (item) => !nq || item.name.includes(nq) || item.meaning.includes(nq),
  );
  const matches = filteredSihua.length + filteredStars.length + filteredPatterns.length + filteredFace.length;

  return (
    <div className="oracle-workspace space-y-5">
      <div className="oracle-heading">
        <TaijiDial />
        <div>
          <h1 className="font-serif-cn">天纪算演</h1>
          <p>
            {tool === 'yangzhai' && '以人定上卦，以位定下卦。选择居住者和卧室方位，查阅《地脉道》。'}
            {tool === 'tuiming' && '输入四柱，推演先后天卦与元堂大运，逐步核对推导过程。'}
            {tool === 'ziwei' && '按农历生月与时辰安命身宫，查阅星曜、格局与面相笔记。'}
          </p>
          <SourceBadge label="《地脉道》·《天机道》·《天纪听课笔记》" />
        </div>
        <div className="oracle-modes" role="group" aria-label="天纪工具">
          {([
            ['yangzhai', '阳宅排卦', Home],
            ['tuiming', '易经推命', Calculator],
            ['ziwei', '紫微面相', Eye],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              aria-pressed={tool === id}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== 工具 1：阳宅地脉九宫排卦器 ==================== */}
      {tool === 'yangzhai' && (
        <div className="space-y-6">
          <div className="oracle-columns house-plan">
            <div className="wisdom-card oracle-entry">
              <h2 className="font-serif-cn text-lg font-bold">居住者 <small>上卦</small></h2>
              <div className="house-roles" role="group" aria-label="选择居住者">
                {baguaList.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    aria-pressed={personKey === b.key}
                    onClick={() => setPersonKey(b.key)}
                  >
                    <span><strong className="font-serif-cn">{b.houtian.familyRole}</strong>{b.symbol}</span>
                    <small>{b.name}为{b.nature} · 本位{b.houtian.direction}</small>
                  </button>
                ))}
              </div>
              {tianji.ziweiNotes.yangzhaiNotes.length > 0 && (
                <details>
                  <summary>《天纪听课笔记》阳宅要点</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-6">
                    {tianji.ziweiNotes.yangzhaiNotes.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>

            <div className="wisdom-card oracle-entry">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif-cn text-lg font-bold">卧室方位 <small>下卦</small></h2>
                <span className="text-xs">上南下北，左东右西</span>
                <SourceBadge source={tianji.dimaidaoPrefaceAndGeo.source} />
              </div>
              <div className="house-grid" role="group" aria-label="后天九宫">
                {JIUGONG_GRID.map((cell) => {
                  if (cell === 'center') {
                    return (
                      <div key="center" className="house-center">
                        <TaijiDial angle={direction?.houtian.angleDeg} />
                        <span>中宫</span>
                      </div>
                    );
                  }
                  const dirBagua = baguaMap.get(cell);
                  const preview = yangzhaiDirMap.get(cell);
                  return (
                    <button
                      key={cell}
                      type="button"
                      aria-pressed={dirKey === cell}
                      onClick={() => setDirKey(cell)}
                    >
                      <span>{dirBagua?.houtian.direction} · {dirBagua?.name}</span>
                      {personKey === cell && <em>本位</em>}
                      <strong className="font-serif-cn">
                        {preview && <HexagramGlyph lines={preview.hexagram.lines} size="sm" />}
                        {preview?.hexagram.name}
                      </strong>
                      <small>{dirBagua?.houtian.familyRole}位</small>
                    </button>
                  );
                })}
              </div>
              <div className="house-summary">
                <div role="status">
                  <span>{person?.houtian.familyRole}（{person?.name}）居{direction?.houtian.direction}（{direction?.name}）</span>
                  <strong className="font-serif-cn">{yangzhaiCore.name}</strong>
                </div>
                <button
                  type="button"
                  className="oracle-link"
                  onClick={() => houseReadingRef.current?.focus()}
                >
                  查阅原文 ↓
                </button>
              </div>
            </div>
          </div>

          {yangzhaiHex && (
            <div className="oracle-jump" tabIndex={-1} ref={houseReadingRef}>
              <HexagramManualCard
                key={`yz-${yangzhaiHex.number}`}
                hexagram={yangzhaiHex}
                baguaList={baguaList}
                defaultTab="dimaidao"
              />
            </div>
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
            <div className="pillar-inputs grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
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
                      role="button"
                      aria-pressed={active}
                      aria-label={`查阅${box.title} ${box.phase.name}`}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setTmFocusHex(box.key);
                        }
                      }}
                      onClick={() => setTmFocusHex(box.key)}
                      className="wisdom-card cursor-pointer space-y-4 p-5 transition"
                      style={{
                        border: active
                          ? `2px solid ${box.accent}`
                          : '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap">
                          <div
                            className="rounded-xl p-3 pr-6"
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
                        <span className="text-xs" style={{ color: box.accent }}>
                          {active ? '正在查阅此卦' : '切换至此卦'}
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
          <div className="oracle-columns">
            {/* 左侧：定生时诀 + 安命宫/身宫输入 */}
            <div className="space-y-5">
              {/* 定生时诀 */}
              <div className="wisdom-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4" style={{ color: 'var(--accent-gold)' }} />
                    <h2 className="font-serif-cn text-base font-bold">
                      《天机道》定生时诀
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
                      书中时辰组
                      <strong className="ml-1 text-sm">
                        {birthHourRes.groups[0].group} 时
                      </strong>
                      <div className="mt-1 opacity-90">
                        {birthHourRes.groups[0].hairWhorlVerse}{' '}
                        {birthHourRes.groups[0].sleepPostureVerse}
                      </div>
                      <div className="hour-options" role="group" aria-label="选择候选时辰排盘">
                        {birthHourRes.groups[0].branches.map((branch) => (
                          <button
                            type="button"
                            key={branch}
                            aria-pressed={birthBranch === branch}
                            onClick={() => setBirthBranch(branch)}
                          >
                            {branch}时
                          </button>
                        ))}
                      </div>
                      <span>点选时辰可试排命身宫。</span>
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
                      安命宫与身宫{showSources && '（《天机道》p.16 原表）'}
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

                <p className="text-xs">按书中表注，闰月请选择下一个月。</p>
                <div role="status" className="grid grid-cols-2 gap-2.5 text-center">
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
                  <strong>命宫三方四正　</strong>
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
                    经脉和身体部位依《天纪天机道听课笔记》列示，供研读对照，不能用于诊断。
                  </p>
                </div>
                <SourceBadge source={tianji.ziweiNotes.source} />
              </div>

              <div className="palace-matrix grid grid-cols-4 gap-1 sm:gap-2">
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
                          <TaijiDial />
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
                                color: 'var(--ink-on-accent)',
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
                                color: 'var(--ink-on-accent)',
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
                  type="search"
                  aria-label="搜索四化、星曜、格局与面相"
                  ref={notesRef}
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  placeholder="搜四化、星曜、格局或面相"
                  className="w-full rounded-xl py-2 pr-3 pl-9 text-xs outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                />
              </div>
            </div>

            {nq && (
              <div className="flex flex-wrap items-center gap-2 text-sm" role="status">
                {matches ? `找到 ${matches} 条记录` : '没有匹配的条目，请换个关键词。'}
                <button type="button" className="oracle-link" onClick={() => setNoteSearch('')}>显示全部</button>
              </div>
            )}

            {/* 四化星 */}
            {filteredSihua.length > 0 && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {filteredSihua.map((sh) => (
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
            <div className="oracle-note-columns" key={nq}>
              <div hidden={!filteredStars.length} className="space-y-2">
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

              <div hidden={!filteredPatterns.length} className="space-y-2">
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

              <div hidden={!filteredFace.length} className="space-y-2">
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
