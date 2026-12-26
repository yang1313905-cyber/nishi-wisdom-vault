import { describe, expect, it } from 'vitest';
// @ts-ignore Vitest runs in Node without @types/node in tsconfig.
import { readFileSync } from 'node:fs';
import { searchVault, type Books } from '../vaultSearch';

function read(name: string) {
  return JSON.parse(readFileSync(new URL('../../../public/data/' + name + '.json', import.meta.url), 'utf8'));
}
const bagua = read('bagua');
const hexagrams = read('hexagrams64');
const tianji = read('tianji');
const books: Books = [read('shanghanlun'), read('jingui'), read('shennong'), read('neijing'), read('clinical')];
const find = (q: string, data?: Books) => searchVault(q, bagua, hexagrams, tianji, data);

describe('全局检索与原典定位', () => {
  it('主库不依赖医典加载，可按序号、卦名与符号查全部 64 卦', () => {
    for (const { number, name, unicode } of hexagrams) {
      for (const q of [String(number), '第' + number + '卦', name, unicode]) {
        expect(find(q)[0].destination).toEqual({tab: 'liuyao', number});
      }
    }
  });
  it('单卦与紫微星曜命中精准目标', () => {
    for (const b of bagua) expect(find(b.name + '卦')[0].destination).toEqual({tab: 'bagua', key: b.key});
    for (const s of tianji.ziweiNotes.stars) expect(find(s.name)[0].destination).toEqual({tab: 'tianji', name: s.name});
  });
  it('本草全名优先于他篇提及，部分数据缺失仍可查', () => {
    const partial: Books = [null, null, books[2], null, null];
    expect(find('人参', partial)[0].destination).toEqual({
      tab: 'shennong', id: books[2]!.herbs.find(h => h.name === '人参')!.id,
    });
    expect(find('', books)).toEqual([]);
  });
  it('伤寒条文、金匮条目、内经篇章、医案、跟诊与地纪的标识在原库可复查', () => {
    const [sh, jg, , nj, cl] = books;
    const expected = [
      ['shanghan', sh!.clauses.at(-1)!], ['jingui', jg!.chapters.at(-1)!.entries[0]],
      ['neijing', nj!.chapters.at(-1)!], ['yian', cl!.yian.cases.at(-1)!],
      ['genzhen', cl!.genzhen.sections.at(-1)!], ['diji', cl!.dijiDiary.entries.at(-1)!],
    ] as const;
    for (const [tab, item] of expected) {
      const query = 'heading' in item ? item.heading : item.title;
      expect(find(query, books).map(hit => hit.destination)).toContainEqual({tab, id: item.id});
    }
  });
  it('不混入改命手册，长篇命中词出现在预览，跨库结果键不重复', () => {
    const hits = find('阴阳', books);
    expect(hits.length).toBeGreaterThan(30);
    expect(new Set(hits.map(hit => hit.key)).size).toBe(hits.length);
    expect(hits.filter(h => h.rank === 2).every(h => h.snippet.includes('阴阳'))).toBe(true);
    expect(find('房间住着不舒服，先查哪里？', books)).toEqual([]);
  });
});
