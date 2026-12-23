import { readGaimingSource } from '../gaimingSource';
import { describe, expect, it } from 'vitest';
// @ts-ignore Vitest runs in Node without @types/node in tsconfig.
import { existsSync, readFileSync, statSync } from 'node:fs';
import type { GaimingDataset } from '../../types/gaiming';

const knowledgeUrl = new URL('../../../public/gaiming/knowledge.json', import.meta.url);
const rawJson = readFileSync(knowledgeUrl, 'utf8');
const dataset = JSON.parse(rawJson) as GaimingDataset;

describe('《改命记实录》个人干货知识库数据完整性', () => {
  it('元数据、体积控制、序列统计与分类统计严格一致', () => {
    const sizeBytes = statSync(knowledgeUrl).size;
    expect(sizeBytes).toBeGreaterThan(200_000);
    // 全书 986 篇全量精读卡 + 索引（indent=2）合理体积上限，单条防搬运仍由下方 cardChars < 1200 守卫
    expect(sizeBytes).toBeLessThan(2_500_000);

    expect(dataset.meta.bookTitle).toBe('改命记实录');
    expect(dataset.meta.author).toBe('道之光');
    expect(dataset.meta.totalChaptersInBook).toBe(dataset.chapterIndex.length);
    expect(dataset.meta.totalChaptersInBook).toBeGreaterThanOrEqual(950);
    expect(dataset.meta.curatedEntryCount).toBe(dataset.entries.length);
    expect(dataset.entries.length).toBeGreaterThanOrEqual(340);
    if (dataset.meta.reviewedCount >= dataset.meta.totalChaptersInBook) {
      expect(dataset.meta.scopeNote).not.toContain('其余卡片包含自动选句');
    }

    const seriesSum = Object.values(dataset.meta.seriesCounts).reduce((a, b) => a + b, 0);
    expect(seriesSum).toBe(dataset.entries.length);

    expect(dataset.categories).toHaveLength(8);
    const catSum = dataset.categories.reduce((sum, c) => sum + c.entryCount, 0);
    expect(catSum).toBe(dataset.entries.length);
    for (const c of dataset.categories) {
      expect(c.entryCount).toBeGreaterThan(0);
      const actual = dataset.entries.filter((e) => e.category === c.key).length;
      expect(actual).toBe(c.entryCount);
    }
  });

  it('无水印、无分页广告、无乱码残余，且每条词条结构精炼完整', () => {
    expect(rawJson).not.toMatch(
      /shuhaige\.net|ixdzs8|爱下电子书|本小章还未完|小主，这个章节后面还有哦|评论见图|见下图|点我头像进群|\uFFFD|\?\?\?/i,
    );

    const ids = new Set<string>();
    const validCategories = new Set(dataset.categories.map((c) => c.key));

    for (const entry of dataset.entries) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(validCategories.has(entry.category)).toBe(true);
      expect(entry.chapterLabel.trim()).not.toBe('');
      expect(entry.title.trim()).not.toBe('');
      expect(entry.summary.trim().length).toBeGreaterThanOrEqual(10);
      expect(entry.keyPoints.length).toBeGreaterThanOrEqual(3);
      expect(entry.tags.length).toBeGreaterThanOrEqual(1);
      for (const kp of entry.keyPoints) {
        expect(kp.trim().length).toBeGreaterThanOrEqual(4);
      }
      // 严禁把整章小说全文直接搬运进干货卡
      const cardChars =
        entry.summary.length +
        entry.keyPoints.join('').length +
        entry.actionSteps.join('').length +
        entry.warnings.join('').length +
        entry.quotes.join('').length;
      expect(cardChars).toBeLessThan(1200);
    }
  });

  it('全书目录索引顺序递增且所有 curated 条目引用有效', () => {
    const entryById = new Map(dataset.entries.map((e) => [e.id, e]));
    let curatedCount = 0;

    for (let i = 0; i < dataset.chapterIndex.length; i++) {
      const item = dataset.chapterIndex[i];
      expect(item.chapterIndex).toBe(i + 1);
      expect(item.chapterLabel.trim()).not.toBe('');
      expect(item.title.trim()).not.toBe('');
      if (item.curated) {
        curatedCount++;
        expect(item.entryId).toBeTruthy();
        const target = entryById.get(item.entryId!);
        expect(target).toBeDefined();
        expect(target!.chapterIndex).toBe(item.chapterIndex);
      } else {
        expect(item.entryId).toBeNull();
      }
    }

    expect(curatedCount).toBe(dataset.entries.length);
  });

  it('五大硬核速查工具数据齐全且符合原书核心锚点', () => {
    const { xiangshu, baxing, gongfa, wuxingClothing, avatarAndRedlines } = dataset.quickRefs;

    expect(xiangshu.readingRules.length).toBeGreaterThanOrEqual(4);
    expect(xiangshu.stopWarnings.some((w) => w.includes('头、心、胃'))).toBe(true);
    expect(xiangshu.recipes.length).toBeGreaterThanOrEqual(36);
    expect(xiangshu.recipes.some((r) => r.formula === '070' && r.symptom.includes('晕车'))).toBe(true);

    expect(baxing.stars).toHaveLength(8);
    expect(baxing.stars.filter((s) => s.polarity === '四吉星')).toHaveLength(4);
    expect(baxing.stars.filter((s) => s.polarity === '四凶星')).toHaveLength(4);
    expect(baxing.threeElementsRule.some((r) => r.includes('1349') && r.includes('2786'))).toBe(true);

    expect(gongfa.length).toBeGreaterThanOrEqual(8);
    expect(gongfa.some((g) => g.name.includes('洗心养神'))).toBe(true);
    expect(gongfa.some((g) => g.name.includes('六字诀'))).toBe(true);
    expect(gongfa.some((g) => g.name.includes('金刚功'))).toBe(true);

    expect(wuxingClothing.rules).toHaveLength(5);
    expect(wuxingClothing.palaceMnemonic.some((m) => m.includes('戴九履一'))).toBe(true);

    expect(avatarAndRedlines.avatarPrinciples.length).toBeGreaterThanOrEqual(5);
    expect(avatarAndRedlines.nameTaboos.length).toBeGreaterThanOrEqual(4);
    expect(avatarAndRedlines.coreRedlines.length).toBeGreaterThanOrEqual(6);
  });
});

