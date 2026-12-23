export const LEGACY_STORAGE_BOOKMARKS = 'gaiming-vault:bookmarks:v1';
export const LEGACY_STORAGE_MASTERED = 'gaiming-vault:mastered:v1';
export const LEGACY_STORAGE_NOTES = 'gaiming-vault:notes:v1';

export const ITEM_PREFIX_BOOKMARK = 'gaiming-vault:bookmark:v2:';
export const ITEM_PREFIX_MASTERED = 'gaiming-vault:mastered:v2:';
export const ITEM_PREFIX_NOTE = 'gaiming-vault:note:v2:';

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof localStorage === 'undefined') return null;
  return localStorage;
}

function readLegacySet(store: StorageLike, key: string): Set<string> {
  try {
    const raw = store.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function readLegacyNotes(store: StorageLike): Record<string, string> {
  try {
    const raw = store.getItem(LEGACY_STORAGE_NOTES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...(parsed as Record<string, string>) } : {};
  } catch {
    return {};
  }
}

export function readAllBookmarks(storage?: StorageLike | null): Set<string> {
  const store = getStorage(storage);
  if (!store) return new Set();
  const result = readLegacySet(store, LEGACY_STORAGE_BOOKMARKS);
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !k.startsWith(ITEM_PREFIX_BOOKMARK)) continue;
    const id = k.slice(ITEM_PREFIX_BOOKMARK.length);
    const val = store.getItem(k);
    if (val === '1') result.add(id);
    else if (val === '0') result.delete(id);
  }
  return result;
}

export function readAllMastered(storage?: StorageLike | null): Set<string> {
  const store = getStorage(storage);
  if (!store) return new Set();
  const result = readLegacySet(store, LEGACY_STORAGE_MASTERED);
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !k.startsWith(ITEM_PREFIX_MASTERED)) continue;
    const id = k.slice(ITEM_PREFIX_MASTERED.length);
    const val = store.getItem(k);
    if (val === '1') result.add(id);
    else if (val === '0') result.delete(id);
  }
  return result;
}

export function readAllNotes(storage?: StorageLike | null): Record<string, string> {
  const store = getStorage(storage);
  if (!store) return {};
  const result = readLegacyNotes(store);
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !k.startsWith(ITEM_PREFIX_NOTE)) continue;
    const id = k.slice(ITEM_PREFIX_NOTE.length);
    const val = store.getItem(k);
    if (val) result[id] = val;
    else delete result[id];
  }
  return result;
}

export function writeBookmarkItem(
  entryId: string,
  enabled: boolean,
  storage?: StorageLike | null,
): boolean {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    // 使用 '1' / '0' 显式标记，确保可覆盖旧版 v1 整包中的状态，且与其他条目物理隔离
    store.setItem(`${ITEM_PREFIX_BOOKMARK}${entryId}`, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

export function writeMasteredItem(
  entryId: string,
  enabled: boolean,
  storage?: StorageLike | null,
): boolean {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    store.setItem(`${ITEM_PREFIX_MASTERED}${entryId}`, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

export function writeNoteItem(
  entryId: string,
  value: string,
  storage?: StorageLike | null,
): boolean {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    // 置空时写空串而非直接 removeItem，防止旧版 v1 中的同名笔记复活
    store.setItem(`${ITEM_PREFIX_NOTE}${entryId}`, value);
    return true;
  } catch {
    return false;
  }
}

export function isGaimingStorageKey(key: string | null): boolean {
  if (key === null) return true;
  return (
    key === LEGACY_STORAGE_BOOKMARKS ||
    key === LEGACY_STORAGE_MASTERED ||
    key === LEGACY_STORAGE_NOTES ||
    key.startsWith(ITEM_PREFIX_BOOKMARK) ||
    key.startsWith(ITEM_PREFIX_MASTERED) ||
    key.startsWith(ITEM_PREFIX_NOTE)
  );
}
