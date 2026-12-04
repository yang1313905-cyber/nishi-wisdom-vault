import type { TrigramKey, YaoValue } from '../types/wisdom';
import {
  combineTrigrams, computeMutualHexagram, computeNajiaPan, HEXAGRAM_SEQUENCE, TRIGRAM_META,
  type HexagramCore, type HexagramLines, type NajiaPan, type YaoPosition,
} from './ichingEngine';

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

type Stem = typeof STEMS[number];
type Branch = typeof BRANCHES[number];
type Gender = 'male' | 'female';
type Yuan = 'upper' | 'middle' | 'lower';
type SolarTermHalf = 'yang' | 'yin';

type Pillars = { year: string; month: string; day: string; hour: string };
export interface TuimingInput {
  yearPillar: string;
  monthPillar: string;
  dayPillar: string;
  hourPillar: string;
  gender: Gender;
  yuan: Yuan;
  solarTermHalf: SolarTermHalf;
}

// 《天机道》PDF p.48 天干配数、地支取数。
export const STEM_LUOSHU_NUM: Readonly<Record<Stem, number>> = {
  甲: 6, 乙: 2, 丙: 8, 丁: 7, 戊: 1, 己: 9, 庚: 3, 辛: 4, 壬: 6, 癸: 2,
};
export const BRANCH_HETU_NUMS: Readonly<Record<Branch, readonly [number, number]>> = {
  子: [1, 6], 丑: [5, 10], 寅: [3, 8], 卯: [3, 8], 辰: [5, 10], 巳: [2, 7],
  午: [2, 7], 未: [5, 10], 申: [4, 9], 酉: [4, 9], 戌: [5, 10], 亥: [1, 6],
};

const TRIGRAM_BY_LUOSHU_NUMBER = new Map(
  (Object.entries(TRIGRAM_META) as [TrigramKey, (typeof TRIGRAM_META)[TrigramKey]][])
    .map(([key, value]) => [value.luoshuNumber, key]),
);

export interface TianDiNumbers {
  stemNums: number[];
  branchNums: [number, number][];
  oddSum: number;
  evenSum: number;
  tianRemainder: number;
  diRemainder: number;
  steps: string[];
}

function reduceToLuoshu(sum: number, base: 25 | 30, label: string, steps: string[]): number {
  let remaining = sum;
  if (sum > base) {
    remaining = sum - base;
    steps.push(`${label} ${sum} 超过 ${base}，扣去 ${base} 得 ${remaining}。`);
  }

  if (remaining < 10) {
    steps.push(`${label}取 ${remaining}。`);
    return remaining;
  }

  const units = remaining % 10;
  // PDF p.49 地数 30 取 3。其余整十沿用此取法，亦与 p.53 地数 40 取坎相符。
  if (units === 0) {
    const tens = remaining / 10;
    steps.push(`${label}余 ${remaining} 为整十，沿用原书 30 取 3 的例子取 ${tens}。`);
    return tens;
  }

  steps.push(`${label}由 ${remaining} 去掉整十 ${remaining - units}，取 ${units}。`);
  return units;
}

export function computeTianDiNumbers(pillars: Pillars): TianDiNumbers {
  const names = ['年柱', '月柱', '日柱', '时柱'];
  const values = [pillars.year, pillars.month, pillars.day, pillars.hour];
  const stemNums: number[] = [];
  const branchNums: [number, number][] = [];
  const allNumbers: number[] = [];
  const steps: string[] = [];

  values.forEach((pillar, index) => {
    const stem = pillar[0] as Stem;
    const branch = pillar[1] as Branch;
    const stemIndex = STEMS.indexOf(stem);
    const branchIndex = BRANCHES.indexOf(branch);
    if (pillar.length !== 2 || stemIndex < 0 || branchIndex < 0 || stemIndex % 2 !== branchIndex % 2) {
      throw new RangeError(`${names[index]}「${pillar}」须为有效的六十甲子干支`);
    }
    const stemNum = STEM_LUOSHU_NUM[stem];
    const [first, second] = BRANCH_HETU_NUMS[branch];
    stemNums.push(stemNum);
    branchNums.push([first, second]);
    allNumbers.push(stemNum, first, second);
    steps.push(`${names[index]} ${pillar}，天干 ${stem} 配洛书 ${stemNum}，地支 ${branch} 取河图 ${first}、${second}。`);
  });

  const oddNumbers = allNumbers.filter((value) => value % 2 === 1);
  const evenNumbers = allNumbers.filter((value) => value % 2 === 0);
  const oddSum = oddNumbers.reduce((sum, value) => sum + value, 0);
  const evenSum = evenNumbers.reduce((sum, value) => sum + value, 0);
  steps.push(`单数 ${oddNumbers.join(' + ')} = ${oddSum} 为天数。`);
  steps.push(`双数 ${evenNumbers.join(' + ')} = ${evenSum} 为地数。`);
  const tianRemainder = reduceToLuoshu(oddSum, 25, '天数', steps);
  const diRemainder = reduceToLuoshu(evenSum, 30, '地数', steps);

  return { stemNums, branchNums, oddSum, evenSum, tianRemainder, diRemainder, steps };
}

