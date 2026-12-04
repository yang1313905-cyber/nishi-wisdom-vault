import { describe, expect, it, vi } from 'vitest';
import type { SixRelative, TrigramKey } from '../../types/wisdom';
import {
  TRIGRAM_META, HEXAGRAM_SEQUENCE, combineTrigrams, computeMutualHexagram, findHexagramByLines,
  castThreeCoins, coinsToFourSymbol, computeNajiaPan, resolveLiuyaoReading,
  computeYangzhaiHexagram, getYangzhaiAllDirectionsForPerson, type CoinFace,
} from '../ichingEngine';
import { computeTianDiNumbers, computeTuimingChart, computeYuanTang, transformHoutianHexagram } from '../tuimingEngine';
import { inferBirthHoursByFeatures, lookupMingShenPalace, lookupSixtyNayin } from '../ziweiEngine';

const PAPER_BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');

const SHI_YING_GROUPS = [
  ['八纯卦', 6, 3, [1, 29, 52, 51, 57, 58, 30, 2]],
  ['一世卦', 1, 4, [44, 60, 16, 22, 9, 56, 24, 47]],
  ['二世卦', 2, 5, [33, 3, 26, 40, 37, 50, 19, 45]],
  ['三世卦', 3, 6, [12, 63, 41, 64, 32, 42, 11, 31]],
  ['四世卦', 4, 1, [20, 49, 38, 46, 25, 4, 34, 39]],
  ['五世卦', 5, 2, [23, 55, 10, 48, 21, 59, 43, 15]],
  ['游魂卦', 4, 1, [35, 28, 61, 36, 5, 62, 6, 27]],
  ['归魂卦', 3, 6, [7, 14, 17, 18, 53, 8, 13, 54]],
] as const;

