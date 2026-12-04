import type { Hexagram64, SixRelative, TrigramKey, WuxingKey, YaoValue } from '../types/wisdom';

type TrigramLines = readonly [YaoValue, YaoValue, YaoValue];
export type HexagramLines = readonly [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue];
export type YaoPosition = 1 | 2 | 3 | 4 | 5 | 6;

interface TrigramMeta {
  readonly lines: TrigramLines;
  readonly name: string;
  readonly symbol: string;
  readonly nature: string;
  readonly wuxing: WuxingKey;
  readonly xiantianNumber: number;
  readonly luoshuNumber: number;
  readonly familyRole: string;
  readonly direction: string;
  readonly najia: {
    readonly lower: readonly [string, string, string];
    readonly upper: readonly [string, string, string];
  };
}

// 《天机道》PDF p.13–14、49、61。纳甲表由上而下印刷，以下按初爻至上爻排列。
export const TRIGRAM_META: Readonly<Record<TrigramKey, TrigramMeta>> = {
  qian: {
    lines: [1, 1, 1], name: '乾', symbol: '☰', nature: '天', wuxing: 'metal',
    xiantianNumber: 1, luoshuNumber: 6, familyRole: '父亲', direction: '西北',
    najia: { lower: ['甲子', '甲寅', '甲辰'], upper: ['壬午', '壬申', '壬戌'] },
  },
  kun: {
    lines: [0, 0, 0], name: '坤', symbol: '☷', nature: '地', wuxing: 'earth',
    xiantianNumber: 8, luoshuNumber: 2, familyRole: '母亲', direction: '西南',
    najia: { lower: ['乙未', '乙巳', '乙卯'], upper: ['癸丑', '癸亥', '癸酉'] },
  },
  zhen: {
    lines: [1, 0, 0], name: '震', symbol: '☳', nature: '雷', wuxing: 'wood',
    xiantianNumber: 4, luoshuNumber: 3, familyRole: '长子', direction: '东',
    najia: { lower: ['庚子', '庚寅', '庚辰'], upper: ['庚午', '庚申', '庚戌'] },
  },
  xun: {
    lines: [0, 1, 1], name: '巽', symbol: '☴', nature: '风', wuxing: 'wood',
    xiantianNumber: 5, luoshuNumber: 4, familyRole: '长女', direction: '东南',
    najia: { lower: ['辛丑', '辛亥', '辛酉'], upper: ['辛未', '辛巳', '辛卯'] },
  },
  kan: {
    lines: [0, 1, 0], name: '坎', symbol: '☵', nature: '水', wuxing: 'water',
    xiantianNumber: 6, luoshuNumber: 1, familyRole: '二子', direction: '北',
    najia: { lower: ['戊寅', '戊辰', '戊午'], upper: ['戊申', '戊戌', '戊子'] },
  },
  li: {
    lines: [1, 0, 1], name: '离', symbol: '☲', nature: '火', wuxing: 'fire',
    xiantianNumber: 3, luoshuNumber: 9, familyRole: '二女', direction: '南',
    najia: { lower: ['己卯', '己丑', '己亥'], upper: ['己酉', '己未', '己巳'] },
  },
  gen: {
    lines: [0, 0, 1], name: '艮', symbol: '☶', nature: '山', wuxing: 'earth',
    xiantianNumber: 7, luoshuNumber: 8, familyRole: '三子', direction: '东北',
    najia: { lower: ['丙辰', '丙午', '丙申'], upper: ['丙戌', '丙子', '丙寅'] },
  },
  dui: {
    lines: [1, 1, 0], name: '兑', symbol: '☱', nature: '泽', wuxing: 'metal',
    xiantianNumber: 2, luoshuNumber: 7, familyRole: '少女', direction: '西',
    najia: { lower: ['丁巳', '丁卯', '丁丑'], upper: ['丁亥', '丁酉', '丁未'] },
  },
};

export interface HexagramCore extends Readonly<Pick<Hexagram64,
  'number' | 'name' | 'shortName' | 'unicode' | 'upperTrigram' | 'lowerTrigram' |
  'palace' | 'palaceWuxing' | 'shiYingGroup'
>> {
  readonly lines: HexagramLines;
  readonly shiYao: YaoPosition;
  readonly yingYao: YaoPosition;
}

