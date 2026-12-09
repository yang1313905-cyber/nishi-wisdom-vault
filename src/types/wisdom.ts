export type TrigramKey =
  | 'qian'
  | 'kun'
  | 'zhen'
  | 'xun'
  | 'kan'
  | 'li'
  | 'gen'
  | 'dui';

export type WuxingKey = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

export type SixRelative = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';

export type YaoValue = 0 | 1; // 0 = 阴爻 (--), 1 = 阳爻 (—)

export interface SourceRef {
  file: string;
  pages?: string;
  section?: string;
}

export interface BaguaItem {
  key: TrigramKey;
  name: string;
  symbol: string;
  nature: string;
  mnemonic: string;
  lines: [YaoValue, YaoValue, YaoValue]; // [初爻(下), 二爻(中), 三爻(上)]
  wuxing: WuxingKey;
  wuxingLabel: string;
  yinyang: '阳' | '阴';
  xiantian: {
    number: number; // 乾1 兑2 离3 震4 巽5 坎6 艮7 坤8
    direction: string; // 南、东南、东、东北、西南、西、西北、北
    angleDeg: number; // 0 = 上(南), 顺时针角度，便于传统上南下北罗盘绘制
    note: string;
  };
  houtian: {
    luoshuNumber: number; // 1坎 2坤 3震 4巽 6乾 7兑 8艮 9离
    direction: string; // 南、西南、西、西北、北、东北、东、东南
    angleDeg: number; // 0 = 上(南), 顺时针角度
    familyRole: string; // 父亲/母亲/长子/长女/二子/二女/三子/少女
    familyDetail: string;
  };
  najia: {
    // 严格按《天机道》第61页“爻纳干支求法”表，顺序为由下而上 [下爻, 中爻, 上爻]
    lower: [string, string, string];
    upper: [string, string, string];
  };
  xingwuText: string; // 《天机道》第13-14页《八卦之性悟》原话
  source: SourceRef;
}

export interface HexagramYaoItem {
  position: number; // 1..6 (初爻到上爻), 7 表示用九/用六
  label: string; // 如 "初九"、"六二"、"用九"
  roleLevel: string; // 源自《人间道》p.7 六爻层级定位说明
  original: string; // 爻辞原文
  commentary: string; // 倪师解说
}

export interface Hexagram64 {
  number: number; // 1..64 周易卦序
  name: string; // 简体标准全名，如 "乾为天"、"水雷屯"
  shortName: string; // 单字或双字卦名，如 "乾"、"屯"、"小畜"
  traditionalName: string; // 原书繁体名，如 "乾爲天"
  unicode: string; // ䷀..䷿
  upperTrigram: TrigramKey;
  lowerTrigram: TrigramKey;
  lines: [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue]; // [初爻..上爻]
  palace: TrigramKey;
  palaceLabel: string;
  palaceWuxing: WuxingKey;
  shiYao: number; // 1..6
  yingYao: number; // 1..6
  shiYingGroup:
    | '八纯卦'
    | '一世卦'
    | '二世卦'
    | '三世卦'
    | '四世卦'
    | '五世卦'
    | '游魂卦'
    | '归魂卦';
  imagePath: string | null; // "/hexagrams/hex-01.png"
  renjiandao: {
    pageStart: number;
    pageEnd: number;
    historicalNote: string; // 如“此卦高祖与吕后走在芒砀山卜得之”
    pictureDescription: string; // “图中：...”
    keXiang: string; // “六龙御天之课 / 广大包容之象”
    introText?: string; // 课象与卦图象解之间的序卦总论段落
    pictureInterpretations: string[]; // 卦图象解条目
    guaCi: string; // 卦辞及总解
    yaoList: HexagramYaoItem[];
    wenYanText?: string; // 乾、坤两卦用九/用六之后的《彖曰》《象曰》《文言曰》全文
    fullText: string; // 清洗去重后的完整《人间道》该卦原文
    source: SourceRef;
  };
  dimaidao: {
    pageStart: number;
    pageEnd: number;
    summary: string;
    points: string[]; // 分条论断
    fullText: string; // 清洗去重后的完整《地脉道》该卦原文
    source: SourceRef;
  };
  tianjidaoShiYing: {
    page: number;
    // 由下而上 [初爻..上爻]，来自《天机道》第68-71页原表核校
    najiaGanZhi: [string, string, string, string, string, string];
    sixRelatives: [
      SixRelative,
      SixRelative,
      SixRelative,
      SixRelative,
      SixRelative,
      SixRelative,
    ];
    source: SourceRef;
  };
}

export interface WuxingElementInfo {
  key: WuxingKey;
  name: string; // 木火土金水
  generates: WuxingKey; // 我生
  controls: WuxingKey; // 我克
  generatedBy: WuxingKey; // 生我
  controlledBy: WuxingKey; // 克我
  tiangan: string[]; // 十天干归属（《天机道》p.15）
  dizhi: string[]; // 十二地支归属（《天机道》p.15）
  hetuNumbers: string; // 河图地支取数（《天机道》p.48）
  trigrams: TrigramKey[]; // 对应八卦
  zangfu: {
    zang: string;
    fu: string;
    season: string;
    direction: string;
    color: string;
    flavor: string;
    emotion: string;
    orifice: string;
  };
  tianjiGongStar: string; // 《天机道》五宫五星对应
  neijingQuotes: Array<{ chapter: string; text: string; source: SourceRef }>;
  shennongSummary: string;
}

