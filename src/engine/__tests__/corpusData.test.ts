import { describe, expect, it } from 'vitest';
// @ts-ignore The scaffold omits @types/node. Vitest runs these imports in Node.
import { readFileSync, readdirSync } from 'node:fs';
// @ts-ignore The scaffold omits @types/node.
import { createHash } from 'node:crypto';
import { computeNajiaPan, HEXAGRAM_SEQUENCE } from '../ichingEngine';
import type {
  BaguaItem,
  ClinicalDataset,
  CorpusManifest,
  Hexagram64,
  JinguiDataset,
  NeijingDataset,
  ShanghanDataset,
  ShennongDataset,
  SourceRef,
  TianjiDataset,
  WuxingDataset,
} from '../../types/wisdom';

const publicDirectory = new URL('../../../public/', import.meta.url);
const names = [
  'bagua', 'clinical', 'hexagrams64', 'jingui', 'manifest',
  'neijing', 'shanghanlun', 'shennong', 'tianji', 'wuxing',
];
const sourceFiles: Record<string, number | null> = {
  '倪海厦人间道.pdf': 146,
  '倪海厦天机道.pdf': 75,
  '倪海厦地脉道.pdf': 65,
  '文稿/天纪天机道听课笔记，精彩绝伦.doc': null,
  '文稿/倪海厦人纪系列之伤寒论.pdf': 209,
  '文稿/倪海厦人纪系列之金匮要略.pdf': 419,
  '文稿/倪海厦人纪系列之神农本草经.pdf': 154,
  '文稿/倪海厦人纪系列之黄帝内经.pdf': 461,
  '文稿/倪海厦先生医案.pdf': 93,
  '文稿/倪海厦传统中医跟诊过程.doc': null,
  '文稿/倪海厦地纪日记0-7.doc': null,
};
const tianjiSource = '倪海厦天机道.pdf';
const branches = [...'子丑寅卯辰巳午未申酉戌亥'];

function read<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`data/${name}.json`, publicDirectory), 'utf8')) as T;
}

const bagua = read<BaguaItem[]>('bagua');
const hexagrams = read<Hexagram64[]>('hexagrams64');
const manifest = read<CorpusManifest>('manifest');
const wuxing = read<WuxingDataset>('wuxing');
const tianji = read<TianjiDataset>('tianji');
const shanghan = read<ShanghanDataset>('shanghanlun');
const jingui = read<JinguiDataset>('jingui');
const shennong = read<ShennongDataset>('shennong');
const neijing = read<NeijingDataset>('neijing');
const clinical = read<ClinicalDataset>('clinical');

function range(length: number, first = 1): number[] {
  return Array.from({ length }, (_, index) => first + index);
}

function checkOrder(items: readonly number[]) {
  expect(items).toEqual([...items].sort((a, b) => a - b));
}

function nonEmpty(values: readonly string[]) {
  for (const value of values) expect(value.trim()).not.toBe('');
}

function checkRef(source: SourceRef) {
  expect(sourceFiles).toHaveProperty([source.file]);
  const pageCount = sourceFiles[source.file];
  if (pageCount === null) return;
  expect(source.pages).toMatch(/^\d+(?:-\d+)?(?:, \d+(?:-\d+)?)*$/);
  for (const pages of source.pages?.split(', ') ?? []) {
    const [start, end = start] = pages.split('-').map(Number);
    expect(start).toBeGreaterThanOrEqual(1);
    expect(end).toBeGreaterThanOrEqual(start);
    expect(end).toBeLessThanOrEqual(pageCount);
  }
}

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value === null || typeof value !== 'object') return [];
  if ('file' in value && typeof value.file === 'string') checkRef(value as SourceRef);
  return Object.values(value).flatMap(collectStrings);
}

