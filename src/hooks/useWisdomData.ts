import { useEffect, useState } from 'react';
import type {
  BaguaItem,
  ClinicalDataset,
  CorpusManifest,
  Hexagram64,
  JinguiDataset,
  NeijingDataset,
  ShanghanDataset,
  ShennongDataset,
  TianjiDataset,
  WuxingDataset,
} from '../types/wisdom';

const cache = new Map<string, Promise<unknown>>();

/**
 * Resolve public static asset paths safely under both root ('/')
 * and subpath deployments (e.g. GitHub Pages '/nishi-wisdom-vault/' or base './').
 */
export function assetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}

async function fetchJson<T>(path: string): Promise<T> {
  const url = assetUrl(path);
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((res) => {
        if (!res.ok) {
          throw new Error(`加载文献数据失败 (${res.status}): ${url}`);
        }
        return res.json();
      }).catch(error => {
        // Allow the next search or tab visit to retry a transient failed request.
        cache.delete(url);
        throw error;
      }),
    );
  }
  return cache.get(url) as Promise<T>;
}

export interface CoreWisdomData {
  manifest: CorpusManifest;
  bagua: BaguaItem[];
  hexagrams: Hexagram64[];
  wuxing: WuxingDataset;
  tianji: TianjiDataset;
}

export function useCoreWisdomData() {
  const [data, setData] = useState<CoreWisdomData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchJson<CorpusManifest>('data/manifest.json'),
      fetchJson<BaguaItem[]>('data/bagua.json'),
      fetchJson<Hexagram64[]>('data/hexagrams64.json'),
      fetchJson<WuxingDataset>('data/wuxing.json'),
      fetchJson<TianjiDataset>('data/tianji.json'),
    ])
      .then(([manifest, bagua, hexagrams, wuxing, tianji]) => {
        if (!cancelled) {
          setData({ manifest, bagua, hexagrams, wuxing, tianji });
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, error, loading };
}

export function useLazyJson<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchJson<T>(path)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return { data, error, loading };
}

export function loadShanghan() {
  return fetchJson<ShanghanDataset>('data/shanghanlun.json');
}

export function loadJingui() {
  return fetchJson<JinguiDataset>('data/jingui.json');
}

export function loadShennong() {
  return fetchJson<ShennongDataset>('data/shennong.json');
}

export function loadNeijing() {
  return fetchJson<NeijingDataset>('data/neijing.json');
}

export function loadClinical() {
  return fetchJson<ClinicalDataset>('data/clinical.json');
}
