import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const STORAGE_KEY = 'nishi-wisdom-show-sources';

interface SourceVisibilityContextValue {
  showSources: boolean;
  setShowSources: (value: boolean) => void;
  toggleSources: () => void;
}

const SourceVisibilityContext = createContext<SourceVisibilityContextValue>({
  showSources: false,
  setShowSources: () => {},
  toggleSources: () => {},
});

export function SourceVisibilityProvider({ children }: { children: ReactNode }) {
  const [showSources, setShowSourcesState] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(showSources));
    } catch {
      // Ignore storage failures in restricted browsing contexts.
    }
  }, [showSources]);

  const setShowSources = useCallback((value: boolean) => {
    setShowSourcesState(value);
  }, []);

  const toggleSources = useCallback(() => {
    setShowSourcesState((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({ showSources, setShowSources, toggleSources }),
    [showSources, setShowSources, toggleSources],
  );

  return (
    <SourceVisibilityContext.Provider value={value}>
      {children}
    </SourceVisibilityContext.Provider>
  );
}

export function useSourceVisibility(): SourceVisibilityContextValue {
  return useContext(SourceVisibilityContext);
}