describe('本地正文与卡片定位', () => {
  // GB18030 fixture with two 第1章 headers, mixed line endings and indented text.
  const bytes = new Uint8Array([181, 218, 49, 213, 194, 188, 215, 13, 10, 161, 161, 161, 161, 188, 215, 13, 10, 181, 218, 49, 213, 194, 210, 210, 10, 161, 161, 161, 161, 210, 210]).buffer;
  const hash = '4265372cdda272fa89c65a1ca57fc879a7d931ce9d8dae26746efbb10645c0d6';

  it('同号章节按原始顺序分别定位', async () => {
    expect(await readGaimingSource(bytes, hash, 2)).toEqual([['甲'], ['乙']]);
  });

  it('拒绝错版或章节数量不一致的文本', async () => {
    await expect(readGaimingSource(bytes, dataset.meta.sourceSha256, 2)).rejects.toThrow('版本不符');
    await expect(readGaimingSource(bytes, hash, 1)).rejects.toThrow('章节数量不符');
  });

  it('每一章都有独立卡片，自动摘录不推导步骤和警告', () => {
    expect(dataset.chapterIndex).toHaveLength(986);
    expect(dataset.entries.filter(e => e.series === 'story')).toHaveLength(594);
    dataset.chapterIndex.forEach((ch, i) => {
      const entry = dataset.entries[i];
      expect(ch.entryId).toBe(entry.id);
      expect(entry.id).toBe('gm-' + String(i + 1).padStart(4, '0'));
      expect(entry.title).toBe(ch.title);
      if (entry.series === 'story' && !entry.reviewed) {
        expect(new Set([entry.summary, ...entry.keyPoints]).size).toBe(4);
        expect([...entry.actionSteps, ...entry.warnings, ...entry.quotes]).toEqual([]);
      }
    });
  });
});

it('精读卡按段落溯源，进度只统计逐章整理的条目', () => {
  const reviewed = dataset.entries.filter(e => e.reviewed);
  expect(reviewed.length).toBe(dataset.meta.reviewedCount);
  expect(reviewed.slice(0, 10).map(e => e.chapterIndex)).toEqual([1,2,3,4,5,6,7,8,9,10]);
  for (const entry of reviewed) {
    expect(entry.seriesLabel).toContain('精读');
    for (const point of entry.keyPoints) expect(point).toMatch(/^第[1-9][0-9]*段起 · .+/);
  }
  expect(reviewed[4].keyPoints.join('')).toContain('辰、巳、午');
  expect(reviewed[5].keyPoints.join('')).toContain('从留连数九位回到赤口');
});

const localSourcePath = '/Users/alaric.yang/.t3/userdata/attachments/b0467b0a-3cde-4fb8-b222-5e068ce07626-38f4001d-270b-45bb-95fc-fc89bac218db-txt.txt';
it.skipIf(!existsSync(localSourcePath))('前端原文解析与全量精读段号及关键词锚点严格一致（0 偏移）', async () => {
  const raw = readFileSync(localSourcePath);
  const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const parsedChapters = await readGaimingSource(ab, dataset.meta.sourceSha256, dataset.chapterIndex.length);
  expect(parsedChapters).toHaveLength(dataset.chapterIndex.length);

  const readingsText = readFileSync(new URL('../../../scripts/gaiming_readings.txt', import.meta.url), 'utf8');
  let checkedAnchors = 0;
  for (const line of readingsText.trim().split('\n')) {
    const [header, , , , ...points] = line.split('|');
    const idx = Number(header.split(' ', 1)[0]);
    const paras = parsedChapters[idx - 1];
    for (const pt of points) {
      const firstSpace = pt.indexOf(' ');
      const secondSpace = pt.indexOf(' ', firstSpace + 1);
      const pNum = Number(pt.slice(0, firstSpace));
      const anchor = pt.slice(firstSpace + 1, secondSpace);
      expect(paras[pNum - 1], `第${idx}篇 第${pNum}段应包含「${anchor}」`).toContain(anchor);
      checkedAnchors++;
    }
  }
  expect(checkedAnchors).toBeGreaterThanOrEqual(4400);
});
