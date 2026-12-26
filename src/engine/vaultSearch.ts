import type {
  BaguaItem, ClinicalDataset, Hexagram64, JinguiDataset, NeijingDataset, ShanghanDataset,
  ShennongDataset, TianjiDataset, TrigramKey,
} from '../types/wisdom';

export type BookTab = 'shanghan' | 'jingui' | 'shennong' | 'neijing' | 'yian' | 'genzhen' | 'diji';
type Destination =
  | { tab: 'bagua'; key: TrigramKey }
  | { tab: 'liuyao'; number: number }
  | { tab: 'tianji'; name: string }
  | { tab: BookTab; id: string };

export interface SearchHit {
  key: string;
  category: string;
  title: string;
  snippet: string;
  destination: Destination;
  rank: number;
}

export type Books = [
  ShanghanDataset | null, JinguiDataset | null, ShennongDataset | null,
  NeijingDataset | null, ClinicalDataset | null,
];

function preview(text: string, q: string) {
  const start = Math.max(0, text.indexOf(q) - 22);
  return (start ? '…' : '') + text.slice(start, start + 106) + (text.length > start + 106 ? '…' : '');
}

// Scan every candidate before applying display limits, so a late exact name
// (for example a herb mentioned by earlier entries) still outranks commentary.
export function searchVault(q: string, bagua: BaguaItem[], hexagrams: Hexagram64[],
  tianji: TianjiDataset, books?: Books): SearchHit[] {
  if (!q) return [];
  const matches: SearchHit[] = [];
  function add(destination: Destination, category: string, title: string, names: string[], bodies: string[]) {
    const exact = names.includes(q);
    const byName = exact || names.some(name => name.includes(q));
    const body = bodies.find(text => text.includes(q));
    if (!byName && !body) return;
    const id = destination.tab === 'bagua' ? destination.key
      : destination.tab === 'liuyao' ? destination.number
      : destination.tab === 'tianji' ? destination.name : destination.id;
    matches.push({
      key: destination.tab + '-' + id, category, title,
      snippet: preview(body || bodies.find(Boolean) || '', q),
      destination, rank: exact ? 0 : byName ? 1 : 2,
    });
  }

  for (const b of bagua) {
    add({ tab: 'bagua', key: b.key }, '后天八卦', b.name + '卦 · ' + b.nature,
      [b.name, b.name + '卦', b.symbol, b.nature, b.mnemonic, b.houtian.familyRole], [b.xingwuText]);
  }
  for (const h of hexagrams) {
    add({ tab: 'liuyao', number: h.number }, '六十四卦', h.name + ' · 第 ' + h.number + ' 卦',
      [h.name, h.shortName, h.traditionalName, h.unicode, String(h.number), '第' + h.number + '卦'],
      [h.renjiandao.fullText, h.dimaidao.fullText]);
  }
  for (const star of tianji.ziweiNotes.stars) {
    add({ tab: 'tianji', name: star.name }, '紫微星曜', star.name, [star.name], [star.traits]);
  }

  if (books) {
    const [sh, jg, sn, nj, cl] = books;
    for (const c of sh?.clauses ?? []) {
      add({ tab: 'shanghan', id: c.id }, '伤寒论', c.title || c.original.slice(0, 40),
        [c.title, ...c.formulas], [c.original, c.commentary]);
    }
    for (const chapter of jg?.chapters ?? []) {
      for (const e of chapter.entries) {
        add({ tab: 'jingui', id: e.id }, '金匮要略', e.heading || chapter.title,
          [e.heading, chapter.title], [e.content]);
      }
    }
    for (const h of sn?.herbs ?? []) {
      add({ tab: 'shennong', id: h.id }, '神农本草经', h.name, [h.name], [h.originalText, h.commentary]);
    }
    for (const c of nj?.chapters ?? []) {
      const para = c.paragraphs.find(p => p.text.includes(q));
      add({ tab: 'neijing', id: c.id }, '黄帝内经', c.title, [c.title], [para?.text ?? '']);
    }
    for (const c of cl?.yian.cases ?? []) {
      add({ tab: 'yian', id: c.id }, '倪师医案', c.title, [c.title, c.date], [c.content]);
    }
    for (const s of cl?.genzhen.sections ?? []) {
      add({ tab: 'genzhen', id: s.id }, '跟诊实录', s.title, [s.title], [s.content]);
    }
    for (const e of cl?.dijiDiary.entries ?? []) {
      add({ tab: 'diji', id: e.id }, '地纪日记', e.title, [e.title, e.location], [e.content]);
    }
  }

  return matches.sort((a, b) => a.rank - b.rank);
}
