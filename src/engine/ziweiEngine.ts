import type { WuxingKey } from '../types/wisdom';
import { BRANCHES, STEMS } from './tuimingEngine';

type BirthHourFeatures = {
  hairWhorl?: 'center_left' | 'right' | 'double';
  sleepPosture?: 'face_up' | 'side' | 'face_down';
};

// 《天机道》PDF p.15。保留发旋歌诀的「戍」，可用于排盘的地支统一为「戌」。
const BIRTH_HOUR_GROUPS = [
  {
    branches: ['子', '午', '卯', '酉'],
    group: '子午卯酉',
    hairWhorl: 'center_left',
    hairWhorlVerse: '子午卯酉单顶门，或偏左边二三分。',
    sleepPosture: 'face_up',
    sleepPostureVerse: '子午卯酉面向天。',
  },
  {
    branches: ['寅', '申', '巳', '亥'],
    group: '寅申巳亥',
    hairWhorl: 'right',
    hairWhorlVerse: '寅申巳亥亦单顶，偏居右去始为真。',
    sleepPosture: 'side',
    sleepPostureVerse: '寅申巳亥侧身眠。',
  },
  {
    branches: ['辰', '戌', '丑', '未'],
    group: '辰戌丑未',
    hairWhorl: 'double',
    hairWhorlVerse: '辰戍丑未是双顶，胞胎受定正时辰。',
    sleepPosture: 'face_down',
    sleepPostureVerse: '辰戌丑未脸伏地。',
  },
] as const;

export function inferBirthHoursByFeatures(input: BirthHourFeatures) {
  const hairWhorl = BIRTH_HOUR_GROUPS.find((row) => row.hairWhorl === input.hairWhorl) ?? null;
  const sleepPosture = BIRTH_HOUR_GROUPS.find((row) => row.sleepPosture === input.sleepPosture) ?? null;
  const groups = BIRTH_HOUR_GROUPS.filter((row) =>
    (!hairWhorl || hairWhorl === row) && (!sleepPosture || sleepPosture === row));
  return {
    groups,
    hairWhorl,
    sleepPosture,
    conflict: hairWhorl !== null && sleepPosture !== null && hairWhorl !== sleepPosture,
    verses: {
      hairWhorl: BIRTH_HOUR_GROUPS.map((row) => row.hairWhorlVerse).join('\n'),
      sleepPosture: [...BIRTH_HOUR_GROUPS.map((row) => row.sleepPostureVerse), '临盆当试用心坚。'].join('\n'),
    },
  };
}

function branchAt(index: number): string {
  return BRANCHES[((index % 12) + 12) % 12];
}

export function lookupMingShenPalace(lunarMonth: number, birthBranch: string): {
  ming: string;
  shen: string;
  sanfangSizheng: { benGong: string; duiGong: string; caibo: string; guanlu: string };
} {
  if (!Number.isInteger(lunarMonth) || lunarMonth < 1 || lunarMonth > 12) {
    throw new RangeError('农历月须为 1 至 12 的整数');
  }
  const hourIndex = BRANCHES.indexOf(birthBranch as (typeof BRANCHES)[number]);
  if (hourIndex < 0) throw new RangeError(`「${birthBranch}」须为有效的生时地支`);

  // PDF p.16：寅起正月顺数到生月，子时同宫，逆数命宫、顺数身宫。
  // 闰月依表下注记用下月，调用者应传入已经调整的农历月。
  const monthIndex = lunarMonth + 1;
  const mingIndex = monthIndex - hourIndex;
  const ming = branchAt(mingIndex);
  return {
    ming,
    shen: branchAt(monthIndex + hourIndex),
    sanfangSizheng: {
      benGong: ming,
      duiGong: branchAt(mingIndex - 6),
      caibo: branchAt(mingIndex - 4),
      guanlu: branchAt(mingIndex - 8),
    },
  };
}

// 《天机道》PDF p.17，依原表顺序每项覆盖一对干支，保留「桑拓木」「沙中金」「沙中土」的写法。
const NAYIN_PAIRS = [
  '海中金', '炉中火', '大林木', '路旁土', '剑锋金',
  '山头火', '涧下水', '城头土', '白镴金', '杨柳木',
  '井泉水', '屋上土', '霹雳火', '松柏木', '长流水',
  '沙中金', '山下火', '平地木', '壁上土', '金箔金',
  '覆灯火', '天河水', '大驿土', '钗钏金', '桑拓木',
  '大溪水', '沙中土', '天上火', '石榴木', '大海水',
] as const;
const WUXING_BY_LABEL: Record<string, WuxingKey> = {
  木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water',
};

const NAYIN_BY_GANZHI = new Map(Array.from({ length: 60 }, (_, index) => {
  // 由甲子顺排，PDF p.17「壬辰癸已」中的第二个干支校为癸巳。
  const ganzhi = STEMS[index % 10] + BRANCHES[index % 12];
  return [ganzhi, NAYIN_PAIRS[Math.floor(index / 2)]] as const;
}));

export function lookupSixtyNayin(ganzhi: string): {
  ganzhi: string;
  nayin: string;
  wuxing: WuxingKey;
  wuxingLabel: string;
} | null {
  const nayin = NAYIN_BY_GANZHI.get(ganzhi);
  if (!nayin) return null;
  const wuxingLabel = nayin.slice(-1);
  return { ganzhi, nayin, wuxing: WUXING_BY_LABEL[wuxingLabel], wuxingLabel };
}