function sha256(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('文献清单及文本完整性', () => {
  it('登记 11 份文献和 3 份排除件，统计与交付文件一致', () => {
    expect(readdirSync(new URL('data/', publicDirectory)).sort()).toEqual(names.map(name => `${name}.json`));
    expect(Object.fromEntries(manifest.includedFiles.map(item => [item.file, item.pages]))).toEqual(sourceFiles);
    expect(manifest.includedFiles).toHaveLength(11);
    for (const item of manifest.includedFiles) {
      expect(item.chars).toBeGreaterThan(1000);
      nonEmpty([item.moduleTarget, item.itemCountLabel]);
    }
    expect(manifest.excludedFiles.map(file => file.file)).toEqual(
      ['cov001', 'cov002', 'leg001'].map(name => `文稿/${name}.pdg`),
    );
    for (const item of manifest.excludedFiles) {
      expect(item.reason).toContain('唐卡的故事之男女双修');
      expect(item.reason).toMatch(/封面|版权页/);
      expect(sourceFiles).not.toHaveProperty([item.file]);
    }
    expect(manifest.totals).toEqual({
      documentsIncluded: 11,
      hexagrams: hexagrams.length,
      hexagramImages: readdirSync(new URL('hexagrams/', publicDirectory)).length,
      shanghanClauses: shanghan.clauses.length,
      jinguiChapters: jingui.chapters.length,
      shennongHerbs: shennong.herbs.length,
      neijingChapters: neijing.chapters.length,
      clinicalCases: clinical.yian.cases.length,
      dijiEntries: clinical.dijiDiary.entries.length,
    });
  });

  it('约束九份内容数据的已核对版本', () => {
    // The manifest includes a host path and source timestamp. The other files
    // are pinned after rebuilding from the specified editions.
    const hashes = names.filter(name => name !== 'manifest').map(name => {
      return sha256(readFileSync(new URL(`data/${name}.json`, publicDirectory)));
    });
    expect(sha256(hashes.join('\n'))).toBe('b8ec132a6530d99a1e0ffc712fadefe52d6bf7c7513409dff4164d12f9b4e223');
  });

  it('移除同坐标重绘、页眉页脚，保留逐字排印的原文叠词', () => {
    const strings = [bagua, hexagrams, wuxing, tianji, shanghan, jingui, shennong, neijing, clinical]
      .flatMap(collectStrings);
    const genuineRepeat = '为什么叫脉促?促脉跳跳跳跳,突然停掉';
    const repeats = strings.flatMap(value => value.replace(genuineRepeat, '').match(/(\p{Script=Han})\1{3,}/gu) ?? []);
    expect(repeats).toEqual([]);
    expect(strings.filter(value => value.includes(genuineRepeat))).toHaveLength(1);
    expect(hexagrams[0].renjiandao.fullText).toContain('君子終日乾乾');
    expect(hexagrams[14].renjiandao.fullText).toContain('謙謙君子');
    for (const value of strings) {
      expect(value).not.toMatch(/\uFFFD|\x00|2010-05-09定稿|勤求古訓[， ]*博采眾方|20100907非打印第一版/);
    }
  });
});

describe('易经、五行和天机道表格', () => {
  it('核对八卦源文、卦象、先天及后天罗盘方向与纳甲次序', () => {
    expect(bagua.map(item => item.name)).toEqual([...'乾兑离震巽坎艮坤']);
    const directions = ['南', '西南', '西', '西北', '北', '东北', '东', '东南'];
    const expectedNajia = [
      '甲子甲寅甲辰/壬午壬申壬戌', '丁巳丁卯丁丑/丁亥丁酉丁未',
      '己卯己丑己亥/己酉己未己巳', '庚子庚寅庚辰/庚午庚申庚戌',
      '辛丑辛亥辛酉/辛未辛巳辛卯', '戊寅戊辰戊午/戊申戊戌戊子',
      '丙辰丙午丙申/丙戌丙子丙寅', '乙未乙巳乙卯/癸丑癸亥癸酉',
    ];
    for (const [index, item] of bagua.entries()) {
      const first = '乾巽坎艮坤震离兑'.indexOf(item.name);
      const later = '离坤兑乾坎艮震巽'.indexOf(item.name);
      const bitMask = 7 - index;
      expect(item.lines).toEqual([4, 2, 1].map(bit => Number(Boolean(bitMask & bit))));
      expect(item.symbol.codePointAt(0)).toBe(0x2630 + index);
      expect(item.xiantian).toMatchObject({ number: index + 1, direction: directions[first], angleDeg: first * 45 });
      expect(item.houtian).toMatchObject({
        luoshuNumber: [6, 7, 9, 3, 4, 1, 8, 2][index],
        direction: directions[later],
        angleDeg: later * 45,
      });
      expect(`${item.najia.lower.join('')}/${item.najia.upper.join('')}`).toBe(expectedNajia[index]);
      expect(item.xingwuText.startsWith(`${item.name}卦${item.symbol}：`)).toBe(true);
      expect(item.xingwuText.length).toBeGreaterThan(100);
      expect(item.source).toMatchObject({ file: tianjiSource, pages: '13-14, 61' });
      nonEmpty([item.nature, item.mnemonic, item.houtian.familyRole, item.houtian.familyDetail]);
    }
    expect(bagua.find(item => item.key === 'xun')?.xingwuText.endsWith('此巽为风之天道也。')).toBe(true);
  });

  it('逐卦核对八宫、世应、纳甲六亲，并与 ichingEngine 演算引擎 100% 交叉一致', () => {
    expect(hexagrams.map(hex => hex.number)).toEqual(range(64));
    expect(new Set(hexagrams.map(hex => hex.lines.join(''))).size).toBe(64);
    const positions = {
      八纯卦: 6, 一世卦: 1, 二世卦: 2, 三世卦: 3, 四世卦: 4, 五世卦: 5, 游魂卦: 4, 归魂卦: 3,
    };
    const changesByGroup = {
      八纯卦: [], 一世卦: [0], 二世卦: [0, 1], 三世卦: [0, 1, 2], 四世卦: [0, 1, 2, 3],
      五世卦: [0, 1, 2, 3, 4], 游魂卦: [0, 1, 2, 4], 归魂卦: [4],
    };
    for (const hex of hexagrams) {
      const lower = bagua.find(item => item.key === hex.lowerTrigram)!;
      const upper = bagua.find(item => item.key === hex.upperTrigram)!;
      const palace = bagua.find(item => item.key === hex.palace)!;
      const engineHex = HEXAGRAM_SEQUENCE[hex.number - 1];
      const enginePan = computeNajiaPan(hex.lines);

      expect(hex.unicode.codePointAt(0)).toBe(0x4dc0 + hex.number - 1);
      expect(hex.lines).toEqual([...lower.lines, ...upper.lines]);
      expect(hex.lines).toEqual([...engineHex.lines]);
      expect(hex.upperTrigram).toBe(engineHex.upperTrigram);
      expect(hex.lowerTrigram).toBe(engineHex.lowerTrigram);
      expect(hex.palace).toBe(engineHex.palace);
      expect(hex.shiYao).toBe(engineHex.shiYao);
      expect(hex.yingYao).toBe(engineHex.yingYao);
      expect(hex.shiYingGroup).toBe(engineHex.shiYingGroup);

      const changes: readonly number[] = changesByGroup[hex.shiYingGroup];
      expect(hex.lines.map((bit, i) => bit ^ Number(changes.includes(i)))).toEqual([...palace.lines, ...palace.lines]);
      expect(hex.palaceLabel).toBe(`${palace.name}宫`);
      expect(hex.palaceWuxing).toBe(palace.wuxing);
      expect(hex.shiYao).toBe(positions[hex.shiYingGroup]);
      expect(Math.abs(hex.shiYao - hex.yingYao)).toBe(3);

      const table = hex.tianjidaoShiYing;
      expect(table.source).toMatchObject({ file: tianjiSource, pages: String(table.page) });
      expect(table.source.section).toBeTruthy();
      expect(table.source.section).not.toContain('\n');
      expect(table.page).toBe(68 + Math.floor((hex.number - 1) / 16));
      expect(table.najiaGanZhi).toEqual([...lower.najia.lower, ...upper.najia.upper]);
      expect(table.najiaGanZhi).toEqual(enginePan.najia.map(row => row.najiaGanZhi));
      expect(table.sixRelatives).toEqual(enginePan.najia.map(row => row.sixRelative));
    }
    // 复、鼎两卦原表误植已按 p.61 总表校订并在 section 中透明备注
    expect(hexagrams[23].tianjidaoShiYing.najiaGanZhi[1]).toBe('庚寅');
    expect(hexagrams[23].tianjidaoShiYing.source.section).toContain('校订');
    expect(hexagrams[49].tianjidaoShiYing.najiaGanZhi.slice(3)).toEqual(['己酉', '己未', '己巳']);
    expect(hexagrams[49].tianjidaoShiYing.source.section).toContain('校订');
  });

  it('六十四卦的原图、卦辞、阳宅解和六爻齐全', () => {
    const imageNames = range(64).map(i => `hex-${String(i).padStart(2, '0')}.png`);
    expect(readdirSync(new URL('hexagrams/', publicDirectory)).sort()).toEqual(imageNames);
    const hashes = [];
    for (const hex of hexagrams) {
      const literal = hex.renjiandao;
      const geography = hex.dimaidao;
      nonEmpty([hex.name, hex.shortName, hex.traditionalName, literal.historicalNote, literal.pictureDescription,
        literal.keXiang, literal.guaCi, literal.fullText, geography.fullText]);
      // 严防《地脉道》摘要与首条分项重复渲染、漏字或并条回退
      expect(geography.summary || geography.points.length > 0).toBeTruthy();
      if (geography.summary && geography.points.length > 0) {
        expect(geography.summary).not.toBe(geography.points[0]);
      }
      const diBody = geography.fullText.split('\n').slice(1).join('').replace(/\s+/g, '');
      expect((geography.summary + geography.points.join('')).replace(/\s+/g, '')).toBe(diBody);
      for (const pt of geography.points) {
        expect((pt.match(/(?:^|[。！？；])[一二三四五六七八九十]+、/g) ?? []).length).toBeLessThanOrEqual(1);
      }
      expect(literal.pictureInterpretations.length).toBeGreaterThan(0);
      expect(literal.source.pages).toBe(literal.pageStart === literal.pageEnd
        ? String(literal.pageStart) : `${literal.pageStart}-${literal.pageEnd}`);
      expect(literal.yaoList.map(yao => yao.position)).toEqual(range(hex.number <= 2 ? 7 : 6));
      for (const yao of literal.yaoList) {
        nonEmpty([yao.original, yao.commentary, yao.roleLevel]);
        if (yao.position <= 6) expect(Number(yao.label.includes('九'))).toBe(hex.lines[yao.position - 1]);
      }
      expect(hex.imagePath).toBe(`/hexagrams/${imageNames[hex.number - 1]}`);
      const bytes = readFileSync(new URL(hex.imagePath!.slice(1), publicDirectory));
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      expect(bytes.readUInt32BE(16)).toBeGreaterThan(100);
      expect(bytes.readUInt32BE(20)).toBeGreaterThan(100);
      hashes.push(sha256(bytes));
    }
    expect(new Set(hashes).size).toBe(64);
    expect(sha256(hashes.join('\n'))).toBe('404aa42622fe3623adba04bd47dbc2a78d1998e6bae8788dc48832847071e033');
    expect(hexagrams[0].renjiandao.yaoList[0].original).toBe('潛龍勿用。');
    expect(hexagrams[0].renjiandao.wenYanText).toContain('文言曰：元者，善之長也');
    expect(hexagrams[1].renjiandao.wenYanText).toContain('文言曰：坤至柔而動也剛');
    // 严防 #11 地天泰图说串入下段序卦，并验证 63 卦序卦总论已入库
    expect(hexagrams[10].renjiandao.pictureDescription).not.toContain('履之後');
    expect(hexagrams[10].renjiandao.introText).toContain('履之後（有禮而始終如一）則有泰');
    expect(hexagrams.filter(h => Boolean(h.renjiandao.introText)).length).toBe(63);
    // 严防 #41 山泽损、#47 泽水困三四条粘连回退
    expect(hexagrams[40].dimaidao.points).toHaveLength(4);
    expect(hexagrams[46].dimaidao.points).toHaveLength(4);
    expect(hexagrams[2].renjiandao.yaoList[2].original).toBe('即鹿无虞，惟入于林中，君子幾，不如舍，往吝。');
    expect(hexagrams[14].renjiandao.fullText).toContain('六三：嗚謙，貞吉。');
    expect(hexagrams[14].renjiandao.yaoList[1].label).toBe('六二');
  });

  it('验证命身表 144 格、干支纳音与笔记栏目', () => {
    const rows = tianji.mingShenTable.rows;
    expect(rows.map(row => row.month)).toEqual(range(12));
    expect(tianji.mingShenTable.source).toMatchObject({ file: tianjiSource, pages: '16' });
    for (const [month, row] of rows.entries()) {
      expect(Object.keys(row.cells)).toEqual(branches);
      for (const [hour, branch] of branches.entries()) {
        expect(row.cells[branch]).toEqual({
          ming: branches[(month + 14 - hour) % 12],
          shen: branches[(month + 2 + hour) % 12],
        });
      }
    }
    expect(tianji.ziweiBirthHour.hairWhorlRules).toHaveLength(3);
    expect(tianji.ziweiBirthHour.sleepPostureRules).toHaveLength(3);
    expect(tianji.renjiandaoYaoLevelGuide.levels.map(level => level.title)).toEqual(
      ['下民', '將位', '宰相', '君側', '君位', '終極'],
    );
    expect(tianji.ziweiNotes.twelvePalaces).toHaveLength(12);
    expect(tianji.ziweiNotes.twelvePalaces.find(p => p.branch === '丑')?.palaceName).toBe('官禄宫');
    expect(tianji.ziweiNotes.twelvePalaces.some(p => p.palaceName.includes('宫禄'))).toBe(false);
    expect(tianji.ziweiNotes.sihua).toHaveLength(4);
    expect(tianji.ziweiNotes.stars).toHaveLength(15);
    expect(tianji.ziweiNotes.stars.some(s => s.name === '巨门')).toBe(true);
    expect(tianji.ziweiNotes.stars.some(s => s.name === '禄存')).toBe(true);
    expect(tianji.ziweiNotes.patterns.length).toBeGreaterThanOrEqual(25);
    expect(wuxing.elements.map(element => element.name)).toEqual([...'木火土金水']);
    for (const element of wuxing.elements) {
      expect(element.shennongSummary.length).toBeGreaterThan(40);
    }
    expect(wuxing.xiantianVsHoutian).toHaveLength(5);
    expect(wuxing.tianganTable.map(stem => stem.stem)).toEqual([...'甲乙丙丁戊己庚辛壬癸']);
    expect(wuxing.dizhiTable.map(branch => branch.branch)).toEqual(branches);
    expect(wuxing.nayinJiazi).toHaveLength(60);
    expect(wuxing.nayinJiazi[0]).toMatchObject({ ganzhi: '甲子', nayin: '海中金' });
    expect(wuxing.nayinJiazi[59]).toMatchObject({ ganzhi: '癸亥', nayin: '大海水' });
    expect(wuxing.tianjiFivePalaces).toHaveLength(5);
    expect(wuxing.tianjiFiveStars).toHaveLength(5);
  });
});

describe('人纪和临床', () => {
  it('黄帝内经以视觉页序和文字颜色还原原文、倪注与篇名', () => {
    expect(neijing.chapters.map(chapter => chapter.index)).toEqual(range(73));
    expect(neijing.chapters.slice(0, 3).map(chapter => chapter.title)).toEqual([
      '上古天眞论篇第一', '四气调神大论篇第二', '生气通天论篇第三',
    ]);
    const openings = [
      '昔在黄帝，生而神灵，弱而能言，幼而徇齐，长而敦敏，成而登天。',
      '春三月，此谓发陈，天地倶生，万物以荣。',
      '黄帝曰，夫自古通天者，生之本。本于阴阳天地之间，六合之内。',
    ];
    for (const [index, chapter] of neijing.chapters.entries()) {
      const { paragraphs } = chapter;
      checkOrder(paragraphs.map(paragraph => paragraph.page));
      expect(paragraphs[0]).toEqual({ kind: 'heading', text: chapter.title, page: chapter.pageStart });
      expect(paragraphs.at(-1)?.page).toBe(chapter.pageEnd);
      nonEmpty(paragraphs.map(paragraph => paragraph.text));
      if (index >= openings.length) continue;
      expect(paragraphs.slice(0, 3).map(paragraph => paragraph.kind)).toEqual(['heading', 'original', 'commentary']);
      expect(paragraphs[1].text.startsWith(openings[index])).toBe(true);
    }
    expect(sha256(neijing.chapters.slice(0, 3).map(chapter => chapter.paragraphs
      .map(paragraph => `${paragraph.page}|${paragraph.kind}|${paragraph.text}`).join('\n')).join('\n'))).toBe('dfeb02acc1d8867986790aad3955ca66d64954265e4759aa7e9a1e19772d35b8');
    // 原 PDF 共 54 处缺字方框 □（含 7 处 \0 映射字形），全部忠实保留
    const boxCount = neijing.chapters.reduce(
      (sum, ch) => sum + ch.paragraphs.reduce((s, p) => s + (p.text.match(/□/g)?.length ?? 0), 0),
      0,
    );
    expect(boxCount).toBe(54);
  });

  it('伤寒、金匮、本草以原书顺序编排，缺载处保留原有状态', () => {
    expect(shanghan.clauses).toHaveLength(389);
    expect(shanghan.sections).toHaveLength(8);
    checkOrder(shanghan.clauses.map(clause => clause.page));
    expect(shanghan.clauses[0]).toMatchObject({ clauseNumber: '一', original: '“太阳之为病,脉浮,头项强痛而恶寒。”', page: 9 });
    // 验证补拆出的 3 条无书签条文及 6 条双号并条无前缀泄漏
    for (const num of ['十', '五四', '二五四', '四二、三', '九八、九', '一〇八、九', '二三二、三', '三四八、九', '三五三、四']) {
      const clause = shanghan.clauses.find(c => c.clauseNumber === num);
      expect(clause, `应存在条文 ${num}`).toBeDefined();
      expect(clause!.original).not.toMatch(/^[一二三四五六七八九十]+[：:、]/);
    }
    for (const clause of shanghan.clauses) {
      expect(shanghan.sections).toContain(clause.section);
      nonEmpty([clause.clauseNumber, clause.title, clause.original]);
    }
    expect(shanghan.clauses.filter(clause => !clause.commentary).map(clause => clause.clauseNumber))
      .toEqual(['六九', '一一二', '二二〇', '三九五']);
    expect(jingui.chapters.length).toBeGreaterThanOrEqual(20);
    checkOrder(jingui.chapters.map(chapter => chapter.pageStart));
    expect(jingui.chapters[1].title).toBe('藏府经络先后病脉证第一');
    for (const chapter of jingui.chapters) {
      nonEmpty([chapter.title]);
      expect(chapter.entries.length).toBeGreaterThan(0);
      checkOrder(chapter.entries.map(entry => entry.page));
      for (const entry of chapter.entries) {
        nonEmpty([entry.heading, entry.content]);
        expect(entry.page).toBeGreaterThanOrEqual(chapter.pageStart);
        expect(entry.page).toBeLessThanOrEqual(chapter.pageEnd);
      }
    }
    expect(shennong.herbs.length).toBeGreaterThanOrEqual(320);
    checkOrder(shennong.herbs.map(herb => herb.page));
    expect([...new Set(shennong.herbs.map(herb => herb.grade))]).toEqual(['上经', '中经', '下经', '增补']);
    expect(shennong.herbs[0]).toMatchObject({ indexLabel: '一', name: '丹砂', grade: '上经', taste: ['甘'], nature: '微寒', page: 19 });
    for (const herb of shennong.herbs) {
      nonEmpty([herb.indexLabel, herb.name, herb.originalText || herb.commentary]);
      if (herb.taste.length) expect(herb.taste.join('')).toMatch(/^[酸苦甘辛咸淡涩]+$/);
    }
    const unrecorded = shennong.herbs.find(herb => herb.name === '蒴翟细叶')!;
    expect(unrecorded).toMatchObject({ originalText: '', taste: [], nature: '' });
    expect(unrecorded.commentary).toContain('现无资料可查');
  });

  it('医案保留原书日期和双栏顺序，跟诊及地纪按源文章节切分', () => {
    const cases = clinical.yian.cases;
    expect(cases).toHaveLength(109);
    checkOrder(cases.map(entry => entry.page));
    expect(cases[0]).toMatchObject({ date: '03/29/2005', page: 2 });
    expect(cases[0].content).toContain('了700公里车来看我');
    expect(cases[0].content.indexOf('直升到口周围')).toBeGreaterThan(cases[0].content.indexOf('了700公里车来看我'));
    expect(cases.some(entry => entry.date === '12/29/2004')).toBe(false);
    // 验证补拆末段 2 案、繁体经方匹配及否定语境症状防误标
    expect(cases.some(entry => entry.title === '麻黃附子細辛湯症' && entry.formulas.includes('麻黃附子細辛湯'))).toBe(true);
    expect(cases.some(entry => entry.title === '你只能活兩次' && entry.date === '09/20/2006')).toBe(true);
    expect(cases.find(entry => entry.title === '桂枝芍藥知母湯症')?.formulas).toContain('桂枝芍藥知母湯');
    expect(cases.find(entry => entry.id === 'yian-025')?.tags).not.toContain('中风');
    for (const entry of cases) {
      if (entry.date !== '未注明日期') {
        expect(entry.date).toMatch(/^\d{1,2}\/\d{1,2}\/\d{4}$/);
        expect(entry.content).toContain(entry.date);
      }
      nonEmpty([entry.title, entry.content]);
      const plain = entry.content.replace(/\s+/g, '');
      for (const tag of [...entry.tags, ...entry.formulas]) expect(plain).toContain(tag);
    }
    expect(clinical.genzhen.sections).toHaveLength(14);
    expect(clinical.genzhen.sections.slice(0, 5).map(section => section.title)).toEqual([
      '倪海厦传统中医跟诊过程（心得）', '一、知常达变', '二、精确诊断，明辩阴阳', '三、法象天道，扶阳祛邪', '四、药简力专，敢用毒药',
    ]);
    expect(clinical.genzhen.sections.map(s => s.content).join('').replace(/\s+/g, ''))
      .toBe(clinical.genzhen.fullText.replace(/\s+/g, ''));
    expect(clinical.dijiDiary.entries.map(entry => entry.index)).toEqual(range(8, 0));
    expect(clinical.dijiDiary.entries.map(entry => entry.location)).toEqual(
      ['', '安徽合肥', '四川成都', '河南郑州', '陕西', '山西 塞内与塞外', '湖北武当山', '桂林阳朔'],
    );
    for (const entry of clinical.dijiDiary.entries) nonEmpty([entry.title, entry.content]);
  });
});