// 《天机道》PDF p.68–71 盘图，按卦序及初爻至上爻转录。
// 亲属序号 0..4 分别表示兄弟、子孙、妻财、官鬼、父母。
// 复六二、鼎九四及六五按同书 p.61 订正，其余只是通用干支字形统一。
const PAPER_PANS = [
  ['甲子 甲寅 甲辰 壬午 壬申 壬戌', '124304', 6, 3], // 1
  ['乙未 乙巳 乙卯 癸丑 癸亥 癸酉', '043021', 6, 3], // 2
  ['庚子 庚寅 庚辰 戊申 戊戌 戊子', '013430', 2, 5], // 3
  ['戊寅 戊辰 戊午 丙戌 丙子 丙寅', '410134', 4, 1], // 4
  ['甲子 甲寅 甲辰 戊申 戊戌 戊子', '230102', 4, 1], // 5
  ['戊寅 戊辰 戊午 壬午 壬申 壬戌', '410021', 4, 1], // 6
  ['戊寅 戊辰 戊午 癸丑 癸亥 癸酉', '132304', 3, 6], // 7
  ['乙未 乙巳 乙卯 戊申 戊戌 戊子', '043102', 3, 6], // 8
  ['甲子 甲寅 甲辰 辛未 辛巳 辛卯', '402210', 1, 4], // 9
  ['丁巳 丁卯 丁丑 壬午 壬申 壬戌', '430410', 5, 2], // 10
  ['甲子 甲寅 甲辰 癸丑 癸亥 癸酉', '230021', 3, 6], // 11
  ['乙未 乙巳 乙卯 壬午 壬申 壬戌', '432304', 3, 6], // 12
  ['己卯 己丑 己亥 壬午 壬申 壬戌', '413021', 3, 6], // 13
  ['甲子 甲寅 甲辰 己酉 己未 己巳', '124043', 3, 6], // 14
  ['丙辰 丙午 丙申 癸丑 癸亥 癸酉', '430410', 5, 2], // 15
  ['乙未 乙巳 乙卯 庚午 庚申 庚戌', '210132', 1, 4], // 16
  ['庚子 庚寅 庚辰 丁亥 丁酉 丁未', '402432', 3, 6], // 17
  ['辛丑 辛亥 辛酉 丙戌 丙子 丙寅', '243240', 3, 6], // 18
  ['丁巳 丁卯 丁丑 癸丑 癸亥 癸酉', '430021', 2, 5], // 19
  ['乙未 乙巳 乙卯 辛未 辛巳 辛卯', '432432', 4, 1], // 20
  ['庚子 庚寅 庚辰 己酉 己未 己巳', '402321', 5, 2], // 21
  ['己卯 己丑 己亥 丙戌 丙子 丙寅', '302023', 1, 4], // 22
  ['乙未 乙巳 乙卯 丙戌 丙子 丙寅', '432412', 5, 2], // 23
  ['庚子 庚寅 庚辰 癸丑 癸亥 癸酉', '230021', 1, 4], // 24
  ['庚子 庚寅 庚辰 壬午 壬申 壬戌', '402132', 4, 1], // 25
  ['甲子 甲寅 甲辰 丙戌 丙子 丙寅', '230023', 2, 5], // 26
  ['庚子 庚寅 庚辰 丙戌 丙子 丙寅', '402240', 4, 1], // 27
  ['辛丑 辛亥 辛酉 丁亥 丁酉 丁未', '243432', 4, 1], // 28
  ['戊寅 戊辰 戊午 戊申 戊戌 戊子', '132430', 6, 3], // 29
  ['己卯 己丑 己亥 己酉 己未 己巳', '413210', 6, 3], // 30
  ['丙辰 丙午 丙申 丁亥 丁酉 丁未', '430104', 3, 6], // 31
  ['辛丑 辛亥 辛酉 庚午 庚申 庚戌', '243132', 3, 6], // 32
  ['丙辰 丙午 丙申 壬午 壬申 壬戌', '430304', 2, 5], // 33
  ['甲子 甲寅 甲辰 庚午 庚申 庚戌', '230410', 4, 1], // 34
  ['乙未 乙巳 乙卯 己酉 己未 己巳', '432043', 4, 1], // 35
  ['己卯 己丑 己亥 癸丑 癸亥 癸酉', '130304', 4, 1], // 36
  ['己卯 己丑 己亥 辛未 辛巳 辛卯', '024210', 2, 5], // 37
  ['丁巳 丁卯 丁丑 己酉 己未 己巳', '430104', 4, 1], // 38
  ['丙辰 丙午 丙申 戊申 戊戌 戊子', '430041', 4, 1], // 39
  ['戊寅 戊辰 戊午 庚午 庚申 庚戌', '021132', 2, 5], // 40
  ['丁巳 丁卯 丁丑 丙戌 丙子 丙寅', '430023', 3, 6], // 41
  ['庚子 庚寅 庚辰 辛未 辛巳 辛卯', '402210', 3, 6], // 42
  ['甲子 甲寅 甲辰 丁亥 丁酉 丁未', '230210', 5, 2], // 43
  ['辛丑 辛亥 辛酉 壬午 壬申 壬戌', '410304', 1, 4], // 44
  ['乙未 乙巳 乙卯 丁亥 丁酉 丁未', '432104', 2, 5], // 45
  ['辛丑 辛亥 辛酉 癸丑 癸亥 癸酉', '243243', 4, 1], // 46
  ['戊寅 戊辰 戊午 丁亥 丁酉 丁未', '243104', 1, 4], // 47
  ['辛丑 辛亥 辛酉 戊申 戊戌 戊子', '243324', 5, 2], // 48
  ['己卯 己丑 己亥 丁亥 丁酉 丁未', '130043', 4, 1], // 49
  ['辛丑 辛亥 辛酉 己酉 己未 己巳', '132210', 2, 5], // 50
  ['庚子 庚寅 庚辰 庚午 庚申 庚戌', '402132', 6, 3], // 51
  ['丙辰 丙午 丙申 丙戌 丙子 丙寅', '041023', 6, 3], // 52
  ['丙辰 丙午 丙申 辛未 辛巳 辛卯', '041043', 3, 6], // 53
  ['丁巳 丁卯 丁丑 庚午 庚申 庚戌', '324304', 3, 6], // 54
  ['己卯 己丑 己亥 庚午 庚申 庚戌', '130243', 5, 2], // 55
  ['丙辰 丙午 丙申 己酉 己未 己巳', '102210', 1, 4], // 56
  ['辛丑 辛亥 辛酉 辛未 辛巳 辛卯', '243210', 6, 3], // 57
  ['丁巳 丁卯 丁丑 丁亥 丁酉 丁未', '324104', 6, 3], // 58
  ['戊寅 戊辰 戊午 辛未 辛巳 辛卯', '410104', 5, 2], // 59
  ['丁巳 丁卯 丁丑 戊申 戊戌 戊子', '213430', 1, 4], // 60
  ['丁巳 丁卯 丁丑 辛未 辛巳 辛卯', '430043', 4, 1], // 61
  ['丙辰 丙午 丙申 庚午 庚申 庚戌', '430304', 4, 1], // 62
  ['己卯 己丑 己亥 戊申 戊戌 戊子', '130430', 3, 6], // 63
  ['戊寅 戊辰 戊午 己酉 己未 己巳', '410210', 3, 6], // 64
] as const;

