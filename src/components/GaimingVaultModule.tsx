import { readGaimingSource } from '../engine/gaimingSource';
import {
  isGaimingStorageKey,
  readAllBookmarks,
  readAllMastered,
  readAllNotes,
  writeBookmarkItem,
  writeMasteredItem,
  writeNoteItem,
} from '../engine/gaimingStorage';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Filter,
  Flame,
  Hash,
  HeartPulse,
  ListTree,
  NotebookPen,
  Search,
  ShieldAlert,
  Shirt,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useLazyJson } from '../hooks/useWisdomData';
import type {
  GaimingCategoryKey,
  GaimingDataset,
  GaimingDifficulty,
  GaimingEntry,
  GaimingSeriesKey,
} from '../types/gaiming';

export type GaimingMainTab = 'entries' | 'quickrefs' | 'chapters';
export type GaimingQuickRefSubTab =
  | 'xiangshu'
  | 'baxing'
  | 'gongfa'
  | 'wuxing'
  | 'redlines';

export interface GaimingJumpRequest {
  tab?: GaimingMainTab;
  subTab?: GaimingQuickRefSubTab;
  entryId?: string;
  query?: string;
  nonce: number;
}

interface GaimingVaultModuleProps {
  jumpRequest?: GaimingJumpRequest;
}

const ACCENT_MAP = {
  cinnabar: {
    color: 'var(--accent-cinnabar)',
    soft: 'var(--accent-cinnabar-soft)',
  },
  gold: {
    color: 'var(--accent-gold)',
    soft: 'var(--accent-gold-soft)',
  },
  jade: {
    color: 'var(--accent-jade)',
    soft: 'var(--accent-jade-soft)',
  },
  indigo: {
    color: 'var(--accent-indigo)',
    soft: 'var(--accent-indigo-soft)',
  },
} as const;

const SERIES_OPTIONS: Array<{ key: GaimingSeriesKey | 'all' | 'reviewed'; label: string }> = [
  { key: 'all', label: '全部序列' },
  { key: 'reviewed', label: '逐章精读' },
  { key: 'dao', label: '道 · 心法' },
  { key: 'shu', label: '术 · 技法' },
  { key: 'pianwai', label: '篇外专题' },
  { key: 'fanwai', label: '番外修行' },
  { key: 'story', label: '剧情正文' },
  { key: 'main-core', label: '正文干货' },
];

const BAXING_LOOKUP: Array<{
  star: string;
  polarity: '吉' | '凶';
  element: string;
  pairs: string[];
  brief: string;
  remedy: string;
}> = [
  {
    star: '延年',
    polarity: '吉',
    element: '金',
    pairs: ['19', '91', '78', '87', '34', '43', '26', '62'],
    brief: '能力担当、领导力、抗压（过重易劳累伤肩颈心脑）',
    remedy: '注意劳逸结合、修脾气',
  },
  {
    star: '天医',
    polarity: '吉',
    element: '土',
    pairs: ['13', '31', '49', '94', '68', '86', '27', '72'],
    brief: '财富、善良包容、正桃花、灵性（过重防轻信）',
    remedy: '多疏散利他，兼顾理性边界',
  },
  {
    star: '生气',
    polarity: '吉',
    element: '木',
    pairs: ['14', '41', '39', '93', '67', '76', '28', '82'],
    brief: '贵人、乐观生发、学习力（过重易随性懒散）',
    remedy: '保持行动力，辅以适度自律',
  },
  {
    star: '伏位',
    polarity: '吉',
    element: '木',
    pairs: ['11', '22', '33', '44', '66', '77', '88', '99'],
    brief: '平稳延续、蓄力（重叠过多易焦虑内耗）',
    remedy: '放大格局，减少持续犹豫',
  },
  {
    star: '六煞',
    polarity: '凶',
    element: '水',
    pairs: ['16', '61', '38', '83', '47', '74', '29', '92'],
    brief: '细腻敏感、异性缘、流动破财、情绪抑郁、湿寒',
    remedy: '以延年责任担当化解，把敏感转为沟通与审美力',
  },
  {
    star: '祸害',
    polarity: '凶',
    element: '土',
    pairs: ['17', '71', '23', '32', '89', '98', '46', '64'],
    brief: '口才犟嘴、爱面子、易犯小人、口咽耳脾胃问题',
    remedy: '以天医善良与生气乐观化解，戒口舌争胜',
  },
  {
    star: '五鬼',
    polarity: '凶',
    element: '火',
    pairs: ['18', '81', '36', '63', '79', '97', '24', '42'],
    brief: '反应快有创意、但思绪飘忽、火气大、易熬夜破耗',
    remedy: '以生气乐观降火，将灵感导向正道创意，戒贪戒怒',
  },
  {
    star: '绝命',
    polarity: '凶',
    element: '金',
    pairs: ['12', '21', '48', '84', '37', '73', '69', '96'],
    brief: '重情敢拼、但脾气急躁极端、钱与情绪管理弱、主破',
    remedy: '以天医善良柔和化解，首要修脾气、戒孤注一掷',
  },
];

const BRANCH_CLOTHING_PICKER: Array<{
  branch: string;
  zodiac: string;
  dayElement: '木' | '火' | '土' | '金' | '水';
  bestColor: string;
  bestElement: '木' | '火' | '土' | '金' | '水';
  bestHex: string;
  sameColor: string;
  avoidColor: string;
  reason: string;
}> = [
  {
    branch: '寅',
    zodiac: '虎',
    dayElement: '木',
    bestColor: '红色系（火）',
    bestElement: '火',
    bestHex: '#b63b2a',
    sameColor: '绿色系（木 · 比和）',
    avoidColor: '白色系（金克木）/ 黄色系（木克土注意主客）',
    reason: '寅日属春木，木生火（天时生穿衣），穿红/紫/暖红最吉',
  },
  {
    branch: '卯',
    zodiac: '兔',
    dayElement: '木',
    bestColor: '红色系（火）',
    bestElement: '火',
    bestHex: '#b63b2a',
    sameColor: '绿色系（木 · 比和）',
    avoidColor: '白色系（金）',
    reason: '卯日属春木，木生火，红色系最吉',
  },
  {
    branch: '辰',
    zodiac: '龙',
    dayElement: '土',
    bestColor: '白色系（金）',
    bestElement: '金',
    bestHex: '#d8d2c5',
    sameColor: '黄色/咖色系（土 · 比和）',
    avoidColor: '绿色系（木克土）',
    reason: '辰为季末土，土生金，白色/浅灰/杏白最吉',
  },
  {
    branch: '巳',
    zodiac: '蛇',
    dayElement: '火',
    bestColor: '黄色系（土）',
    bestElement: '土',
    bestHex: '#c9972c',
    sameColor: '红色系（火 · 比和）',
    avoidColor: '黑色系（水克火）',
    reason: '巳日属夏火，火生土，黄色/卡其/驼色最吉',
  },
  {
    branch: '午',
    zodiac: '马',
    dayElement: '火',
    bestColor: '黄色系（土）',
    bestElement: '土',
    bestHex: '#c9972c',
    sameColor: '红色系（火 · 比和）',
    avoidColor: '黑色系（水克火）',
    reason: '午日属夏火，火生土，黄色/大地色系最吉',
  },
  {
    branch: '未',
    zodiac: '羊',
    dayElement: '土',
    bestColor: '白色系（金）',
    bestElement: '金',
    bestHex: '#d8d2c5',
    sameColor: '黄色系（土 · 比和）',
    avoidColor: '绿色系（木克土）',
    reason: '未为季末土，土生金，白色/米白/银灰最吉',
  },
  {
    branch: '申',
    zodiac: '猴',
    dayElement: '金',
    bestColor: '黑色系（水）',
    bestElement: '水',
    bestHex: '#1f2937',
    sameColor: '白色系（金 · 比和）',
    avoidColor: '红色系（火克金）',
    reason: '申日属秋金，金生水，黑色/深蓝/炭黑最吉',
  },
  {
    branch: '酉',
    zodiac: '鸡',
    dayElement: '金',
    bestColor: '黑色系（水）',
    bestElement: '水',
    bestHex: '#1f2937',
    sameColor: '白色系（金 · 比和）',
    avoidColor: '红色系（火克金）',
    reason: '酉日属秋金，金生水，黑色/深灰偏黑最吉',
  },
  {
    branch: '戌',
    zodiac: '狗',
    dayElement: '土',
    bestColor: '白色系（金）',
    bestElement: '金',
    bestHex: '#d8d2c5',
    sameColor: '黄色系（土 · 比和）',
    avoidColor: '绿色系（木克土）',
    reason: '戌为季末土，土生金，白色系最吉',
  },
  {
    branch: '亥',
    zodiac: '猪',
    dayElement: '水',
    bestColor: '绿色系（木）',
    bestElement: '木',
    bestHex: '#245c58',
    sameColor: '黑色系（水 · 比和）',
    avoidColor: '黄色系（土克水）',
    reason: '亥日属冬水，水生木，绿色/青色系最吉',
  },
  {
    branch: '子',
    zodiac: '鼠',
    dayElement: '水',
    bestColor: '绿色系（木）',
    bestElement: '木',
    bestHex: '#245c58',
    sameColor: '黑色系（水 · 比和）',
    avoidColor: '黄色系（土克水）',
    reason: '子日属冬水，水生木，绿色/青色系最吉',
  },
  {
    branch: '丑',
    zodiac: '牛',
    dayElement: '土',
    bestColor: '白色系（金）',
    bestElement: '金',
    bestHex: '#d8d2c5',
    sameColor: '黄色系（土 · 比和）',
    avoidColor: '绿色系（木克土）',
    reason: '丑为季末土，土生金，白色系最吉',
  },
];