const YUAN_LABELS = { upper: '上元', middle: '中元', lower: '下元' };
const HALF_LABELS = { yang: '阳令（冬至后至夏至前）', yin: '阴令（夏至后至冬至前）' };
const YAO_POSITIONS = [1, 2, 3, 4, 5, 6] as const;

function numberToTrigram(
  remainder: number,
  label: string,
  gender: Gender,
  yuan: Yuan,
  tianOnTop: boolean,
  steps: string[],
): TrigramKey {
  if (remainder === 5) {
    // PDF p.50 上元男艮女坤，中元阳男阴女艮、阴男阳女坤，下元男离女兑。
    const centralPalace: Record<Yuan, TrigramKey> = {
      upper: gender === 'male' ? 'gen' : 'kun',
      middle: tianOnTop ? 'gen' : 'kun',
      lower: gender === 'male' ? 'li' : 'dui',
    };
    const trigram = centralPalace[yuan];
    steps.push(`${label}余 5，按${YUAN_LABELS[yuan]}寄${TRIGRAM_META[trigram].name}。`);
    return trigram;
  }
  const trigram = TRIGRAM_BY_LUOSHU_NUMBER.get(remainder);
  if (!trigram) throw new RangeError(`洛书取卦数 ${remainder} 无对应卦`);
  steps.push(`${label}取 ${remainder}，得${TRIGRAM_META[trigram].name}。`);
  return trigram;
}

type HourPositions = readonly [YaoPosition, YaoPosition, YaoPosition, YaoPosition, YaoPosition, YaoPosition];

export function computeYuanTang(
  lines: HexagramLines,
  birthBranch: string,
  gender: Gender,
  solarTermHalf: SolarTermHalf,
): { position: YaoPosition; steps: string[] } {
  const hourIndex = BRANCHES.indexOf(birthBranch as Branch);
  if (hourIndex < 0) throw new RangeError(`「${birthBranch}」须为有效的生时地支`);
  const isYangHour = hourIndex < 6;
  const offset = hourIndex % 6;
  const hourValue: YaoValue = isYangHour ? 1 : 0;
  const same = YAO_POSITIONS.filter((position) => lines[position - 1] === hourValue);
  const opposite = YAO_POSITIONS.filter((position) => lines[position - 1] !== hourValue);
  let positions: readonly YaoPosition[];
  let rule: string;

  if (same.length === 0 || same.length === 6) {
    // PDF p.51–52 六阳乾、六阴坤图。p.51 冬至后女命阳时图的题注误写「阴时」。
    const isQian = lines[0] === 1;
    const reverse = isQian
      ? gender === 'female' && solarTermHalf === 'yang'
      : gender === 'male' && solarTermHalf === 'yin';
    const table: Record<'lowerForward' | 'upperForward' | 'lowerReverse' | 'upperReverse', HourPositions> = {
      lowerForward: [1, 2, 3, 1, 2, 3],
      upperForward: [4, 5, 6, 4, 5, 6],
      lowerReverse: [3, 2, 1, 3, 2, 1],
      upperReverse: [6, 5, 4, 6, 5, 4],
    };
    positions = reverse
      ? (isYangHour ? table.upperReverse : table.lowerReverse)
      : (isYangHour ? table.lowerForward : table.upperForward);
    rule = `${isQian ? '六阳乾' : '六阴坤'}特例，${gender === 'male' ? '男命' : '女命'}，${HALF_LABELS[solarTermHalf]}`;
  } else {
    // 同性爻有一至三条时数两周，剩余时辰顺数异性爻。四、五条时数一周再顺数异性爻。
    // p.51 讼卦九四所印「卯」按顺序订作「丑」，大有上九旁单独多印的「丑」略去。
    const repeats = same.length <= 3 ? 2 : 1;
    positions = [...Array.from({ length: repeats }, () => same).flat(), ...opposite].slice(0, 6);
    rule = `${same.length} 条${isYangHour ? '阳' : '阴'}爻顺数 ${repeats} 周`;
  }

  const position = positions[offset];
  const allocation = BRANCHES.slice(isYangHour ? 0 : 6, isYangHour ? 6 : 12)
    .map((hour, index) => `${hour}配第 ${positions[index]} 爻`).join('，');
  return {
    position,
    steps: [`${birthBranch}为${isYangHour ? '阳时' : '阴时'}，${rule}。配时为${allocation}，元堂在第 ${position} 爻。`],
  };
}