describe('八卦、六爻与阳宅', () => {
  it('八卦两两组合得到连续 64 卦，每组爻值可反查卦序', () => {
    const trigrams = Object.keys(TRIGRAM_META) as TrigramKey[];
    const combinations = trigrams.flatMap((upper) => trigrams.map((lower) => combineTrigrams(upper, lower)));
    const numbers = combinations.map((hexagram) => hexagram.number).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 64 }, (_, index) => index + 1));
    expect(new Set(combinations.map((hexagram) => hexagram.lines.join(''))).size).toBe(64);
    expect(combinations.map((hexagram) => findHexagramByLines(hexagram.lines))).toEqual(combinations);
    expect(HEXAGRAM_SEQUENCE.map(({ unicode }) => unicode).join('')).toMatch(/^䷀.{62}䷿$/u);
  });

  it('按第 61 页取内互震、外互艮，风水涣互为山雷颐', () => {
    const mutual = computeMutualHexagram(combineTrigrams('xun', 'kan').lines);
    expect(mutual).toMatchObject({ lowerTrigram: 'zhen', upperTrigram: 'gen', hexagram: { name: '山雷颐', number: 27 } });
  });

  it.each(SHI_YING_GROUPS)('按第 62 页核对 %s 的八卦世应', (shiYingGroup, shiYao, yingYao, numbers) => {
    const actual = HEXAGRAM_SEQUENCE.filter((hexagram) => hexagram.shiYingGroup === shiYingGroup);
    expect(actual.map(({ number }) => number)).toEqual([...numbers].sort((a, b) => a - b));
    for (const hexagram of actual) {
      expect(hexagram).toMatchObject({ shiYao, yingYao });
    }
  });

  it.each(PAPER_PANS.map(([ganzhi, relativeCodes, shi, ying], index) =>
    [index + 1, ganzhi, relativeCodes, shi, ying] as const,
  ))('按第 68–71 页核对第 %i 卦所有爻位', (number, ganzhi, relativeCodes, shi, ying) => {
    const expectedRelatives: SixRelative[] = ['兄弟', '子孙', '妻财', '官鬼', '父母'];
    const pan = computeNajiaPan(HEXAGRAM_SEQUENCE[number - 1].lines);
    expect(pan.najia.map((row) => row.position)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(pan.najia.map((row) => row.najiaGanZhi)).toEqual(ganzhi.split(' '));
    expect(pan.najia.map((row) => row.sixRelative)).toEqual([...relativeCodes].map((code) => expectedRelatives[Number(code)]));
    expect(pan.najia.filter((row) => row.isShi).map((row) => row.position)).toEqual([shi]);
    expect(pan.najia.filter((row) => row.isYing).map((row) => row.position)).toEqual([ying]);
  });

  it('第 61–62 页风水涣算例列出地支五行及干支配数', () => {
    const { najia } = computeNajiaPan(combineTrigrams('xun', 'kan').lines);
    expect(najia.map((row) => row.label)).toEqual(['初六', '九二', '六三', '六四', '九五', '上九']);
    expect(najia.map((row) => row.branchWuxing)).toEqual(['wood', 'earth', 'fire', 'earth', 'fire', 'wood']);
    expect(najia.map((row) => row.nayinNumber)).toEqual([7, 5, 9, 8, 4, 6]);
    expect(najia.map((row) => row.stemNayinNumber)).toEqual([5, 5, 5, 7, 7, 7]);
    expect(najia.map((row) => row.ganZhiTotal)).toEqual([12, 10, 14, 15, 11, 13]);
  });

  it.each([
    ['front', 'front', 'front', 6], ['back', 'front', 'front', 7],
    ['front', 'back', 'front', 7], ['front', 'front', 'back', 7],
    ['front', 'back', 'back', 8], ['back', 'front', 'back', 8],
    ['back', 'back', 'front', 8], ['back', 'back', 'back', 9],
  ] satisfies [CoinFace, CoinFace, CoinFace, number][])('三钱 %s %s %s 得 %i', (one, two, three, value) => {
    expect(coinsToFourSymbol([one, two, three])).toBe(value);
  });

  it('三钱取三次独立随机值并返回四象', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValueOnce(0.9).mockReturnValueOnce(0.8);
    try {
      expect(castThreeCoins()).toEqual({ coins: ['front', 'back', 'back'], value: 8 });
      expect(random).toHaveBeenCalledTimes(3);
    } finally {
      random.mockRestore();
    }
  });

  it('全静时变卦及对应各爻变值为空', () => {
    const reading = resolveLiuyaoReading([8, 7, 8, 8, 7, 7]);
    expect(reading.primary.name).toBe('风水涣');
    expect(reading.mutual.name).toBe('山雷颐');
    expect(reading.changed).toBeNull();
    expect(reading.movingPositions).toEqual([]);
    expect(reading.yaoRows.every((row) => row.changedYaoValue === null
      && row.changedGanZhi === null && row.changedSixRelative === null)).toBe(true);
  });

  it('老阴、老阳同时翻转，变卦六亲以本卦宫为基准', () => {
    const reading = resolveLiuyaoReading([6, 7, 8, 9, 7, 8]);
    expect(reading.primary.name).toBe('泽水困');
    expect(reading.changed?.name).toBe('水泽节');
    expect(reading.changed?.palaceWuxing).toBe('water');
    expect(reading.changed?.relativeTo).toBe('metal');
    expect(reading.movingPositions).toEqual([1, 4]);
    expect(reading.yaoRows.map((row) => row.yaoValue)).toEqual([0, 1, 0, 1, 1, 0]);
    expect(reading.yaoRows.map((row) => row.changedYaoValue)).toEqual([1, 1, 0, 0, 1, 0]);
    expect(reading.yaoRows[0]).toMatchObject({
      fourSymbol: 6, isMoving: true, changedGanZhi: '丁巳', changedSixRelative: '官鬼',
    });
    expect(reading.yaoRows[4]).toMatchObject({ isMoving: false, changedGanZhi: '戊戌', changedSixRelative: '父母' });
  });

  it.each([
    ['kun', 'qian', '地天泰'], ['qian', 'kun', '天地否'], ['qian', 'zhen', '天雷无妄'],
    ['gen', 'qian', '山天大畜'], ['zhen', 'qian', '雷天大壮'], ['qian', 'qian', '乾为天'],
  ] as const)('地脉道人位 %s 居 %s 成 %s', (person, direction, name) => {
    expect(computeYangzhaiHexagram(person, direction).name).toBe(name);
  });

  it('从正北起顺时针列出父亲的八个后天方位', () => {
    const choices = getYangzhaiAllDirectionsForPerson('qian');
    expect(choices.map(({ direction }) => direction)).toEqual(['北', '东北', '东', '东南', '南', '西南', '西', '西北']);
    expect(choices.map(({ hexagram }) => hexagram.name)).toEqual([
      '天水讼', '天山遯', '天雷无妄', '天风姤', '天火同人', '天地否', '天泽履', '乾为天',
    ]);
  });
});