// 上南下北、左东右西洛书九宫格
const LUOSHU_GRID = [
  { num: 4, trigram: '巽', dir: '东南', el: '木', color: '#245c58', bg: 'var(--accent-jade-soft)', body: '肝胆 · 股腿' },
  { num: 9, trigram: '离', dir: '正南（上）', el: '火', color: '#b63b2a', bg: 'var(--accent-cinnabar-soft)', body: '心血 · 头眼耳' },
  { num: 2, trigram: '坤', dir: '西南', el: '土', color: '#9a6d23', bg: 'var(--accent-gold-soft)', body: '脾胃 · 女主/妇科' },
  { num: 3, trigram: '震', dir: '正东（左）', el: '木', color: '#245c58', bg: 'var(--accent-jade-soft)', body: '肝胆 · 长子位' },
  { num: 5, trigram: '中', dir: '中宫', el: '土', color: '#9a6d23', bg: 'var(--accent-gold-soft)', body: '枢纽 · 男寄坤2女寄艮8' },
  { num: 7, trigram: '兑', dir: '正西（右）', el: '金', color: '#564e44', bg: 'var(--bg-elevated)', body: '肺呼吸 · 口腔' },
  { num: 8, trigram: '艮', dir: '东北', el: '土', color: '#9a6d23', bg: 'var(--accent-gold-soft)', body: '脾胃 · 鼻/皮肤/子孙' },
  { num: 1, trigram: '坎', dir: '正北（下）', el: '水', color: '#2c4a7a', bg: 'var(--accent-indigo-soft)', body: '肾泌尿 · 免疫根基' },
  { num: 6, trigram: '乾', dir: '西北', el: '金', color: '#564e44', bg: 'var(--bg-elevated)', body: '肺脑 · 男主/财库' },
];

function analyzeBaxingInput(raw: string) {
  // 字母转数字 A=1..Z=26 仅用于纯数字抽离，保留原书规则：忽略 0 和 5 的隔断连接仅作直观参考
  const cleaned = raw.replace(/[^0-9]/g, '');
  const filtered = cleaned.replace(/[05]/g, '');
  const pairs: Array<{
    pair: string;
    star: string;
    polarity: '吉' | '凶';
    element: string;
    brief: string;
    remedy: string;
  }> = [];

  for (let i = 0; i < filtered.length - 1; i++) {
    const p = filtered.slice(i, i + 2);
    const hit = BAXING_LOOKUP.find((b) => b.pairs.includes(p));
    if (hit) {
      pairs.push({
        pair: p,
        star: hit.star,
        polarity: hit.polarity,
        element: hit.element,
        brief: hit.brief,
        remedy: hit.remedy,
      });
    }
  }
  const sevenCount = (cleaned.match(/7/g) ?? []).length;
  const endsWithNine = filtered.endsWith('9');
  return { cleaned, filtered, pairs, sevenCount, endsWithNine };
}