// 《天机道》PDF p.68–71。每项为简名、上卦、下卦，顺序即六十四卦卦序。
const HEXAGRAMS: readonly (readonly [string, TrigramKey, TrigramKey])[] = [
  ['乾', 'qian', 'qian'], ['坤', 'kun', 'kun'], ['屯', 'kan', 'zhen'], ['蒙', 'gen', 'kan'],
  ['需', 'kan', 'qian'], ['讼', 'qian', 'kan'], ['师', 'kun', 'kan'], ['比', 'kan', 'kun'],
  ['小畜', 'xun', 'qian'], ['履', 'qian', 'dui'], ['泰', 'kun', 'qian'], ['否', 'qian', 'kun'],
  ['同人', 'qian', 'li'], ['大有', 'li', 'qian'], ['谦', 'kun', 'gen'], ['豫', 'zhen', 'kun'],
  ['随', 'dui', 'zhen'], ['蛊', 'gen', 'xun'], ['临', 'kun', 'dui'], ['观', 'xun', 'kun'],
  ['噬嗑', 'li', 'zhen'], ['贲', 'gen', 'li'], ['剥', 'gen', 'kun'], ['复', 'kun', 'zhen'],
  ['无妄', 'qian', 'zhen'], ['大畜', 'gen', 'qian'], ['颐', 'gen', 'zhen'], ['大过', 'dui', 'xun'],
  ['坎', 'kan', 'kan'], ['离', 'li', 'li'], ['咸', 'dui', 'gen'], ['恒', 'zhen', 'xun'],
  ['遯', 'qian', 'gen'], ['大壮', 'zhen', 'qian'], ['晋', 'li', 'kun'], ['明夷', 'kun', 'li'],
  ['家人', 'xun', 'li'], ['睽', 'li', 'dui'], ['蹇', 'kan', 'gen'], ['解', 'zhen', 'kan'],
  ['损', 'gen', 'dui'], ['益', 'xun', 'zhen'], ['夬', 'dui', 'qian'], ['姤', 'qian', 'xun'],
  ['萃', 'dui', 'kun'], ['升', 'kun', 'xun'], ['困', 'dui', 'kan'], ['井', 'kan', 'xun'],
  ['革', 'dui', 'li'], ['鼎', 'li', 'xun'], ['震', 'zhen', 'zhen'], ['艮', 'gen', 'gen'],
  ['渐', 'xun', 'gen'], ['归妹', 'zhen', 'dui'], ['丰', 'zhen', 'li'], ['旅', 'li', 'gen'],
  ['巽', 'xun', 'xun'], ['兑', 'dui', 'dui'], ['涣', 'xun', 'kan'], ['节', 'kan', 'dui'],
  ['中孚', 'xun', 'dui'], ['小过', 'zhen', 'gen'], ['既济', 'kan', 'li'], ['未济', 'li', 'kan'],
];

// 每宫依次为八纯、一世、二世、三世、四世、五世、游魂、归魂。《天机道》PDF p.62、68–71。
const PALACE_SEQUENCE = {
  qian: [1, 44, 33, 12, 20, 23, 35, 14],
  kan: [29, 60, 3, 63, 49, 55, 36, 7],
  gen: [52, 22, 26, 41, 38, 10, 61, 53],
  zhen: [51, 16, 40, 32, 46, 48, 28, 17],
  xun: [57, 9, 37, 42, 25, 21, 27, 18],
  li: [30, 56, 50, 64, 4, 59, 6, 13],
  kun: [2, 24, 19, 11, 34, 43, 5, 8],
  dui: [58, 47, 45, 31, 39, 15, 62, 54],
} satisfies Record<TrigramKey, readonly number[]>;

const SHI_YING = [
  ['八纯卦', 6, 3], ['一世卦', 1, 4], ['二世卦', 2, 5], ['三世卦', 3, 6],
  ['四世卦', 4, 1], ['五世卦', 5, 2], ['游魂卦', 4, 1], ['归魂卦', 3, 6],
] as const;

type PalaceEntry = Pick<HexagramCore, 'palace' | 'shiYao' | 'yingYao' | 'shiYingGroup'>;
const trigramKeys = Object.keys(TRIGRAM_META) as TrigramKey[];
const palaceByNumber = new Map<number, PalaceEntry>();
for (const palace of trigramKeys) {
  PALACE_SEQUENCE[palace].forEach((number, index) => {
    const [shiYingGroup, shiYao, yingYao] = SHI_YING[index];
    palaceByNumber.set(number, { palace, shiYingGroup, shiYao, yingYao });
  });
}