describe('易经推命', () => {
  it('复算第 48–50 页男命四柱，天数 31、地数 36，同为乾', () => {
    const chart = computeTuimingChart({
      yearPillar: '己酉', monthPillar: '戊辰', dayPillar: '戊寅', hourPillar: '甲寅',
      gender: 'male', yuan: 'middle', solarTermHalf: 'yang',
    });
    expect(chart.numbers).toMatchObject({
      stemNums: [9, 1, 1, 6], branchNums: [[4, 9], [5, 10], [3, 8], [3, 8]],
      oddSum: 31, evenSum: 36, tianRemainder: 6, diRemainder: 6,
    });
    expect(chart).toMatchObject({ birthType: '阴男', tianTrigram: 'qian', diTrigram: 'qian', xiantian: { name: '乾为天' } });
    expect(chart.steps).toContain('天数 31 超过 25，扣去 25 得 6。');
  });

  it.each([
    ['戊午', '戊子', '戊子', '癸丑', 17, 26, 7, 6],
    ['庚子', '戊子', '丁亥', '丙申', 23, 30, 3, 3],
    ['丙午', '丙申', '丙子', '戊午', 25, 38, 5, 8],
    ['丙午', '丙申', '壬戌', '戊午', 29, 40, 4, 1],
    ['己酉', '己未', '丙辰', '丙子', 38, 46, 3, 6],
    ['丙午', '丙申', '癸丑', '乙酉', 30, 40, 5, 1],
    ['己酉', '丙申', '丙辰', '丙寅', 35, 50, 1, 2],
  ])('四柱 %s %s %s %s 按第 49 页阈值取数', (year, month, day, hour, oddSum, evenSum, tianRemainder, diRemainder) => {
    expect(computeTianDiNumbers({ year, month, day, hour })).toMatchObject({ oddSum, evenSum, tianRemainder, diRemainder });
  });

  it('拒绝六十甲子以外的干支', () => {
    expect(() => computeTianDiNumbers({ year: '甲丑', month: '戊辰', day: '戊寅', hour: '甲寅' })).toThrow(RangeError);
  });

  it.each([
    ['upper', 'male', true, 'gen'], ['upper', 'female', true, 'kun'],
    ['upper', 'male', false, 'gen'], ['upper', 'female', false, 'kun'],
    ['middle', 'male', true, 'gen'], ['middle', 'female', true, 'kun'],
    ['middle', 'male', false, 'kun'], ['middle', 'female', false, 'gen'],
    ['lower', 'male', true, 'li'], ['lower', 'female', true, 'dui'],
    ['lower', 'male', false, 'li'], ['lower', 'female', false, 'dui'],
  ] as const)('第 50 页 %s 元、%s、阳年 %s 时 5 寄 %s', (yuan, gender, yangYear, expected) => {
    const [yearPillar, monthPillar, dayPillar, hourPillar] = yangYear
      ? ['丙子', '丙子', '丙子', '庚申'] : ['辛亥', '戊子', '乙巳', '壬戌'];
    const chart = computeTuimingChart({ yearPillar, monthPillar, dayPillar, hourPillar, gender, yuan, solarTermHalf: 'yang' });
    expect(chart.numbers.tianRemainder).toBe(5);
    expect(chart.tianTrigram).toBe(expected);
    expect(chart.diTrigram).toBe('qian');
    const tianOnTop = chart.birthType === '阳男' || chart.birthType === '阴女';
    expect(chart.xiantian.upperTrigram).toBe(tianOnTop ? expected : 'qian');
    expect(chart.xiantian.lowerTrigram).toBe(tianOnTop ? 'qian' : expected);
  });

  it.each([
    [15, '子丑寅卯辰巳', [3, 3, 1, 2, 4, 5]],
    [45, '子丑寅卯辰巳', [4, 5, 4, 5, 1, 2]],
    [64, '子丑寅卯辰巳', [2, 4, 6, 2, 4, 6]],
    [6, '子丑寅卯辰巳', [2, 4, 5, 6, 1, 3]],
    [14, '子丑寅卯辰巳', [1, 2, 3, 4, 6, 5]],
    [14, '午未申酉戌亥', [5, 5, 1, 2, 3, 4]],
    [26, '午未申酉戌亥', [4, 5, 4, 5, 1, 2]],
    [47, '午未申酉戌亥', [1, 3, 6, 1, 3, 6]],
    [51, '午未申酉戌亥', [2, 3, 5, 6, 1, 4]],
    [24, '午未申酉戌亥', [2, 3, 4, 5, 6, 1]],
  ] as const)('第 51–52 页第 %i 卦在 %s 六时定位元堂', (number, hours, expected) => {
    const lines = HEXAGRAM_SEQUENCE[number - 1].lines;
    const actual = [...hours].map((hour) => computeYuanTang(lines, hour, 'male', 'yang').position);
    expect(actual).toEqual(expected);
  });

  it.each([
    [1, 'male', 'yang', [1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6]],
    [1, 'male', 'yin', [1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6]],
    [1, 'female', 'yang', [6, 5, 4, 6, 5, 4, 3, 2, 1, 3, 2, 1]],
    [1, 'female', 'yin', [1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6]],
    [2, 'female', 'yang', [1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6]],
    [2, 'female', 'yin', [1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6]],
    [2, 'male', 'yang', [1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6]],
    [2, 'male', 'yin', [6, 5, 4, 6, 5, 4, 3, 2, 1, 3, 2, 1]],
  ] as const)('第 51–52 页纯卦 %i、%s、%s 令核对十二时', (number, gender, half, expected) => {
    const lines = HEXAGRAM_SEQUENCE[number - 1].lines;
    expect(PAPER_BRANCHES.map((hour) => computeYuanTang(lines, hour, gender, half).position)).toEqual(expected);
  });

  it('第 53、56 页原例得到风水涣九二、地风升六五，先后大运 45 岁和 42 岁', () => {
    const chart = computeTuimingChart({
      yearPillar: '甲午', monthPillar: '丙寅', dayPillar: '戊子', hourPillar: '乙卯',
      gender: 'male', yuan: 'middle', solarTermHalf: 'yang',
    });
    expect(chart.numbers).toMatchObject({ oddSum: 15, evenSum: 40, tianRemainder: 5, diRemainder: 1 });
    expect(chart.steps.join('\n')).toContain('第 53 页此阳男算例指定天数为巽');
    expect(chart).toMatchObject({ tianTrigram: 'xun', diTrigram: 'kan' });
    expect(chart.xiantian).toMatchObject({
      name: '风水涣', yuanTang: 2, totalYears: 45, mutual: { name: '山雷颐' },
    });
    expect(chart.xiantian.dayun.map(({ label, startAge, endAge }) => [label, startAge, endAge])).toEqual([
      ['九二', 1, 9], ['六三', 10, 15], ['六四', 16, 21], ['九五', 22, 30], ['上九', 31, 39], ['初六', 40, 45],
    ]);
    expect(chart.houtian).toMatchObject({ name: '地风升', yuanTang: 5, totalYears: 42, mutual: { name: '雷泽归妹' } });
    expect(chart.houtian.dayun.map(({ label, startAge, endAge }) => [label, startAge, endAge])).toEqual([
      ['六五', 46, 51], ['上六', 52, 57], ['初六', 58, 63], ['九二', 64, 72], ['九三', 73, 81], ['六四', 82, 87],
    ]);
    expect(chart.houtian.najia.map((row) => row.najiaGanZhi)).toEqual(['辛丑', '辛亥', '辛酉', '癸丑', '癸亥', '癸酉']);
  });

  it.each([
    [29, 5, 'yin', '地水师', 5], [29, 5, 'yang', '雷地豫', 2],
    [3, 5, 'yin', '地雷复', 5], [3, 5, 'yang', '山地剥', 2],
    [39, 5, 'yin', '地山谦', 5], [39, 5, 'yang', '水地比', 2],
    [29, 6, 'yin', '水风井', 3], [29, 6, 'yang', '风雷益', 6],
    [3, 6, 'yin', '雷风恒', 3], [3, 6, 'yang', '风山渐', 6],
    [39, 6, 'yin', '山风蛊', 3], [39, 6, 'yang', '风水涣', 6],
  ] as const)('第 54–55 页至尊卦 %i 元堂 %i、%s 令变为 %s', (number, position, half, expected, newPosition) => {
    const transformed = transformHoutianHexagram(HEXAGRAM_SEQUENCE[number - 1], position, half);
    expect(findHexagramByLines(transformed.lines).name).toBe(expected);
    expect(transformed.yuanTang).toBe(newPosition);
  });

  it('至尊卦元堂在其他爻位时按一般规则变易', () => {
    const kan = combineTrigrams('kan', 'kan');
    const result = transformHoutianHexagram(kan, 2, 'yin');
    expect(result.yuanTang).toBe(5);
    expect(findHexagramByLines(result.lines).name).toBe('地水师');
  });
});