export function GaimingVaultModule({ jumpRequest }: GaimingVaultModuleProps) {
  const { data, error, loading } = useLazyJson<GaimingDataset>('gaiming/knowledge.json');

  const [mainTab, setMainTab] = useState<GaimingMainTab>('entries');
  const [quickSubTab, setQuickSubTab] = useState<GaimingQuickRefSubTab>('xiangshu');

  // 干货库筛选状态
  const [selectedCategory, setSelectedCategory] = useState<GaimingCategoryKey | 'all'>('all');
  const [selectedSeries, setSelectedSeries] = useState<GaimingSeriesKey | 'all' | 'reviewed'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<GaimingDifficulty | 'all'>('all');
  const [specialFilter, setSpecialFilter] = useState<
    'all' | 'bookmarked' | 'unmastered' | 'hasSteps' | 'hasWarnings'
  >('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [query, setQuery] = useState('');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [visibleEntryCount, setVisibleEntryCount] = useState(60);

  // 速查工具状态
  const [xiangshuGroup, setXiangshuGroup] = useState<string>('全部');
  const [xiangshuQuery, setXiangshuQuery] = useState('');
  const [baxingInput, setBaxingInput] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('寅');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 全书目录索引状态
  const [chapterGroupFilter, setChapterGroupFilter] = useState<'全部' | '正文' | '篇外' | '番外'>('全部');
  const [source, setSource] = useState<string[][]>([]);
  const [sourceStatus, setSourceStatus] = useState('');
  const [chapterKind, setChapterKind] = useState<'all' | 'first' | 'story' | 'reviewed'>('all');
  const [chapterQuery, setChapterQuery] = useState('');
  const [visibleChapterCount, setVisibleChapterCount] = useState(90);

  // 个人学习状态（按条目独立 key 持久化，杜绝多标签页并发覆盖；按项追踪未保存告警，永不丢失草稿）
  const [bookmarks, setBookmarks] = useState<Set<string>>(() => readAllBookmarks());
  const [mastered, setMastered] = useState<Set<string>>(() => readAllMastered());
  const [notes, setNotes] = useState<Record<string, string>>(() => readAllNotes());
  const [failedKeys, setFailedKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (!isGaimingStorageKey(event.key)) return;
      // 保留当前标签页尚未成功落盘的本地草稿，不让外部 storage 事件覆盖未保存数据
      setBookmarks(readAllBookmarks());
      setMastered(readAllMastered());
      setNotes((prev) => {
        const disk = readAllNotes();
        const merged = { ...disk };
        for (const fk of failedKeys) {
          if (fk.startsWith('note:')) {
            const id = fk.slice(5);
            if (id in prev) merged[id] = prev[id];
          }
        }
        return merged;
      });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [failedKeys]);

  // 处理来自全局搜索的跳转请求
  useEffect(() => {
    if (!jumpRequest || jumpRequest.nonce === 0) return;
    if (jumpRequest.tab) setMainTab(jumpRequest.tab);
    if (jumpRequest.subTab) setQuickSubTab(jumpRequest.subTab);
    if (jumpRequest.query !== undefined) {
      if (jumpRequest.tab === 'quickrefs' && jumpRequest.subTab === 'xiangshu') {
        setXiangshuQuery(jumpRequest.query);
        setXiangshuGroup('全部');
      } else {
        setQuery(jumpRequest.query);
        setSelectedCategory('all');
        setSelectedSeries('all');
        setSelectedDifficulty('all');
        setSpecialFilter('all');
      }
    }
    if (jumpRequest.entryId) {
      setSelectedEntryId(jumpRequest.entryId);
      setMobileDetailOpen(true);
    }
  }, [jumpRequest]);

  const categoryMap = useMemo(() => {
    const map = new Map<GaimingCategoryKey, GaimingDataset['categories'][number]>();
    if (data) {
      for (const c of data.categories) map.set(c.key, c);
    }
    return map;
  }, [data]);

  const filteredEntries = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const list = data.entries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (selectedSeries === 'reviewed' ? !entry.reviewed : selectedSeries !== 'all' && entry.series !== selectedSeries) return false;
      if (selectedDifficulty !== 'all' && entry.difficulty !== selectedDifficulty) return false;
      if (specialFilter === 'bookmarked' && !bookmarks.has(entry.id)) return false;
      if (specialFilter === 'unmastered' && mastered.has(entry.id)) return false;
      if (specialFilter === 'hasSteps' && entry.actionSteps.length === 0) return false;
      if (specialFilter === 'hasWarnings' && entry.warnings.length === 0) return false;
      if (!q) return true;
      const haystack = [
        entry.title,
        entry.chapterLabel,
        entry.summary,
        ...entry.tags,
        ...entry.keyPoints,
        ...entry.actionSteps,
        ...entry.warnings,
        ...entry.quotes,
        notes[entry.id] ?? '',
      ]
        .join('\n')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) =>
      sortOrder === 'asc'
        ? a.chapterIndex - b.chapterIndex
        : b.chapterIndex - a.chapterIndex,
    );
  }, [
    data,
    query,
    selectedCategory,
    selectedSeries,
    selectedDifficulty,
    specialFilter,
    sortOrder,
    bookmarks,
    mastered,
    notes,
  ]);

  const activeEntry: GaimingEntry | null = useMemo(() => {
    if (!data) return null;
    if (selectedEntryId) {
      // 编辑笔记或筛选变动期间始终锁定已选条目，避免串章写入
      const exact = data.entries.find((e) => e.id === selectedEntryId);
      if (exact) return exact;
    }
    return filteredEntries[0] ?? null;
  }, [data, selectedEntryId, filteredEntries]);

  const matches = useMemo(() => {
    const q = chapterQuery.trim().toLowerCase();
    return q ? source.map(lines => lines.filter(line => line.toLowerCase().includes(q))) : [];
  }, [source, chapterQuery]);

  const filteredChapters = useMemo(() => {
    if (!data) return [];
    const q = chapterQuery.trim().toLowerCase();
    const kinds = new Map(data.entries.map(e => [e.id, e.reviewed ? 'reviewed' : e.series === 'story' ? 'story' : 'first']));
    return data.chapterIndex.filter(item => {
      if (chapterGroupFilter !== '全部' && item.sectionGroup !== chapterGroupFilter) return false;
      if (chapterKind !== 'all' && kinds.get(item.entryId ?? '') !== chapterKind) return false;
      return !q || matches[item.chapterIndex - 1]?.length ||
        [item.title, item.chapterLabel, ...item.tags].some(t => t.toLowerCase().includes(q));
    });
  }, [data, chapterGroupFilter, chapterKind, chapterQuery, matches]);

  useEffect(() => {
    setVisibleEntryCount(60);
  }, [query, selectedCategory, selectedSeries, selectedDifficulty, specialFilter, sortOrder]);

  useEffect(() => {
    setVisibleChapterCount(90);
  }, [chapterGroupFilter, chapterKind, chapterQuery]);

  const filterAvailability = useMemo(() => {
    if (!data) {
      return {
        hasSteps: false,
        hasWarnings: false,
        difficulties: [] as GaimingDifficulty[],
        hasUnreviewed: false,
      };
    }
    const diffs = new Set<GaimingDifficulty>();
    let hasSteps = false;
    let hasWarnings = false;
    let hasUnreviewed = false;
    for (const e of data.entries) {
      diffs.add(e.difficulty);
      if (e.actionSteps.length > 0) hasSteps = true;
      if (e.warnings.length > 0) hasWarnings = true;
      if (!e.reviewed) hasUnreviewed = true;
    }
    return {
      hasSteps,
      hasWarnings,
      difficulties: [...diffs],
      hasUnreviewed,
    };
  }, [data]);

  const baxingResult = useMemo(() => analyzeBaxingInput(baxingInput), [baxingInput]);

  const markSaveStatus = (itemKey: string, ok: boolean) => {
    setFailedKeys((prev) => {
      const has = prev.has(itemKey);
      if (ok && !has) return prev;
      if (!ok && has) return prev;
      const next = new Set(prev);
      if (ok) next.delete(itemKey);
      else next.add(itemKey);
      return next;
    });
  };

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      const enabled = !next.has(id);
      if (enabled) next.add(id);
      else next.delete(id);
      const ok = writeBookmarkItem(id, enabled);
      markSaveStatus(`bookmark:${id}`, ok);
      return next;
    });
  };

  const toggleMastered = (id: string) => {
    setMastered((prev) => {
      const next = new Set(prev);
      const enabled = !next.has(id);
      if (enabled) next.add(id);
      else next.delete(id);
      const ok = writeMasteredItem(id, enabled);
      markSaveStatus(`mastered:${id}`, ok);
      return next;
    });
  };

  const updateNote = (entryId: string, val: string) => {
    // 即使编辑的是默认展示的首条（selectedEntryId 原为 null），也立即锁死当前 ID，彻底防止串章
    setSelectedEntryId((cur) => (cur === entryId ? cur : entryId));
    setNotes((prev) => {
      const next = { ...prev };
      if (val) next[entryId] = val;
      else delete next[entryId];
      const ok = writeNoteItem(entryId, val);
      markSaveStatus(`note:${entryId}`, ok);
      return next;
    });
  };

  const storageError =
    failedKeys.size > 0
      ? `有 ${failedKeys.size} 项本地更改未能写入浏览器存储（可能空间已满或被隐私模式限制），当前草稿仅保留在内存中，刷新后将丢失，请立即导出备份。`
      : null;

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600);
    } catch {
      // ignore clipboard error
    }
  };

  const handleExportNotes = () => {
    if (!data) return;
    const picked = data.entries.filter(
      (e) => bookmarks.has(e.id) || mastered.has(e.id) || Boolean(notes[e.id]?.trim()),
    );
    const lines: string[] = [
      `# 《改命记实录》个人研习笔记导出`,
      ``,
      `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
      `- 已掌握：${mastered.size} / ${data.entries.length} 条`,
      `- 已收藏：${bookmarks.size} 条`,
      ``,
    ];
    if (picked.length === 0) {
      lines.push('暂无收藏、已掌握或手写笔记条目。请先在知识库中标记或记录心得后再导出。');
    } else {
      for (const e of picked) {
        const statusTags = [
          bookmarks.has(e.id) ? '已收藏' : null,
          mastered.has(e.id) ? '已掌握' : null,
        ].filter(Boolean);
        lines.push(`## ${e.chapterLabel} · ${e.title}${statusTags.length ? ` [${statusTags.join(' / ')}]` : ''}`);
        lines.push(`> ${e.summary}`);
        lines.push('');
        if (e.keyPoints.length) {
          lines.push('**核心要点**');
          for (const kp of e.keyPoints) lines.push(`- ${kp}`);
          lines.push('');
        }
        if (e.actionSteps.length) {
          lines.push('**实操步骤 / 口诀**');
          for (const st of e.actionSteps) lines.push(`- ${st}`);
          lines.push('');
        }
        if (notes[e.id]?.trim()) {
          lines.push('**我的实操心得**');
          lines.push(notes[e.id].trim());
          lines.push('');
        }
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `改命记实录-个人干货笔记-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="wisdom-card flex flex-col items-center justify-center py-24 text-center">
        <div className="font-serif-cn text-xl font-bold">
          正在载入《改命记实录》个人干货知识库...
        </div>
        <p className="mt-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
          正在读取道/术/篇外/番外结构化知识卡片、五大速查工具与全书章节索引
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        className="rounded-2xl p-6 text-sm"
        style={{
          background: 'var(--accent-cinnabar-soft)',
          border: '1px solid var(--accent-cinnabar)',
          color: 'var(--accent-cinnabar)',
        }}
      >
        <strong>改命知识库载入失败：</strong>
        {error ?? '数据文件不存在'}
      </div>
    );
  }

  const coveragePct = Math.round(
    (data.meta.reviewedCount / Math.max(1, data.meta.totalChaptersInBook)) * 100,
  );
  const masteredPct = Math.round(
    (mastered.size / Math.max(1, data.entries.length)) * 100,
  );

  const selectedBranchInfo =
    BRANCH_CLOTHING_PICKER.find((b) => b.branch === selectedBranch) ??
    BRANCH_CLOTHING_PICKER[0];

  const xiangshuGroups = ['全部', '腰背与骨骼', '肠胃消化', '头眼心与情绪', '晕车与止痛'];
  const filteredRecipes = data.quickRefs.xiangshu.recipes.filter((r) => {
    if (xiangshuGroup !== '全部' && r.symptomGroup !== xiangshuGroup) return false;
    const q = xiangshuQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.symptom.toLowerCase().includes(q) ||
      r.formula.toLowerCase().includes(q) ||
      r.note.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* 模块头部 Hero */}
      <section
        className="wisdom-card p-5 sm:p-6"
        style={{
          background:
            'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)',
        }}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="seal-tag">
                <Sparkles className="h-3.5 w-3.5" />
                《改命记实录》· 道之光
              </span>
              <span
                className="rounded-md px-2.5 py-0.5 text-xs font-medium"
                style={{
                  background: 'var(--accent-jade-soft)',
                  color: 'var(--accent-jade)',
                }}
              >
                章节知识卡与原文检索
              </span>
              <span
                className="rounded-md px-2.5 py-0.5 text-xs font-medium"
                style={{
                  background: 'var(--accent-gold-soft)',
                  color: 'var(--accent-gold)',
                }}
              >
                又名《天眼风水师》
              </span>
            </div>

            <h1 className="font-serif-cn text-2xl font-bold tracking-wide sm:text-3xl">
              改命实录 · 个人干货知识库
            </h1>
            <p className="text-xs leading-6 sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
              {data.meta.scopeNote}
            </p>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[420px]">
            <MiniStat
              label="章节卡片"
              value={`${data.meta.curatedEntryCount} 篇`}
              sub={`精读 ${data.meta.reviewedCount} 篇`}
            />
            <MiniStat
              label="全书章节索引"
              value={`${data.meta.totalChaptersInBook} 章`}
              sub="正文 + 篇外 + 番外"
            />
            <MiniStat
              label="已掌握打卡"
              value={`${mastered.size} 条`}
              sub={`进度 ${masteredPct}%`}
              accent="var(--accent-jade)"
            />
            <MiniStat
              label="个人收藏"
              value={`${bookmarks.size} 条`}
              sub="本地自动保存"
              accent="var(--accent-cinnabar)"
            />
          </div>
        </div>

        {/* 主视图 3 Tab + 导出笔记按钮 */}
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4"
          style={{ borderTop: '1px solid var(--border-hairline)' }}
        >
          <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
            {(
              [
                {
                  id: 'entries',
                  label: `干货知识库 (${data.entries.length})`,
                  icon: BookOpen,
                },
                {
                  id: 'quickrefs',
                  label: '五大硬核速查台',
                  icon: Wrench,
                },
                {
                  id: 'chapters',
                  label: `全书目录索引 (${data.chapterIndex.length})`,
                  icon: ListTree,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = mainTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMainTab(t.id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
                  style={{
                    background: active ? 'var(--accent-cinnabar)' : 'var(--bg-surface)',
                    color: active ? '#fff' : 'var(--ink-secondary)',
                    border: active
                      ? '1px solid var(--accent-cinnabar)'
                      : '1px solid var(--border-hairline)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExportNotes}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition hover:opacity-90"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
            title="导出我收藏、掌握及记录过心得的条目为 Markdown"
          >
            <Download className="h-3.5 w-3.5" />
            导出个人笔记 (.md)
          </button>
        </div>
      </section>

      {/* ==================== TAB 1: 干货知识库 ==================== */}
      {mainTab === 'entries' && (
        <div className="space-y-4">
          {/* 8 大主题分类快捷网格 */}
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-9">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="flex cursor-pointer flex-col justify-between rounded-xl p-3 text-left transition"
              style={{
                background:
                  selectedCategory === 'all' ? 'var(--accent-cinnabar)' : 'var(--bg-surface)',
                color: selectedCategory === 'all' ? '#fff' : 'var(--ink-primary)',
                border:
                  selectedCategory === 'all'
                    ? '1px solid var(--accent-cinnabar)'
                    : '1px solid var(--border-hairline)',
              }}
            >
              <span className="text-xs font-bold">全部主题</span>
              <span
                className="font-mono-cn mt-1 text-[11px]"
                style={{
                  color: selectedCategory === 'all' ? 'rgba(255,255,255,0.85)' : 'var(--ink-muted)',
                }}
              >
                {data.entries.length} 条
              </span>
            </button>

            {data.categories.map((cat) => {
              const active = selectedCategory === cat.key;
              const palette = ACCENT_MAP[cat.accent];
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCategory(active ? 'all' : cat.key)}
                  className="flex cursor-pointer flex-col justify-between rounded-xl p-3 text-left transition hover:opacity-90"
                  style={{
                    background: active ? palette.soft : 'var(--bg-surface)',
                    border: active
                      ? `1px solid ${palette.color}`
                      : '1px solid var(--border-hairline)',
                  }}
                >
                  <span
                    className="truncate text-xs font-bold"
                    style={{ color: active ? palette.color : 'var(--ink-primary)' }}
                  >
                    {cat.shortLabel}
                  </span>
                  <span className="font-mono-cn mt-1 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {cat.entryCount} 条
                  </span>
                </button>
              );
            })}
          </section>

          {/* 检索与精细筛选条 */}
          <section className="wisdom-card p-3.5 sm:p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div
                className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-cinnabar)' }} />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜知识点、口诀、象数、八星、功法、章节号或自己的笔记..."
                  className="w-full bg-transparent text-sm outline-none sm:text-xs"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="cursor-pointer rounded p-0.5 hover:opacity-70"
                    aria-label="清空搜索"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} />
                {SERIES_OPTIONS.map((opt) => {
                  const active = selectedSeries === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSelectedSeries(opt.key)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition"
                      style={{
                        background: active ? 'var(--accent-gold-soft)' : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-gold)' : 'var(--ink-secondary)',
                        border: active
                          ? '1px solid var(--accent-gold)'
                          : '1px solid var(--border-hairline)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { k: 'all', label: '全部条目', show: true },
                    { k: 'hasSteps', label: '含实操步骤/配方', show: filterAvailability.hasSteps },
                    { k: 'hasWarnings', label: '含禁忌避坑', show: filterAvailability.hasWarnings },
                    { k: 'bookmarked', label: `我的收藏 (${bookmarks.size})`, show: true },
                    { k: 'unmastered', label: '未掌握', show: true },
                  ] as const
                )
                  .filter((f) => f.show)
                  .map((f) => (
                  <button
                    key={f.k}
                    type="button"
                    onClick={() => setSpecialFilter(f.k)}
                    className="cursor-pointer rounded-md px-2 py-1 font-medium transition"
                    style={{
                      background:
                        specialFilter === f.k ? 'var(--accent-jade-soft)' : 'transparent',
                      color:
                        specialFilter === f.k ? 'var(--accent-jade)' : 'var(--ink-muted)',
                      border:
                        specialFilter === f.k
                          ? '1px solid var(--accent-jade)'
                          : '1px solid var(--border-hairline)',
                    }}
                  >
                    {f.label}
                  </button>
                ))}

                {filterAvailability.difficulties.length > 1 && (
                  <select
                    value={selectedDifficulty}
                    onChange={(e) =>
                      setSelectedDifficulty(e.target.value as GaimingDifficulty | 'all')
                    }
                    className="cursor-pointer rounded-md px-2 py-1 text-[11px] outline-none"
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--ink-secondary)',
                      border: '1px solid var(--border-hairline)',
                    }}
                    aria-label="按难度筛选"
                  >
                    <option value="all">全部层级</option>
                    {filterAvailability.difficulties.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2" style={{ color: 'var(--ink-muted)' }}>
                <span>匹配 {filteredEntries.length} 条</span>
                <button
                  type="button"
                  onClick={() => setSortOrder((s) => (s === 'asc' ? 'desc' : 'asc'))}
                  className="cursor-pointer rounded-md px-2 py-1 font-medium"
                  style={{
                    background: 'var(--bg-elevated)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {sortOrder === 'asc' ? '按章节正序 ↑' : '按章节倒序 ↓'}
                </button>
              </div>
            </div>
          </section>

          {/* 双栏主视图：左列表 + 右研读 */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* 左侧条目列表 */}
            <div className="space-y-2 lg:col-span-5">
              {filteredEntries.length === 0 ? (
                <div className="wisdom-card p-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                  当前筛选条件下暂无匹配知识点，试试放宽筛选或更换关键词。
                </div>
              ) : (
                <div className="max-h-[72vh] space-y-2 overflow-y-auto pr-0.5 lg:max-h-[78vh]">
                  {filteredEntries.slice(0, visibleEntryCount).map((entry) => {
                    const selected = activeEntry?.id === entry.id;
                    const cat = categoryMap.get(entry.category);
                    const palette = cat ? ACCENT_MAP[cat.accent] : ACCENT_MAP.gold;
                    const isMarked = bookmarks.has(entry.id);
                    const isDone = mastered.has(entry.id);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setSelectedEntryId(entry.id);
                          setMobileDetailOpen(true);
                        }}
                        className="w-full cursor-pointer rounded-2xl p-3.5 text-left transition"
                        style={{
                          background: selected ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                          border: selected
                            ? `1.5px solid ${palette.color}`
                            : '1px solid var(--border-hairline)',
                          boxShadow: selected ? 'var(--shadow-card)' : 'none',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="font-mono-cn rounded px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{ background: palette.soft, color: palette.color }}
                            >
                              {entry.chapterLabel}
                            </span>
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px]"
                              style={{
                                background: 'var(--bg-subtle)',
                                color: 'var(--ink-secondary)',
                              }}
                            >
                              {entry.seriesLabel.split(' · ')[0]}
                            </span>
                            {entry.actionSteps.length > 0 && (
                              <span
                                className="rounded px-1.5 py-0.5 text-[10px]"
                                style={{
                                  background: 'var(--accent-jade-soft)',
                                  color: 'var(--accent-jade)',
                                }}
                              >
                                实操
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {isMarked && (
                              <Bookmark
                                className="h-3.5 w-3.5 fill-current"
                                style={{ color: 'var(--accent-cinnabar)' }}
                              />
                            )}
                            {isDone && (
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                style={{ color: 'var(--accent-jade)' }}
                              />
                            )}
                          </div>
                        </div>

                        <div className="font-serif-cn mt-2 text-sm font-bold leading-snug">
                          {entry.title}
                        </div>
                        <p
                          className="mt-1 line-clamp-2 text-xs leading-5"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {entry.summary}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {entry.tags.slice(0, 4).map((t) => (
                            <span
                              key={t}
                              className="rounded px-1.5 py-0.5 text-[10px]"
                              style={{
                                background: 'var(--bg-page)',
                                color: 'var(--ink-muted)',
                              }}
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                  {filteredEntries.length > visibleEntryCount && (
                    <div className="flex items-center justify-center gap-2 py-2">
                      <button
                        type="button"
                        onClick={() => setVisibleEntryCount((c) => c + 60)}
                        className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90"
                        style={{
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-strong)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        加载更多（已显示 {visibleEntryCount} / {filteredEntries.length} 条）
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleEntryCount(filteredEntries.length)}
                        className="cursor-pointer rounded-xl px-3 py-2 text-xs font-medium transition hover:opacity-80"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        展开全部
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 右侧粘性详情面板（桌面常驻；手机端以全屏弹层展示） */}
            <div className="hidden lg:col-span-7 lg:block">
              {activeEntry ? (
                <div className="sticky top-20">
                  <EntryDetailCard
                    entry={activeEntry}
                    categoryLabel={categoryMap.get(activeEntry.category)?.label ?? activeEntry.category}
                    isBookmarked={bookmarks.has(activeEntry.id)}
                    isMastered={mastered.has(activeEntry.id)}
                    noteValue={notes[activeEntry.id] ?? ''}
                    copiedKey={copiedKey}
                    onToggleBookmark={() => toggleBookmark(activeEntry.id)}
                    onToggleMastered={() => toggleMastered(activeEntry.id)}
                    onChangeNote={(entryId, val) => updateNote(entryId, val)}
                    storageError={storageError}
                    onExportNotes={handleExportNotes}
                    onCopy={handleCopy}
                    onTagClick={(tag) => setQuery(tag)}
                  />
                </div>
              ) : null}
            </div>
          </div>

          {/* 手机端详情抽屉 */}
          {mobileDetailOpen && activeEntry && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs lg:hidden"
              onClick={() => setMobileDetailOpen(false)}
            >
              <div
                className="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl p-3"
                style={{ background: 'var(--bg-page)' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    章节卡片
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg"
                    style={{ background: 'var(--bg-surface)' }}
                    aria-label="关闭详情"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <EntryDetailCard
                  entry={activeEntry}
                  categoryLabel={categoryMap.get(activeEntry.category)?.label ?? activeEntry.category}
                  isBookmarked={bookmarks.has(activeEntry.id)}
                  isMastered={mastered.has(activeEntry.id)}
                  noteValue={notes[activeEntry.id] ?? ''}
                  copiedKey={copiedKey}
                  onToggleBookmark={() => toggleBookmark(activeEntry.id)}
                  onToggleMastered={() => toggleMastered(activeEntry.id)}
                  onChangeNote={(entryId, val) => updateNote(entryId, val)}
                  storageError={storageError}
                  onExportNotes={handleExportNotes}
                  onCopy={handleCopy}
                  onTagClick={(tag) => {
                    setQuery(tag);
                    setMobileDetailOpen(false);
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: 五大硬核速查台 ==================== */}
      {mainTab === 'quickrefs' && (
        <div className="space-y-4">
          {/* 子 Tab */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'xiangshu', label: '八卦象数配方速查', icon: Hash },
                { id: 'baxing', label: '八星磁场 & 吉凶位测算', icon: Compass },
                { id: 'gongfa', label: '功法导引动作库', icon: HeartPulse },
                { id: 'wuxing', label: '五行穿衣 & 九宫方位', icon: Shirt },
                { id: 'redlines', label: '头像姓名 & 修心红线', icon: ShieldAlert },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = quickSubTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setQuickSubTab(sub.id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
                  style={{
                    background: active ? 'var(--accent-jade)' : 'var(--bg-surface)',
                    color: active ? '#fff' : 'var(--ink-secondary)',
                    border: active
                      ? '1px solid var(--accent-jade)'
                      : '1px solid var(--border-hairline)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
              );
            })}
          </div>

          {/* 2.1 八卦象数疗法速查 */}
          {quickSubTab === 'xiangshu' && (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <RuleBox
                  title="念法铁律（必看）"
                  items={data.quickRefs.xiangshu.readingRules}
                  accent="var(--accent-jade)"
                  soft="var(--accent-jade-soft)"
                />
                <RuleBox
                  title="停止红线（安全底线）"
                  items={data.quickRefs.xiangshu.stopWarnings}
                  accent="var(--accent-cinnabar)"
                  soft="var(--accent-cinnabar-soft)"
                />
                <RuleBox
                  title="无效常见原因排查"
                  items={data.quickRefs.xiangshu.ineffectiveReasons}
                  accent="var(--accent-gold)"
                  soft="var(--accent-gold-soft)"
                />
              </div>

              <div className="wisdom-card p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-serif-cn text-lg font-bold">
                      原书高频象数配方速查表（共 {filteredRecipes.length} 条）
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      均摘自《改命记实录》番外 1-1/1-2/1-3 及正文对应章节，仅供参考调理，遇急重症请务必及时就医。
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-2 rounded-xl px-3 py-1.5"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    <Search className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
                    <input
                      type="text"
                      value={xiangshuQuery}
                      onChange={(e) => setXiangshuQuery(e.target.value)}
                      placeholder="搜症状或数字，如 腰痛 / 胃 / 鼻炎 / 070"
                      className="w-52 bg-transparent text-xs outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {xiangshuGroups.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setXiangshuGroup(g)}
                      className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium"
                      style={{
                        background:
                          xiangshuGroup === g ? 'var(--accent-cinnabar)' : 'var(--bg-elevated)',
                        color: xiangshuGroup === g ? '#fff' : 'var(--ink-secondary)',
                      }}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredRecipes.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between rounded-xl p-3.5"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              background: 'var(--bg-surface)',
                              color: 'var(--accent-jade)',
                            }}
                          >
                            {r.symptomGroup}
                          </span>
                          <span className="font-mono-cn text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            {r.chapterLabel}
                          </span>
                        </div>
                        <div className="mt-2 text-sm font-bold">{r.symptom}</div>
                        <div
                          className="font-mono-cn mt-2 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm font-bold tracking-wider"
                          style={{
                            background: 'var(--bg-surface)',
                            color: 'var(--accent-cinnabar)',
                            border: '1px solid var(--border-hairline)',
                          }}
                        >
                          <span>{r.formula}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(r.id, `${r.symptom}：${r.formula}`)}
                            className="cursor-pointer rounded p-1 hover:opacity-75"
                            title="复制象数配方"
                          >
                            {copiedKey === r.id ? (
                              <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-jade)' }} />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] leading-5" style={{ color: 'var(--ink-secondary)' }}>
                        {r.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2.2 八星数字磁场与吉凶位 */}
          {quickSubTab === 'baxing' && (
            <div className="space-y-4">
              {/* 交互式数字磁场速查小工具 */}
              <section className="wisdom-card p-5">
                <h2 className="font-serif-cn text-lg font-bold">
                  八星数字磁场即时拆解器（手机号 / 微信号 / 车牌数字）
                </h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  严格按原书第 358 / 488 / 490 / 841 / 915 章八星口诀：自动忽略 0 与 5 拆出相邻数字对（尾号权重最高），仅供传统文化研习参考，切忌焦虑执迷。
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={baxingInput}
                    onChange={(e) => setBaxingInput(e.target.value)}
                    placeholder="输入一串数字试试，例如 1391987 或 7999 或 141"
                    className="font-mono-cn flex-1 rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {['1419', '7999', '16169', '131487'].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setBaxingInput(sample)}
                        className="font-mono-cn cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium"
                        style={{
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        示例 {sample}
                      </button>
                    ))}
                  </div>
                </div>

                {baxingResult.pairs.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {baxingResult.pairs.map((p, idx) => {
                        const isTail = idx === baxingResult.pairs.length - 1;
                        return (
                          <div
                            key={`${p.pair}-${idx}`}
                            className="rounded-xl px-3 py-2 text-xs"
                            style={{
                              background:
                                p.polarity === '吉'
                                  ? 'var(--accent-jade-soft)'
                                  : 'var(--accent-cinnabar-soft)',
                              border: `1px solid ${
                                p.polarity === '吉'
                                  ? 'var(--accent-jade)'
                                  : 'var(--accent-cinnabar)'
                              }`,
                            }}
                          >
                            <div className="flex items-center gap-1.5 font-bold">
                              <span className="font-mono-cn">{p.pair}</span>
                              <span>{p.star}</span>
                              <span className="text-[10px] opacity-80">({p.element})</span>
                              {isTail && (
                                <span
                                  className="rounded px-1 text-[10px] text-white"
                                  style={{ background: 'var(--accent-gold)' }}
                                >
                                  尾号最强
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                              {p.brief}
                            </div>
                            <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--accent-gold)' }}>
                              化解/发挥：{p.remedy}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {(baxingResult.endsWithNine || baxingResult.sevenCount > 0) && (
                      <div
                        className="rounded-xl p-3 text-xs leading-6"
                        style={{
                          background: 'var(--accent-gold-soft)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        <strong>原书细节提示：</strong>
                        {baxingResult.endsWithNine && (
                          <span> 尾号含「9」代表精力投入大、较劳累（若多重叠加如 99/999 压力更重）；</span>
                        )}
                        {baxingResult.sevenCount > 0 && (
                          <span>
                            {' '}
                            若用于车牌号，含 {baxingResult.sevenCount} 个「7」（第 423 章提及车牌中 7 易对应位置小剐蹭）。
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* 吉凶位三要素 & 手机车牌要点 */}
              <div className="grid gap-3 md:grid-cols-2">
                <RuleBox
                  title="阳宅吉凶位三要素 & 八星掌中诀"
                  items={data.quickRefs.baxing.threeElementsRule}
                  accent="var(--accent-gold)"
                  soft="var(--accent-gold-soft)"
                />
                <RuleBox
                  title="手机号、车牌号与河图/外五行原则"
                  items={data.quickRefs.baxing.phoneAndPlateNotes}
                  accent="var(--accent-indigo)"
                  soft="var(--accent-indigo-soft)"
                />
              </div>

              {/* 四吉星 / 四凶星完整对照 */}
              <div className="grid gap-3 md:grid-cols-2">
                {data.quickRefs.baxing.stars.map((s) => {
                  const isGood = s.polarity === '四吉星';
                  return (
                    <div key={s.name} className="wisdom-card p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-serif-cn text-base font-bold">{s.name}</span>
                          <span
                            className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              background: isGood
                                ? 'var(--accent-jade-soft)'
                                : 'var(--accent-cinnabar-soft)',
                              color: isGood
                                ? 'var(--accent-jade)'
                                : 'var(--accent-cinnabar)',
                            }}
                          >
                            {s.polarity}
                          </span>
                        </div>
                        <div className="font-mono-cn text-xs font-bold" style={{ color: 'var(--accent-gold)' }}>
                          {s.pairs.join(' · ')}
                        </div>
                      </div>
                      <p className="mt-2 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink-primary)' }}>特质：</strong>
                        {s.traits}
                      </p>
                      <p className="mt-1 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink-primary)' }}>健康留意：</strong>
                        {s.healthNote}
                      </p>
                      <p className="mt-1 text-xs leading-6" style={{ color: 'var(--accent-jade)' }}>
                        <strong>化解与正向发挥：</strong>
                        {s.remedyNote}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2.3 道门功法与日常养生动作库 */}
          {quickSubTab === 'gongfa' && (
            <div className="grid gap-4 md:grid-cols-2">
              {data.quickRefs.gongfa.map((g) => (
                <article key={g.id} className="wisdom-card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif-cn text-lg font-bold">{g.name}</h3>
                    <span
                      className="font-mono-cn shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        background: 'var(--accent-jade-soft)',
                        color: 'var(--accent-jade)',
                      }}
                    >
                      {g.chapterLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                    <strong style={{ color: 'var(--ink-primary)' }}>功效目标：</strong>
                    {g.goal}
                  </p>

                  <div
                    className="mt-3 flex-1 rounded-xl p-3.5"
                    style={{ background: 'var(--bg-elevated)' }}
                  >
                    <div
                      className="mb-2 text-xs font-bold"
                      style={{ color: 'var(--accent-jade)' }}
                    >
                      动作要点与步骤
                    </div>
                    <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-6">
                      {g.steps.map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                  </div>

                  {g.cautions.length > 0 && (
                    <div
                      className="mt-3 rounded-xl p-3 text-xs leading-5"
                      style={{
                        background: 'var(--accent-cinnabar-soft)',
                        color: 'var(--accent-cinnabar)',
                      }}
                    >
                      <strong>注意事项：</strong>
                      {g.cautions.join('；')}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {/* 2.4 五行穿衣法 & 九宫方位速记 */}
          {quickSubTab === 'wuxing' && (
            <div className="grid gap-4 lg:grid-cols-12">
              {/* 左：交互式 12 地支穿衣助手 */}
              <section className="wisdom-card p-5 lg:col-span-7">
                <h2 className="font-serif-cn text-lg font-bold">
                  五行助运穿衣法（第 379 / 383 / 491 章）
                </h2>
                <p className="mt-1 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                  {data.quickRefs.wuxingClothing.overview}
                </p>

                <div className="mt-4">
                  <div className="mb-2 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    点选当日地支（查万年历日支，如甲寅日选「寅」）：
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                    {BRANCH_CLOTHING_PICKER.map((item) => {
                      const active = item.branch === selectedBranch;
                      return (
                        <button
                          key={item.branch}
                          type="button"
                          onClick={() => setSelectedBranch(item.branch)}
                          className="cursor-pointer rounded-xl px-2 py-2 text-center transition"
                          style={{
                            background: active ? 'var(--accent-cinnabar)' : 'var(--bg-elevated)',
                            color: active ? '#fff' : 'var(--ink-primary)',
                            border: active
                              ? '1px solid var(--accent-cinnabar)'
                              : '1px solid var(--border-hairline)',
                          }}
                        >
                          <div className="font-serif-cn text-sm font-bold">
                            {item.branch}日
                          </div>
                          <div className="text-[10px] opacity-80">
                            {item.zodiac} · {item.dayElement}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 选中日支推荐卡 */}
                <div
                  className="mt-4 rounded-2xl p-4"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className="h-10 w-10 shrink-0 rounded-xl shadow-xs"
                      style={{
                        background: selectedBranchInfo.bestHex,
                        border: '1px solid var(--border-strong)',
                      }}
                    />
                    <div>
                      <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        {selectedBranchInfo.branch}（{selectedBranchInfo.zodiac}）日 · 天时属
                        {selectedBranchInfo.dayElement}
                      </div>
                      <div className="font-serif-cn text-base font-bold">
                        最吉助运色：{selectedBranchInfo.bestColor}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                    <div>
                      <strong style={{ color: 'var(--ink-primary)' }}>原理：</strong>
                      {selectedBranchInfo.reason}
                    </div>
                    <div>
                      <strong style={{ color: 'var(--accent-jade)' }}>次选比和色：</strong>
                      {selectedBranchInfo.sameColor}
                    </div>
                    <div>
                      <strong style={{ color: 'var(--accent-cinnabar)' }}>尽量避开：</strong>
                      {selectedBranchInfo.avoidColor}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                  <div className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                    进阶用法要点（上下内外生克 & 灰色归属）：
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    {data.quickRefs.wuxingClothing.usageGuide.map((u, idx) => (
                      <li key={idx}>{u}</li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* 右：上南下北九宫方位可视化速记 */}
              <section className="wisdom-card p-5 lg:col-span-5">
                <h2 className="font-serif-cn text-lg font-bold">
                  洛书九宫五行方位速记图（第 114 章）
                </h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  全书最核心的一张图：看风水、八星、头像、面相、经络均通用（上南下北、左东右西）。
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {LUOSHU_GRID.map((cell) => (
                    <div
                      key={cell.num}
                      className="rounded-xl p-2.5 text-center"
                      style={{
                        background: cell.bg,
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                        <span>{cell.dir}</span>
                        <span className="font-bold" style={{ color: cell.color }}>
                          {cell.el}
                        </span>
                      </div>
                      <div
                        className="font-serif-cn mt-1 text-xl font-bold"
                        style={{ color: cell.color }}
                      >
                        {cell.trigram} {cell.num}
                      </div>
                      <div className="mt-1 text-[10px] leading-4" style={{ color: 'var(--ink-secondary)' }}>
                        {cell.body}
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="mt-4 rounded-xl p-3.5 text-xs leading-6"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  <div className="font-bold" style={{ color: 'var(--accent-gold)' }}>
                    九宫记忆口诀
                  </div>
                  <ul className="mt-1 list-disc space-y-1 pl-4" style={{ color: 'var(--ink-secondary)' }}>
                    {data.quickRefs.wuxingClothing.palaceMnemonic.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          )}

          {/* 2.5 头像面相 & 修心红线 */}
          {quickSubTab === 'redlines' && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <RuleBox
                  title="头像五层分析法与常见避坑（第 230/244/821 章）"
                  items={data.quickRefs.avatarAndRedlines.avatarPrinciples}
                  accent="var(--accent-indigo)"
                  soft="var(--accent-indigo-soft)"
                />
                <RuleBox
                  title="姓名阴阳与避坑要点（第 148 章）"
                  items={data.quickRefs.avatarAndRedlines.nameTaboos}
                  accent="var(--accent-gold)"
                  soft="var(--accent-gold-soft)"
                />
              </div>

              <section className="wisdom-card p-5">
                <div className="mb-3 flex items-center gap-2">
                  <Flame className="h-5 w-5" style={{ color: 'var(--accent-cinnabar)' }} />
                  <h2 className="font-serif-cn text-lg font-bold">
                    全书核心修心红线（不走偏的压舱石）
                  </h2>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {data.quickRefs.avatarAndRedlines.coreRedlines.map((r, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl p-4"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderLeft: '3px solid var(--accent-cinnabar)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif-cn text-sm font-bold">{r.title}</span>
                        <span
                          className="font-mono-cn rounded px-1.5 py-0.5 text-[10px]"
                          style={{
                            background: 'var(--bg-surface)',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          {r.chapterLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
                        {r.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: 全书目录索引 ==================== */}
      {mainTab === 'chapters' && (
        <section className="wisdom-card p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif-cn text-lg font-bold">
                全书 {data.chapterIndex.length} 章 · 目录与原文检索
              </h2>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                匹配 {filteredChapters.length} 章。选择原始 TXT 后可查正文，文件仅在当前页面内存中使用。
              </p>
            </div>

            <div
              className="flex items-center gap-2 rounded-xl px-3 py-1.5"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <Search className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
              <input
                type="text"
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder={source.length ? '搜章节、标签或正文' : '搜章节号、标题或标签'}
                className="w-48 bg-transparent text-xs outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs" role="status">
            {source.length ? (
              <>
                已载入 {source.length} 章正文
                <button type="button" className="underline" onClick={() => setSource([])}>卸载原文</button>
              </>
            ) : (
              <label className="cursor-pointer underline">
                选择《改命记实录》TXT
                <input type="file" accept=".txt" className="sr-only" disabled={sourceStatus === '读取中…'}
                  onChange={async event => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (!file) return;
                    if (file.size > 20 * 1024 * 1024) {
                      setSourceStatus('文件超过 20 MB 上限，请确认选择的是原始《改命记实录》TXT。');
                      return;
                    }
                    setSourceStatus('读取中…');
                    try {
                      setSource(await readGaimingSource(await file.arrayBuffer(), data.meta.sourceSha256, data.chapterIndex.length));
                      setSourceStatus('');
                    } catch (error) {
                      setSourceStatus(error instanceof Error ? error.message : '文件读取失败');
                    }
                  }}
                />
              </label>
            )}
            {sourceStatus}
          </div>
          {/* 进度条 */}
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              <span>逐章精读进度</span>
              <span className="font-mono-cn">
                {data.meta.reviewedCount} / {data.meta.totalChaptersInBook} ({coveragePct}%)
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ background: 'var(--bg-elevated)' }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${coveragePct}%`,
                  background: 'var(--accent-jade)',
                }}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['全部', '正文', '篇外', '番外'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setChapterGroupFilter(g)}
                  className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium"
                  style={{
                    background:
                      chapterGroupFilter === g ? 'var(--accent-cinnabar)' : 'var(--bg-elevated)',
                    color: chapterGroupFilter === g ? '#fff' : 'var(--ink-secondary)',
                  }}
                >
                  {g}
                </button>
              ))}
            </div>

            {filterAvailability.hasUnreviewed && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(
                  [
                    { k: 'all', label: '全部状态' },
                    { k: 'reviewed', label: '逐章精读' },
                    { k: 'first', label: '其他知识卡' },
                    { k: 'story', label: '正文摘录' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.k}
                    type="button"
                    onClick={() => setChapterKind(st.k)}
                    className="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      background:
                        chapterKind === st.k ? 'var(--accent-jade-soft)' : 'transparent',
                      color:
                        chapterKind === st.k ? 'var(--accent-jade)' : 'var(--ink-muted)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 max-h-[65vh] overflow-y-auto">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {filteredChapters.slice(0, visibleChapterCount).map((ch) => (
                <div
                  key={ch.chapterIndex}
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                  style={{
                    background: ch.curated ? 'var(--bg-elevated)' : 'var(--bg-page)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-mono-cn text-[10px] font-semibold"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {ch.chapterLabel}
                      </span>
                      <span
                        className="rounded px-1 py-0.5 text-[9px]"
                        style={{
                          background: 'var(--bg-surface)',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        {ch.sectionGroup}
                      </span>
                    </div>
                    <div className="truncate text-xs font-medium">{ch.title}</div>
                    {!!matches[ch.chapterIndex - 1]?.length && (
                      <details className="mt-1 text-xs leading-6">
                        <summary className="cursor-pointer" style={{ color: 'var(--accent-jade)' }}>
                          查看原文 · {matches[ch.chapterIndex - 1].length} 段
                        </summary>
                        {matches[ch.chapterIndex - 1].map((line, i) => <p key={i} className="mb-2 break-words">{line}</p>)}
                      </details>
                    )}
                  </div>
                  {ch.curated && ch.entryId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSelectedSeries('all');
                        setSelectedDifficulty('all');
                        setSpecialFilter('all');
                        setQuery('');
                        setSelectedEntryId(ch.entryId);
                        setMainTab('entries');
                        setMobileDetailOpen(true);
                      }}
                      className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
                      style={{ background: 'var(--accent-jade)' }}
                    >
                      查看卡片 →
                    </button>
                  ) : (
                    <span
                      className="shrink-0 text-[10px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      剧情章
                    </span>
                  )}
                </div>
              ))}
            </div>
            {filteredChapters.length > visibleChapterCount && (
              <div className="mt-3 flex items-center justify-center gap-2 py-2">
                <button
                  type="button"
                  onClick={() => setVisibleChapterCount((c) => c + 90)}
                  className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  加载更多目录（已显示 {visibleChapterCount} / {filteredChapters.length} 章）
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleChapterCount(filteredChapters.length)}
                  className="cursor-pointer rounded-xl px-3 py-2 text-xs font-medium transition hover:opacity-80"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  展开全部
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
}) {
  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
      }}
    >
      <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
        {label}
      </div>
      <div
        className="font-serif-cn mt-0.5 text-base font-bold"
        style={{ color: accent ?? 'var(--ink-primary)' }}
      >
        {value}
      </div>
      <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
        {sub}
      </div>
    </div>
  );
}

