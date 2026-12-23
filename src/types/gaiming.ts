export type GaimingCategoryKey =
  | 'dao-mindset'
  | 'fengshui'
  | 'divination'
  | 'digital-avatar'
  | 'xiangshu-daoyi'
  | 'qigong-energy'
  | 'face-wuxing'
  | 'psychology-cultivation';

export type GaimingSeriesKey =
  | 'dao'
  | 'shu'
  | 'pianwai'
  | 'fanwai'
  | 'main-core'
  | 'story';

export type GaimingDifficulty = '入门认知' | '日常实操' | '进阶心法';

export interface GaimingCategoryMeta {
  key: GaimingCategoryKey;
  label: string;
  shortLabel: string;
  description: string;
  accent: 'cinnabar' | 'gold' | 'jade' | 'indigo';
  entryCount: number;
}

export interface GaimingEntry {
  id: string;
  chapterIndex: number;
  chapterLabel: string;
  title: string;
  series: GaimingSeriesKey;
  seriesLabel: string;
  reviewed?: boolean;
  category: GaimingCategoryKey;
  tags: string[];
  difficulty: GaimingDifficulty;
  summary: string;
  keyPoints: string[];
  actionSteps: string[];
  warnings: string[];
  quotes: string[];
  wordCount: number;
}

export interface GaimingChapterIndexItem {
  chapterIndex: number;
  chapterLabel: string;
  title: string;
  sectionGroup: '正文' | '篇外' | '番外';
  curated: boolean;
  entryId: string | null;
  category: GaimingCategoryKey | null;
  tags: string[];
  wordCount: number;
}

export interface XiangshuRecipe {
  id: string;
  symptomGroup: '腰背与骨骼' | '肠胃消化' | '头眼心与情绪' | '晕车与止痛';
  symptom: string;
  formula: string;
  note: string;
  chapterLabel: string;
}

export interface BaxingStarRef {
  name: string;
  polarity: '四吉星' | '四凶星';
  pairs: string[];
  traits: string;
  healthNote: string;
  remedyNote: string;
}

export interface GongfaPracticeRef {
  id: string;
  name: string;
  chapterLabel: string;
  goal: string;
  steps: string[];
  cautions: string[];
}

export interface WuxingClothingRule {
  branchGroup: string;
  season: string;
  element: '木' | '火' | '土' | '金' | '水';
  color: string;
  direction: string;
  colorHex: string;
  note: string;
}

export interface GaimingQuickRefs {
  xiangshu: {
    readingRules: string[];
    stopWarnings: string[];
    ineffectiveReasons: string[];
    recipes: XiangshuRecipe[];
  };
  baxing: {
    threeElementsRule: string[];
    stars: BaxingStarRef[];
    phoneAndPlateNotes: string[];
  };
  gongfa: GongfaPracticeRef[];
  wuxingClothing: {
    overview: string;
    usageGuide: string[];
    palaceMnemonic: string[];
    rules: WuxingClothingRule[];
  };
  avatarAndRedlines: {
    avatarPrinciples: string[];
    nameTaboos: string[];
    coreRedlines: Array<{
      title: string;
      detail: string;
      chapterLabel: string;
    }>;
  };
}

export interface GaimingDataset {
  meta: {
    bookTitle: string;
    aliasTitle: string;
    author: string;
    generatedAt: string;
    sourceEdition: string;
    sourceSha256: string;
    totalChaptersInBook: number;
    curatedEntryCount: number;
    seriesCounts: Record<GaimingSeriesKey, number>;
    reviewedCount: number;
    scopeNote: string;
  };
  categories: GaimingCategoryMeta[];
  quickRefs: GaimingQuickRefs;
  entries: GaimingEntry[];
  chapterIndex: GaimingChapterIndexItem[];
}