export interface WuxingDataset {
  elements: WuxingElementInfo[];
  xiantianVsHoutian: Array<{
    dimension: string;
    xiantian: string;
    houtian: string;
    source: SourceRef;
  }>;
  tianganTable: Array<{
    stem: string;
    yinyang: '阳' | '阴';
    wuxing: string;
    luoshuNumber: number;
    trigram: string;
  }>;
  dizhiTable: Array<{
    branch: string;
    yinyang: '阳' | '阴';
    wuxing: string;
    zodiac: string;
    hetuNumbers: [number, number];
    meridian: string;
    hours: string;
  }>;
  nayinJiazi: Array<{
    ganzhi: string;
    nayin: string;
    wuxing: string;
  }>;
  meridianSong: {
    text: string;
    source: SourceRef;
  };
  tianjiFivePalaces: Array<{
    title: string;
    excerpt: string;
    source: SourceRef;
  }>;
  tianjiFiveStars: Array<{
    title: string;
    excerpt: string;
    source: SourceRef;
  }>;
}

export interface TianjiDataset {
  dimaidaoPrefaceAndGeo: {
    preface: string;
    geoChapter: string;
    source: SourceRef;
  };
  ziweiBirthHour: {
    hairWhorlRules: Array<{ group: string; branches: string[]; rule: string }>;
    sleepPostureRules: Array<{ group: string; branches: string[]; rule: string }>;
    source: SourceRef;
  };
  mingShenTable: {
    // lunarMonth (1..12) -> birthBranch ('子'..'亥') -> { ming: branch, shen: branch }
    rows: Array<{
      month: number;
      monthLabel: string;
      cells: Record<string, { ming: string; shen: string }>;
    }>;
    source: SourceRef;
  };
  ziweiNotes: {
    twelvePalaces: Array<{
      branch: string;
      palaceName: string;
      bodyPart: string;
      meridian: string;
    }>;
    sihua: Array<{ name: string; meaning: string }>;
    stars: Array<{ name: string; group: string; traits: string }>;
    patterns: Array<{ name: string; condition: string; meaning: string }>;
    faceAndQi: Array<{ topic: string; content: string }>;
    yangzhaiNotes: string[];
    rawFullText: string;
    source: SourceRef;
  };
  huangjiExamples: {
    excerpt: string;
    source: SourceRef;
  };
  renjiandaoYaoLevelGuide: {
    introText: string;
    levels: Array<{ position: number; title: string; meaning: string }>;
    source: SourceRef;
  };
}

export interface ShanghanClause {
  id: string;
  section: string; // 如 "辨太阳病脉证并治法上篇"
  clauseNumber: string; // 原编号
  title: string;
  original: string;
  commentary: string;
  formulas: string[];
  page: number;
}

export interface ShanghanDataset {
  source: SourceRef;
  preface: string;
  sections: string[];
  clauses: ShanghanClause[];
}

export interface JinguiChapter {
  id: string;
  title: string;
  pageStart: number;
  pageEnd: number;
  formulas: string[];
  entries: Array<{
    id: string;
    heading: string;
    content: string;
    page: number;
  }>;
}

export interface JinguiDataset {
  source: SourceRef;
  preface: string;
  chapters: JinguiChapter[];
}

export interface ShennongHerb {
  id: string;
  indexLabel: string;
  name: string;
  grade: '上经' | '中经' | '下经' | '增补';
  taste: string[]; // 酸苦甘辛咸淡涩
  nature: string; // 寒热温平微寒微温大热大寒
  originalText: string;
  commentary: string;
  page: number;
}

export interface ShennongDataset {
  source: SourceRef;
  preface: string;
  generalTheory: string; // 药性总义
  herbs: ShennongHerb[];
}

export interface NeijingParagraph {
  kind: 'original' | 'commentary' | 'heading';
  text: string;
  page: number;
}

export interface NeijingChapter {
  id: string;
  index: number;
  title: string;
  pageStart: number;
  pageEnd: number;
  paragraphs: NeijingParagraph[];
}

export interface NeijingDataset {
  source: SourceRef;
  chapters: NeijingChapter[];
}

export interface ClinicalCase {
  id: string;
  date: string;
  title: string;
  tags: string[];
  formulas: string[];
  content: string;
  page: number;
}

export interface GenzhenSection {
  id: string;
  title: string;
  tags: string[];
  content: string;
}

export interface DijiEntry {
  id: string;
  index: number;
  title: string;
  location: string;
  content: string;
}

export interface ClinicalDataset {
  yian: {
    source: SourceRef;
    cases: ClinicalCase[];
  };
  genzhen: {
    source: SourceRef;
    sections: GenzhenSection[];
    fullText: string;
  };
  dijiDiary: {
    source: SourceRef;
    entries: DijiEntry[];
  };
}

export interface CorpusManifest {
  generatedAt: string;
  sourceDirectory: string;
  includedFiles: Array<{
    file: string;
    category: '天纪' | '人纪' | '地纪与临床';
    pages: number | null;
    chars: number;
    moduleTarget: string;
    itemCountLabel: string;
  }>;
  excludedFiles: Array<{
    file: string;
    reason: string;
  }>;
  totals: {
    documentsIncluded: number;
    hexagrams: number;
    hexagramImages: number;
    shanghanClauses: number;
    jinguiChapters: number;
    shennongHerbs: number;
    neijingChapters: number;
    clinicalCases: number;
    dijiEntries: number;
  };
}
