import { describe, expect, it } from 'vitest';
// @ts-ignore Vitest runs in Node without @types/node in tsconfig.
import { readFileSync } from 'node:fs';
import type { GaimingDataset } from '../../types/gaiming';
import { searchTopics, topicDetails, topicHandbook, type GaimingTopic } from '../gaimingTopics';

const data = JSON.parse(readFileSync(
  new URL('../../../public/gaiming/knowledge.json', import.meta.url), 'utf8',
)) as GaimingDataset;
const topics = JSON.parse(readFileSync(
  new URL('../../../public/gaiming/topics.json', import.meta.url), 'utf8',
)) as GaimingTopic[];

describe('改命实录 · 主题问答', () => {
  it('按主题组织，出处可核对，收藏与笔记标识独立', () => {
    const allIds = [...data.entries, ...topics].map(e => e.id);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(new Set(topics.map(t => t.title)).size).toBe(topics.length);
    expect(new Set(topics.map(t => t.category))).toEqual(new Set(data.categories.map(c => c.key)));
    for (const topic of topics) {
      expect(topic.id).toMatch(/^gm-topic-[a-z-]+$/);
      expect(topic.sources.length).toBeGreaterThan(0);
      expect(new Set(topic.sources).size).toBe(topic.sources.length);
      for (const index of topic.sources) {
        expect(data.entries[index - 1]?.chapterIndex).toBe(index);
      }
    }
    const covered = new Set(topics.flatMap(t => t.sources));
    expect(covered.size).toBe(data.entries.length);
  });

  it('每题有直接答案、分项解释和例子，展示内容不混入段号和情节复述', () => {
    for (const topic of topics) {
      expect(topic.title).toMatch(/？$/);
      expect(topic.summary.trim().length).toBeGreaterThan(10);
      expect(topic.example.trim().length).toBeGreaterThan(10);
      expect(topic.points.length).toBeGreaterThanOrEqual(2);
      expect(new Set(topic.points.map(([heading]) => heading)).size).toBe(topic.points.length);
      for (const [heading, body] of topic.points) {
        expect(heading.trim()).toBeTruthy();
        expect(body.trim()).toBeTruthy();
      }
      const details = topicDetails(topic).join('\n');
      expect(details).toContain(topic.example);
      if (topic.limit) expect(details).toContain(topic.limit);
      expect([topic.title, topic.summary, details].join('\n')).not.toMatch(/第\d+[章段篇]|三合说|本章|见下图|\uFFFD/);
    }
  });

  it('能跨字段查多词、命中心得，优先匹配标题，排除章节编号和剧情', () => {
    expect(searchTopics(topics, ' 床头  漏风 ', {})[0].id).toBe('gm-topic-comfort');
    expect(searchTopics(topics, '内耗', {})[0].title).toContain('内耗');
    expect(searchTopics(topics, '手机号 1219', {})[0].id).toBe('gm-topic-numbers');
    expect(searchTopics(topics, '车牌号 八绝', {})[0].id).toBe('gm-topic-plate');
    expect(searchTopics(topics, '侧柏叶 当归', {})[0].id).toBe('gm-topic-hairwash');
    expect(searchTopics(topics, '套中套 阴阳推拉', {})[0].id).toBe('gm-topic-manipulation');
    expect(searchTopics(topics, '第33段起', {})).toEqual([]);
    expect(searchTopics(topics, '王三合', {})).toEqual([]);
    expect(searchTopics(topics, '   ', {})).toEqual(topics);
    const notes = { [topics[1].id]: '试用CHECK', [data.entries[0].id]: '只写在章节' };
    expect(searchTopics(topics, '试用check', notes)).toEqual([topics[1]]);
    expect(searchTopics(topics, '只写在章节', notes)).toEqual([]);
  });

  it('手册按八类收齐每道问答及注意事项，不输出原始定位', () => {
    const handbook = topicHandbook(topics, data.categories);
    expect(handbook.match(/^## /gm)).toHaveLength(data.categories.length);
    expect(handbook.match(/^### /gm)).toHaveLength(topics.length);
    expect(handbook).not.toMatch(/gm-topic-|第\d+[章段篇]|精读要点与出处/);
    for (const topic of topics) {
      expect(handbook).toContain(topic.title);
      expect(handbook).toContain(topic.example);
      if (topic.limit) expect(handbook).toContain(topic.limit);
    }
  });
});
