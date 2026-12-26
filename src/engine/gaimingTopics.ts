import type { GaimingDataset, GaimingEntry } from '../types/gaiming';

export interface GaimingTopic extends Pick<GaimingEntry, 'id' | 'category' | 'title' | 'summary' | 'tags'> {
  points: [heading: string, explanation: string][];
  example: string;
  limit?: string;
  /** 仅供核对，以全书从 1 开始的物理序号为准。 */
  sources: number[];
}

export function topicDetails(topic: GaimingTopic): string[] {
  return [
    ...topic.points.map(([heading, body]) => `${heading}　${body}`),
    `举例　${topic.example}`,
    ...(topic.limit ? [`注意　${topic.limit}`] : []),
  ];
}

/** 纯知识版不读取用户笔记，也不拼入原文和章节定位。 */
export function topicHandbook(topics: GaimingTopic[], categories: GaimingDataset['categories']) {
  const lines = [
    '# 《改命记实录》主题知识手册',
    '',
    `根据道之光《改命记实录》读书笔记整理，共 ${topics.length} 个问答。例子含为解释方法而补充的情境。`,
    '',
    '> 术数与相学为传统说法。健康内容仅供阅读，不作为诊疗依据。',
    '',
  ];
  for (const category of categories) {
    const group = topics.filter(t => t.category === category.key);
    if (!group.length) continue;
    lines.push(`## ${category.label}`, '');
    for (const t of group) {
      lines.push(`### ${t.title}`, '', t.summary, '');
      for (const [heading, body] of t.points) lines.push(`- **${heading}**　${body}`);
      lines.push('', `**举例**　${t.example}`, '');
      if (t.limit) lines.push(`> **注意**　${t.limit}`, '');
    }
  }
  return lines.join('\n');
}

/** 多个关键词可分散在标题、解释、例子和笔记中。优先显示直接回答该问题的条目。 */
export function searchTopics(topics: GaimingTopic[], query: string, notes: Record<string, string>) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return topics;
  return topics.flatMap(topic => {
    const title = topic.title.toLowerCase();
    const tags = topic.tags.join('\n').toLowerCase();
    const body = [topic.summary, ...topicDetails(topic), notes[topic.id]].join('\n').toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (title.includes(token)) score += 2;
      else if (tags.includes(token)) score += 1;
      else if (!body.includes(token)) return [];
    }
    return [{ topic, score }];
  }).sort((a, b) => b.score - a.score).map(item => item.topic);
}