const PAPER_MING_SHEN = [
  '寅寅 丑卯 子辰 亥巳 戌午 酉未 申申 未酉 午戌 巳亥 辰子 卯丑',
  '卯卯 寅辰 丑巳 子午 亥未 戌申 酉酉 申戌 未亥 午子 巳丑 辰寅',
  '辰辰 卯巳 寅午 丑未 子申 亥酉 戌戌 酉亥 申子 未丑 午寅 巳卯',
  '巳巳 辰午 卯未 寅申 丑酉 子戌 亥亥 戌子 酉丑 申寅 未卯 午辰',
  '午午 巳未 辰申 卯酉 寅戌 丑亥 子子 亥丑 戌寅 酉卯 申辰 未巳',
  '未未 午申 巳酉 辰戌 卯亥 寅子 丑丑 子寅 亥卯 戌辰 酉巳 申午',
  '申申 未酉 午戌 巳亥 辰子 卯丑 寅寅 丑卯 子辰 亥巳 戌午 酉未',
  '酉酉 申戌 未亥 午子 巳丑 辰寅 卯卯 寅辰 丑巳 子午 亥未 戌申',
  '戌戌 酉亥 申子 未丑 午寅 巳卯 辰辰 卯巳 寅午 丑未 子申 亥酉',
  '亥亥 戌子 酉丑 申寅 未卯 午辰 巳巳 辰午 卯未 寅申 丑酉 子戌',
  '子子 亥丑 戌寅 酉卯 申辰 未巳 午午 巳未 辰申 卯酉 寅戌 丑亥',
  '丑丑 子寅 亥卯 戌辰 酉巳 申午 未未 午申 巳酉 辰戌 卯亥 寅子',
];