export const HEXAGRAM_SEQUENCE: readonly Readonly<HexagramCore>[] = HEXAGRAMS.map(
  ([shortName, upperTrigram, lowerTrigram], index): HexagramCore => {
    const number = index + 1;
    const palaceInfo = palaceByNumber.get(number);
    if (!palaceInfo) throw new Error(`第 ${number} 卦缺少宫位`);
    const upper = TRIGRAM_META[upperTrigram];
    const lower = TRIGRAM_META[lowerTrigram];
    const name = upperTrigram === lowerTrigram
      ? `${shortName}为${upper.nature}`
      : `${upper.nature}${lower.nature}${shortName}`;
    return {
      number, name, shortName, unicode: String.fromCodePoint(0x4dc0 + index),
      upperTrigram, lowerTrigram, lines: [...lower.lines, ...upper.lines],
      ...palaceInfo, palaceWuxing: TRIGRAM_META[palaceInfo.palace].wuxing,
    };
  },
);

const hexagramByTrigrams = new Map(
  HEXAGRAM_SEQUENCE.map((hexagram) => [`${hexagram.upperTrigram}/${hexagram.lowerTrigram}`, hexagram]),
);
const hexagramByLines = new Map(HEXAGRAM_SEQUENCE.map((hexagram) => [hexagram.lines.join(','), hexagram]));
const trigramByLines = new Map(trigramKeys.map((trigram) => [TRIGRAM_META[trigram].lines.join(','), trigram]));

export function combineTrigrams(upper: TrigramKey, lower: TrigramKey): HexagramCore {
  const hexagram = hexagramByTrigrams.get(`${upper}/${lower}`);
  if (!hexagram) throw new RangeError('上下卦须为八卦键值');
  return hexagram;
}

export function findHexagramByLines(lines: HexagramLines): HexagramCore {
  const hexagram = hexagramByLines.get(lines.join(','));
  if (!hexagram) throw new RangeError('卦象须由初爻至上爻的六个阴阳值组成');
  return hexagram;
}

export function computeMutualHexagram(lines: HexagramLines): {
  lowerTrigram: TrigramKey;
  upperTrigram: TrigramKey;
  hexagram: HexagramCore;
} {
  // PDF p.61 卦图、卦例结论与取爻公式一致。按二至四、三至五爻分别取内互、外互。
  const lowerTrigram = trigramByLines.get(lines.slice(1, 4).join(','));
  const upperTrigram = trigramByLines.get(lines.slice(2, 5).join(','));
  if (!lowerTrigram || !upperTrigram) throw new RangeError('互卦须由有效的二至五爻组成');
  return { lowerTrigram, upperTrigram, hexagram: combineTrigrams(upperTrigram, lowerTrigram) };
}

export type CoinFace = 'back' | 'front';
export type FourSymbol = 6 | 7 | 8 | 9;
type ThreeCoins = [CoinFace, CoinFace, CoinFace];
type SixSymbols = readonly [FourSymbol, FourSymbol, FourSymbol, FourSymbol, FourSymbol, FourSymbol];

const FOUR_SYMBOLS = [6, 7, 8, 9] as const;
const POSITIONS = [1, 2, 3, 4, 5, 6] as const;
const POSITION_LABELS = ['初', '二', '三', '四', '五', '上'] as const;

export function coinsToFourSymbol(coins: ThreeCoins): FourSymbol {
  return FOUR_SYMBOLS[coins.filter((coin) => coin === 'back').length];
}

export function castThreeCoins(): { coins: ThreeCoins; value: FourSymbol } {
  const toss = (): CoinFace => Math.random() < 0.5 ? 'front' : 'back';
  const coins: ThreeCoins = [toss(), toss(), toss()];
  return { coins, value: coinsToFourSymbol(coins) };
}

export interface NajiaYaoRow {
  position: YaoPosition;
  yaoValue: YaoValue;
  label: string;
  najiaGanZhi: string;
  branchWuxing: WuxingKey;
  sixRelative: SixRelative;
  nayinNumber: number;
  stemNayinNumber: number;
  ganZhiTotal: number;
  isShi: boolean;
  isYing: boolean;
}

export interface NajiaPan extends HexagramCore {
  najia: NajiaYaoRow[];
  relativeTo: WuxingKey;
}

export interface LiuyaoYaoRow extends NajiaYaoRow {
  fourSymbol: FourSymbol;
  isMoving: boolean;
  changedYaoValue: YaoValue | null;
  changedGanZhi: string | null;
  changedSixRelative: SixRelative | null;
}

export interface LiuyaoReadingResult {
  primary: NajiaPan;
  mutual: HexagramCore;
  changed: NajiaPan | null;
  movingPositions: YaoPosition[];
  yaoRows: LiuyaoYaoRow[];
}