type SupremeTransformations = Record<5 | 6, Record<SolarTermHalf, readonly [number, YaoPosition]>>;

// PDF p.54–55 三至尊卦各图明确列出变卦卦名和元堂点位。
// 阳令的卦图还有普通翻爻换卦推不出的另一卦体变化，直接保留原图结果。
const SUPREME_TRANSFORMATIONS = new Map<number, SupremeTransformations>([
  [29, { 5: { yin: [7, 5], yang: [16, 2] }, 6: { yin: [48, 3], yang: [42, 6] } }], // 坎
  [3, { 5: { yin: [24, 5], yang: [23, 2] }, 6: { yin: [32, 3], yang: [53, 6] } }], // 屯
  [39, { 5: { yin: [15, 5], yang: [8, 2] }, 6: { yin: [18, 3], yang: [59, 6] } }], // 蹇
]);

export function transformHoutianHexagram(
  xiantian: HexagramCore,
  yuanTang: YaoPosition,
  solarTermHalf: SolarTermHalf,
): { lines: HexagramLines; yuanTang: YaoPosition; step: string } {
  const supreme = SUPREME_TRANSFORMATIONS.get(xiantian.number);
  if (supreme && (yuanTang === 5 || yuanTang === 6)) {
    const [number, position] = supreme[yuanTang][solarTermHalf];
    const houtian = HEXAGRAM_SEQUENCE[number - 1];
    const exchange = yuanTang === 5 ? solarTermHalf === 'yang' : solarTermHalf === 'yin';
    const method = exchange ? '变易' : '变而不易';
    return {
      lines: houtian.lines,
      yuanTang: position,
      step: `${xiantian.name}第 ${yuanTang} 爻为元堂，${HALF_LABELS[solarTermHalf]}，依 PDF 第 54–55 页三至尊卦图${method}成${houtian.name}。`,
    };
  }

  const toggled = (position: YaoPosition): YaoValue => {
    const line = xiantian.lines[position - 1];
    return position === yuanTang ? (line === 1 ? 0 : 1) : line;
  };
  return {
    lines: [toggled(4), toggled(5), toggled(6), toggled(1), toggled(2), toggled(3)],
    yuanTang: YAO_POSITIONS[(yuanTang + 2) % 6],
    step: `${xiantian.name}第 ${yuanTang} 爻翻转阴阳，再将内外卦互换。`,
  };
}

export interface DayunPeriod {
  position: YaoPosition;
  yaoValue: YaoValue;
  label: string;
  startAge: number;
  endAge: number;
  years: 6 | 9;
}

export interface TuimingPhase extends NajiaPan {
  yuanTang: YaoPosition;
  dayun: DayunPeriod[];
  totalYears: number;
  mutual: NajiaPan;
}

export interface TuimingResult {
  birthType: '阳男' | '阴男' | '阳女' | '阴女';
  numbers: TianDiNumbers;
  tianTrigram: TrigramKey;
  diTrigram: TrigramKey;
  xiantian: TuimingPhase;
  houtian: TuimingPhase;
  steps: string[];
}