const PAPER_NAYIN = [
  '甲子乙丑海中金', '丙寅丁卯炉中火', '戊辰己巳大林木', '庚午辛未路旁土', '壬申癸酉剑锋金',
  '甲戌乙亥山头火', '丙子丁丑涧下水', '戊寅己卯城头土', '庚辰辛巳白镴金', '壬午癸未杨柳木',
  '甲申乙酉井泉水', '丙戌丁亥屋上土', '戊子己丑霹雳火', '庚寅辛卯松柏木', '壬辰癸巳长流水',
  '甲午乙未沙中金', '丙申丁酉山下火', '戊戌己亥平地木', '庚子辛丑壁上土', '壬寅癸卯金箔金',
  '甲辰乙巳覆灯火', '丙午丁未天河水', '戊申己酉大驿土', '庚戌辛亥钗钏金', '壬子癸丑桑拓木',
  '甲寅乙卯大溪水', '丙辰丁巳沙中土', '戊午己未天上火', '庚申辛酉石榴木', '壬戌癸亥大海水',
];

describe('紫微斗数', () => {
  it.each([
    ['center_left', 'face_up', '子午卯酉'],
    ['right', 'side', '寅申巳亥'],
    ['double', 'face_down', '辰戌丑未'],
  ] as const)('第 15 页发旋 %s 与睡相 %s 都指向 %s', (hairWhorl, sleepPosture, group) => {
    const inferred = inferBirthHoursByFeatures({ hairWhorl, sleepPosture });
    expect(inferred.groups.map((candidate) => candidate.group)).toEqual([group]);
    expect(inferred.groups[0].branches.join('')).toBe(group);
    expect(inferred.conflict).toBe(false);
    expect(inferred.verses.hairWhorl).toContain('子午卯酉单顶门，或偏左边二三分。');
    expect(inferred.verses.sleepPosture).toContain('临盆当试用心坚。');
  });

  it('单项特征可得四个时辰，两项冲突时保留各自的判断', () => {
    expect(inferBirthHoursByFeatures({}).groups).toHaveLength(3);
    expect(inferBirthHoursByFeatures({ sleepPosture: 'side' }).groups[0].group).toBe('寅申巳亥');
    const inferred = inferBirthHoursByFeatures({ hairWhorl: 'right', sleepPosture: 'face_down' });
    expect(inferred).toMatchObject({
      groups: [], conflict: true, hairWhorl: { group: '寅申巳亥' }, sleepPosture: { group: '辰戌丑未' },
    });
  });

  it.each(PAPER_MING_SHEN.map((row, index) => [index + 1, row] as const))('第 16 页 %i 月十二时命身宫', (month, row) => {
    const expected = row.split(' ');
    PAPER_BRANCHES.forEach((hour, index) => {
      const { ming, shen } = lookupMingShenPalace(month, hour);
      expect(ming + shen).toBe(expected[index]);
    });
  });

  it('正月子时和十二月亥时的命宫三方四正按第 16 页逆排', () => {
    expect(lookupMingShenPalace(1, '子')).toEqual({
      ming: '寅', shen: '寅', sanfangSizheng: { benGong: '寅', duiGong: '申', caibo: '戌', guanlu: '午' },
    });
    expect(lookupMingShenPalace(12, '亥')).toEqual({
      ming: '寅', shen: '子', sanfangSizheng: { benGong: '寅', duiGong: '申', caibo: '戌', guanlu: '午' },
    });
    expect(() => lookupMingShenPalace(13, '子')).toThrow(RangeError);
    expect(() => lookupMingShenPalace(1.5, '子')).toThrow(RangeError);
    expect(() => lookupMingShenPalace(1, '甲')).toThrow(RangeError);
  });

  it.each(PAPER_NAYIN)('第 17 页查验 %s 两个甲子纳音', (pair) => {
    const wuxingByLabel = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
    const nayin = pair.slice(4);
    const wuxingLabel = nayin.slice(-1) as keyof typeof wuxingByLabel;
    for (const ganzhi of [pair.slice(0, 2), pair.slice(2, 4)]) {
      expect(lookupSixtyNayin(ganzhi)).toEqual({ ganzhi, nayin, wuxingLabel, wuxing: wuxingByLabel[wuxingLabel] });
    }
  });

  it('无效纳音查询返回 null', () => {
    expect(lookupSixtyNayin('甲丑')).toBeNull();
    expect(lookupSixtyNayin('癸已')).toBeNull();
    expect(lookupSixtyNayin('')).toBeNull();
  });
});
