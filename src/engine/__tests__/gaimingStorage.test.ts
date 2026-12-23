import { describe, expect, it } from 'vitest';
import {
  LEGACY_STORAGE_BOOKMARKS,
  LEGACY_STORAGE_NOTES,
  readAllBookmarks,
  readAllMastered,
  readAllNotes,
  writeBookmarkItem,
  writeMasteredItem,
  writeNoteItem,
  type StorageLike,
} from '../gaimingStorage';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  failPredicate: ((key: string) => boolean) | null = null;

  get length() {
    return this.map.size;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failPredicate?.(key)) {
      throw new Error('QuotaExceededError');
    }
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

describe('gaimingStorage 按条目独立持久化', () => {
  it('多标签页并发写入不同章节笔记、收藏与掌握状态互不覆盖', () => {
    const store = new MemoryStorage();
    // 模拟 A、B 两个标签页在写入前已各自读取旧快照
    expect(readAllNotes(store)).toEqual({});
    expect(readAllNotes(store)).toEqual({});

    // 标签页 B 写第 2 章，标签页 A 写第 1 章（并发无共享整包）
    expect(writeNoteItem('gm-0002', '第二章心得', store)).toBe(true);
    expect(writeNoteItem('gm-0001', '第一章心得', store)).toBe(true);
    expect(writeBookmarkItem('gm-0002', true, store)).toBe(true);
    expect(writeBookmarkItem('gm-0001', true, store)).toBe(true);
    expect(writeMasteredItem('gm-0003', true, store)).toBe(true);

    expect(readAllNotes(store)).toEqual({
      'gm-0001': '第一章心得',
      'gm-0002': '第二章心得',
    });
    expect([...readAllBookmarks(store)].sort()).toEqual(['gm-0001', 'gm-0002']);
    expect([...readAllMastered(store)]).toEqual(['gm-0003']);
  });

  it('兼容旧版 v1 整包存储并允许单条清空/取消覆盖旧值', () => {
    const store = new MemoryStorage();
    store.setItem(LEGACY_STORAGE_NOTES, JSON.stringify({ 'gm-0001': '旧笔记', 'gm-0002': '保留' }));
    store.setItem(LEGACY_STORAGE_BOOKMARKS, JSON.stringify(['gm-0001', 'gm-0002']));

    expect(writeNoteItem('gm-0001', '', store)).toBe(true);
    expect(writeBookmarkItem('gm-0001', false, store)).toBe(true);

    expect(readAllNotes(store)).toEqual({ 'gm-0002': '保留' });
    expect([...readAllBookmarks(store)]).toEqual(['gm-0002']);
  });

  it('写入失败返回 false 且不影响其他条目的独立写入', () => {
    const store = new MemoryStorage();
    store.failPredicate = (key) => key.includes('gm-0001');

    expect(writeNoteItem('gm-0001', '未落盘草稿', store)).toBe(false);
    expect(writeBookmarkItem('gm-0002', true, store)).toBe(true);
    expect(writeNoteItem('gm-0002', '已落盘', store)).toBe(true);

    expect(readAllNotes(store)).toEqual({ 'gm-0002': '已落盘' });
    expect([...readAllBookmarks(store)]).toEqual(['gm-0002']);
  });
});