function RuleBox({
  title,
  items,
  accent,
  soft,
}: {
  title: string;
  items: string[];
  accent: string;
  soft: string;
}) {
  return (
    <div className="wisdom-card p-4">
      <div
        className="mb-2.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold"
        style={{ background: soft, color: accent }}
      >
        <BookMarked className="h-3.5 w-3.5" />
        {title}
      </div>
      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-6" style={{ color: 'var(--ink-secondary)' }}>
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function EntryDetailCard({
  entry,
  categoryLabel,
  isBookmarked,
  isMastered,
  noteValue,
  copiedKey,
  onToggleBookmark,
  onToggleMastered,
  onChangeNote,
  storageError,
  onExportNotes,
  onCopy,
  onTagClick,
}: {
  entry: GaimingEntry;
  categoryLabel: string;
  isBookmarked: boolean;
  isMastered: boolean;
  noteValue: string;
  copiedKey: string | null;
  onToggleBookmark: () => void;
  onToggleMastered: () => void;
  onChangeNote: (entryId: string, val: string) => void;
  storageError: string | null;
  onExportNotes: () => void;
  onCopy: (key: string, text: string) => void;
  onTagClick: (tag: string) => void;
}) {
  const copyPayload = [
    `${entry.chapterLabel} ${entry.title}`,
    `主旨：${entry.summary}`,
    ...entry.keyPoints.map((k, i) => `${i + 1}. ${k}`),
    ...(entry.actionSteps.length ? ['实操：', ...entry.actionSteps] : []),
  ].join('\n');

  return (
    <article className="wisdom-card max-h-[78vh] space-y-4 overflow-y-auto p-5">
      {/* 头部标题与操作 */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="seal-tag">{entry.chapterLabel}</span>
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-medium"
              style={{
                background: 'var(--accent-gold-soft)',
                color: 'var(--accent-gold)',
              }}
            >
              {categoryLabel}
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-[11px]"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--ink-secondary)',
              }}
            >
              {entry.seriesLabel} · {entry.difficulty}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleBookmark}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition"
              style={{
                background: isBookmarked ? 'var(--accent-cinnabar-soft)' : 'var(--bg-elevated)',
                color: isBookmarked ? 'var(--accent-cinnabar)' : 'var(--ink-secondary)',
                border: isBookmarked
                  ? '1px solid var(--accent-cinnabar)'
                  : '1px solid var(--border-hairline)',
              }}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? '已收藏' : '收藏'}
            </button>

            <button
              type="button"
              onClick={onToggleMastered}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition"
              style={{
                background: isMastered ? 'var(--accent-jade-soft)' : 'var(--bg-elevated)',
                color: isMastered ? 'var(--accent-jade)' : 'var(--ink-secondary)',
                border: isMastered
                  ? '1px solid var(--accent-jade)'
                  : '1px solid var(--border-hairline)',
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isMastered ? '已掌握' : '打卡'}
            </button>

            <button
              type="button"
              onClick={() => onCopy(entry.id, copyPayload)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs"
              style={{
                background: 'var(--bg-elevated)',
                color: 'var(--ink-secondary)',
              }}
              title="复制本条结构化干货"
            >
              {copiedKey === entry.id ? (
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-jade)' }} />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <h2 className="font-serif-cn text-xl font-bold leading-snug">{entry.title}</h2>

        {/* 核心主旨 */}
        <div
          className="rounded-xl p-3.5 text-sm leading-7"
          style={{
            background: 'var(--bg-elevated)',
            borderLeft: '3px solid var(--accent-gold)',
            color: 'var(--ink-primary)',
          }}
        >
          {entry.summary}
        </div>
      </div>

      {/* 结构化干货要点 */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          {entry.reviewed ? '精读要点与出处' : entry.series === 'story' ? '自动摘录 · 请结合上下文阅读' : '阅读要点'}（{entry.keyPoints.length} 条）
        </h3>
        <ol className="space-y-2">
          {entry.keyPoints.map((kp, idx) => (
            <li
              key={idx}
              className="flex gap-2.5 rounded-xl p-3 text-xs leading-6"
              style={{
                background: 'var(--bg-page)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <span
                className="font-mono-cn mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                style={{
                  background: 'var(--accent-gold-soft)',
                  color: 'var(--accent-gold)',
                }}
              >
                {idx + 1}
              </span>
              <span className="flex-1">{kp}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 实操步骤 / 口诀 / 配方 */}
      {entry.actionSteps.length > 0 && (
        <section
          className="rounded-xl p-4"
          style={{
            background: 'var(--accent-jade-soft)',
            border: '1px solid var(--accent-jade)',
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <h3
              className="flex items-center gap-1.5 text-xs font-bold"
              style={{ color: 'var(--accent-jade)' }}
            >
              <Wrench className="h-3.5 w-3.5" />
              实操方法 · 口诀 · 配方
            </h3>
            <button
              type="button"
              onClick={() => onCopy(`${entry.id}-steps`, entry.actionSteps.join('\n'))}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium"
              style={{ color: 'var(--accent-jade)' }}
            >
              {copiedKey === `${entry.id}-steps` ? '已复制' : '复制步骤'}
            </button>
          </div>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-6">
            {entry.actionSteps.map((st, idx) => (
              <li key={idx}>{st}</li>
            ))}
          </ul>
        </section>
      )}

      {/* 禁忌与避坑提醒 */}
      {entry.warnings.length > 0 && (
        <section
          className="rounded-xl p-4"
          style={{
            background: 'var(--accent-cinnabar-soft)',
            border: '1px solid var(--accent-cinnabar)',
          }}
        >
          <h3
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--accent-cinnabar)' }}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            禁忌与避坑提醒
          </h3>
          <ul className="list-disc space-y-1 pl-4 text-xs leading-6">
            {entry.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      {/* 原书金句 */}
      {entry.quotes.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-xs font-bold tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            原书金句摘录
          </h3>
          <div className="space-y-1.5">
            {entry.quotes.map((q, idx) => (
              <blockquote
                key={idx}
                className="font-serif-cn rounded-xl px-3.5 py-2.5 text-sm leading-6"
                style={{
                  background: 'var(--bg-elevated)',
                  color: 'var(--ink-primary)',
                }}
              >
                「{q}」
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* 标签 */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {entry.tags.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => onTagClick(tag)}
            className="cursor-pointer rounded-lg px-2 py-1 text-[11px] transition hover:opacity-80"
            style={{
              background: 'var(--bg-elevated)',
              color: 'var(--ink-secondary)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            #{tag}
          </button>
        ))}
        <span className="ml-auto font-mono-cn text-[10px]" style={{ color: 'var(--ink-muted)' }}>
          原章约 {entry.wordCount.toLocaleString()} 字
        </span>
      </div>

      {/* 个人实操笔记（本地持久化） */}
      <section
        className="rounded-xl p-3.5"
        style={{
          background: 'var(--bg-page)',
          border: '1px dashed var(--border-strong)',
        }}
      >
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold">
          <NotebookPen className="h-3.5 w-3.5" style={{ color: 'var(--accent-indigo)' }} />
          我的实操验证与感悟（{storageError ? '当前未保存到本机' : '自动保存到本机浏览器'}）
        </label>
        <textarea
          value={noteValue}
          onChange={(e) => onChangeNote(entry.id, e.target.value)}
          rows={3}
          placeholder="记录你对照实践后的反馈、对应日期或补充理解..."
          className="w-full resize-y rounded-lg p-2.5 text-xs leading-6 outline-none"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
          }}
        />
        {storageError && (
          <div
            role="alert"
            className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[11px]"
            style={{
              background: 'var(--accent-cinnabar-soft)',
              color: 'var(--accent-cinnabar)',
              border: '1px solid var(--accent-cinnabar)',
            }}
          >
            <span>{storageError}</span>
            <button
              type="button"
              onClick={onExportNotes}
              className="shrink-0 cursor-pointer rounded px-2 py-0.5 font-semibold underline"
            >
              立即导出备份
            </button>
          </div>
        )}
      </section>
    </article>
  );
}
