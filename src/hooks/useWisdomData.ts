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

async function fetchJson<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((res) => {
        if (!res.ok) {
          throw new Error(`加载文献数据失败 (${res.status}): ${url}`);
        }
        return res.json();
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
      fetchJson<CorpusManifest>('/data/manifest.json'),
      fetchJson<BaguaItem[]>('/data/bagua.json'),
      fetchJson<Hexagram64[]>('/data/hexagrams64.json'),
      fetchJson<WuxingDataset>('/data/wuxing.json'),
      fetchJson<TianjiDataset>('/data/tianji.json'),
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

export function useLazyJson<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchJson<T>(url)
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
  }, [url]);

  return { data, error, loading };
}

export function loadShanghan() {
  return fetchJson<ShanghanDataset>('/data/shanghanlun.json');
}

export function loadJingui() {
  return fetchJson<JinguiDataset>('/data/jingui.json');
}

export function loadShennong() {
  return fetchJson<ShennongDataset>('/data/shennong.json');
}

export function loadNeijing() {
  return fetchJson<NeijingDataset>('/data/neijing.json');
}

export function loadClinical() {
  return fetchJson<ClinicalDataset>('/data/clinical.json');
}