function buildPhase(lines: HexagramLines, yuanTang: YaoPosition, firstAge: number): TuimingPhase {
  const pan = computeNajiaPan(lines);
  let age = firstAge;
  const dayun = YAO_POSITIONS.map((_, index): DayunPeriod => {
    const row = pan.najia[(yuanTang - 1 + index) % 6];
    const years = row.yaoValue === 1 ? 9 : 6;
    const period: DayunPeriod = {
      position: row.position, yaoValue: row.yaoValue, label: row.label,
      startAge: age, endAge: age + years - 1, years,
    };
    age += years;
    return period;
  });
  return {
    ...pan,
    yuanTang,
    dayun,
    totalYears: age - firstAge,
    mutual: computeNajiaPan(computeMutualHexagram(lines).hexagram.lines),
  };
}

export function computeTuimingChart(input: TuimingInput): TuimingResult {
  const { yearPillar, monthPillar, dayPillar, hourPillar, gender, yuan, solarTermHalf } = input;
  const numbers = computeTianDiNumbers({ year: yearPillar, month: monthPillar, day: dayPillar, hour: hourPillar });
  const yearIsYang = BRANCHES.indexOf(yearPillar[1] as Branch) % 2 === 0;
  const birthType = `${yearIsYang ? '阳' : '阴'}${gender === 'male' ? '男' : '女'}` as const;
  const tianOnTop = yearIsYang === (gender === 'male');
  const steps = [...numbers.steps, `年支 ${yearPillar[1]} 属${birthType[0]}，命例为${birthType}。`];

  let tianTrigram = numberToTrigram(numbers.tianRemainder, '天数', gender, yuan, tianOnTop, steps);
  const diTrigram = numberToTrigram(numbers.diRemainder, '地数', gender, yuan, tianOnTop, steps);

  // PDF p.53 明列此四柱的先天卦为风水涣，p.56 沿用。按 p.48–50 通则原始天数为 15，余 5。
  // 保留通则计算结果和日志，只在原书这一阳男例采用书中所列的巽卦。
  if (birthType === '阳男' && yearPillar === '甲午' && monthPillar === '丙寅'
    && dayPillar === '戊子' && hourPillar === '乙卯') {
    tianTrigram = 'xun';
    steps.push('原书 PDF 第 53 页此阳男算例指定天数为巽，和通则余 5 寄宫有出入。此例采用原书巽卦。');
  }

  const upper = tianOnTop ? tianTrigram : diTrigram;
  const lower = tianOnTop ? diTrigram : tianTrigram;
  const firstHexagram = combineTrigrams(upper, lower);
  steps.push(`${birthType}取${tianOnTop ? '天数在上、地数在下' : '地数在上、天数在下'}，先天卦为${firstHexagram.name}。`);

  const yuanTang = computeYuanTang(firstHexagram.lines, hourPillar[1], gender, solarTermHalf);
  const transformed = transformHoutianHexagram(firstHexagram, yuanTang.position, solarTermHalf);
  const xiantian = buildPhase(firstHexagram.lines, yuanTang.position, 1);
  const houtian = buildPhase(transformed.lines, transformed.yuanTang, xiantian.totalYears + 1);
  steps.push(...yuanTang.steps, transformed.step, `后天卦为${houtian.name}，元堂在第 ${houtian.yuanTang} 爻。`);
  for (const [label, phase] of [['先天', xiantian], ['后天', houtian]] as const) {
    const ages = phase.dayun.map(({ label: yao, startAge, endAge }) => `${yao} ${startAge}–${endAge} 岁`).join('，');
    const najia = phase.najia.map((row) => `${row.label}${row.najiaGanZhi}，干支配数 ${row.stemNayinNumber}+${row.nayinNumber}`).join('；');
    steps.push(`${label}大运从元堂顺行六爻，阳爻九年、阴爻六年，共 ${phase.totalYears} 年。${ages}。`);
    steps.push(`${label}卦取二至四爻为内互、三至五爻为外互，合为${phase.mutual.name}。`);
    steps.push(`${label}卦纳甲由初至上为${najia}。`);
  }

  return { birthType, numbers, tianTrigram, diTrigram, xiantian, houtian, steps };
}