const BRANCH_NAJIA: Record<string, readonly [WuxingKey, number]> = {
  子: ['water', 9], 丑: ['earth', 8], 寅: ['wood', 7], 卯: ['wood', 6],
  辰: ['earth', 5], 巳: ['fire', 4], 午: ['fire', 9], 未: ['earth', 8],
  申: ['metal', 7], 酉: ['metal', 6], 戌: ['earth', 5], 亥: ['water', 4],
};
const STEM_NAJIA: Record<string, number> = {
  甲: 9, 乙: 8, 丙: 7, 丁: 6, 戊: 5, 己: 9, 庚: 8, 辛: 7, 壬: 6, 癸: 5,
};
const GENERATION_CYCLE: WuxingKey[] = ['wood', 'fire', 'earth', 'metal', 'water'];
const SIX_RELATIVES: SixRelative[] = ['兄弟', '子孙', '妻财', '官鬼', '父母'];

function makeNajiaPan(hexagram: HexagramCore, relativeTo = hexagram.palaceWuxing): NajiaPan {
  // PDF p.69 复卦六二、p.71 鼎卦九四与六五的纳甲误植，按 p.61 纳甲总表订正。
  const ganzhis = [
    ...TRIGRAM_META[hexagram.lowerTrigram].najia.lower,
    ...TRIGRAM_META[hexagram.upperTrigram].najia.upper,
  ];
  const najia = POSITIONS.map((position, index): NajiaYaoRow => {
    const yaoValue = hexagram.lines[index];
    const yinYang = yaoValue === 1 ? '九' : '六';
    const positionLabel = POSITION_LABELS[index];
    const label = position === 1 || position === 6 ? positionLabel + yinYang : yinYang + positionLabel;
    const najiaGanZhi = ganzhis[index];
    const [branchWuxing, nayinNumber] = BRANCH_NAJIA[najiaGanZhi[1]];
    const stemNayinNumber = STEM_NAJIA[najiaGanZhi[0]];
    // 从宫五行顺着相生环前进 0..4 位，依次为同我、我生、我克、克我、生我。
    const distance = (GENERATION_CYCLE.indexOf(branchWuxing) - GENERATION_CYCLE.indexOf(relativeTo) + 5) % 5;
    return {
      position, yaoValue, label, najiaGanZhi, branchWuxing, nayinNumber, stemNayinNumber,
      ganZhiTotal: stemNayinNumber + nayinNumber,
      sixRelative: SIX_RELATIVES[distance],
      isShi: position === hexagram.shiYao,
      isYing: position === hexagram.yingYao,
    };
  });
  return { ...hexagram, najia, relativeTo };
}

export function computeNajiaPan(lines: HexagramLines): NajiaPan {
  return makeNajiaPan(findHexagramByLines(lines));
}

function linesFromSymbols(
  [first, second, third, fourth, fifth, sixth]: SixSymbols,
  valueOf: (value: FourSymbol) => YaoValue,
): HexagramLines {
  return [valueOf(first), valueOf(second), valueOf(third), valueOf(fourth), valueOf(fifth), valueOf(sixth)];
}

export function resolveLiuyaoReading(yaos: SixSymbols): LiuyaoReadingResult {
  const primary = computeNajiaPan(linesFromSymbols(yaos, (value) => value === 7 || value === 9 ? 1 : 0));
  const mutual = computeMutualHexagram(primary.lines).hexagram;
  const movingPositions = POSITIONS.filter((_, index) => yaos[index] === 6 || yaos[index] === 9);
  const changed = movingPositions.length
    ? makeNajiaPan(findHexagramByLines(linesFromSymbols(yaos, (value) => value === 6 || value === 7 ? 1 : 0)),
      primary.palaceWuxing)
    : null;
  const yaoRows = primary.najia.map((row, index): LiuyaoYaoRow => ({
    ...row,
    fourSymbol: yaos[index],
    isMoving: movingPositions.includes(row.position),
    changedYaoValue: changed?.najia[index].yaoValue ?? null,
    changedGanZhi: changed?.najia[index].najiaGanZhi ?? null,
    changedSixRelative: changed?.najia[index].sixRelative ?? null,
  }));
  return { primary, mutual, changed, movingPositions, yaoRows };
}

export function computeYangzhaiHexagram(person: TrigramKey, direction: TrigramKey): HexagramCore {
  // 《地脉道》PDF p.18–19、27、31–32 的名分与居位示例。
  return combineTrigrams(person, direction);
}

export function getYangzhaiAllDirectionsForPerson(person: TrigramKey): {
  directionTrigram: TrigramKey;
  direction: string;
  hexagram: HexagramCore;
}[] {
  const directions: TrigramKey[] = ['kan', 'gen', 'zhen', 'xun', 'li', 'kun', 'dui', 'qian'];
  return directions.map((directionTrigram) => ({
    directionTrigram,
    direction: TRIGRAM_META[directionTrigram].direction,
    hexagram: computeYangzhaiHexagram(person, directionTrigram),
  }));
}
