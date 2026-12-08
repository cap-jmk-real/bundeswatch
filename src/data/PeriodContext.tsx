import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { DataCatalog, SiteData } from '../types';

type PeriodContextValue = {
  catalog: DataCatalog | null;
  periodId: number;
  setPeriodId: (id: number) => void;
  siteData: SiteData | null;
  loading: boolean;
  activePeriodLabel: string;
};

const PeriodContext = createContext<PeriodContextValue | null>(null);

const STORAGE_KEY = 'bundeswatch-period-id';

async function loadCatalog(): Promise<DataCatalog> {
  const res = await fetch('/data/catalog.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('catalog.json missing');
  return res.json() as Promise<DataCatalog>;
}

async function loadPeriodData(periodId: number): Promise<SiteData> {
  const res = await fetch(`/data/period-${periodId}/site-data.json`, {
    cache: 'no-cache',
  });
  if (!res.ok) throw new Error(`period-${periodId} data missing`);
  return res.json() as Promise<SiteData>;
}

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<DataCatalog | null>(null);
  const [periodId, setPeriodIdState] = useState<number>(161);
  const [siteData, setSiteData] = useState<SiteData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCatalog()
      .then((c) => {
        setCatalog(c);
        const stored = Number(localStorage.getItem(STORAGE_KEY));
        const initial =
          c.periods.find((p) => p.id === stored)?.id ?? c.defaultPeriodId;
        setPeriodIdState(initial);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!periodId) return;
    setLoading(true);
    loadPeriodData(periodId)
      .then((d) => {
        setSiteData(d);
        setLoading(false);
      })
      .catch(() => {
        setSiteData(null);
        setLoading(false);
      });
  }, [periodId]);

  const setPeriodId = useCallback((id: number) => {
    setPeriodIdState(id);
    localStorage.setItem(STORAGE_KEY, String(id));
  }, []);

  const activePeriodLabel = useMemo(() => {
    const p = catalog?.periods.find((x) => x.id === periodId);
    return p?.label ?? `${periodId}`;
  }, [catalog, periodId]);

  const value = useMemo(
    () => ({
      catalog,
      periodId,
      setPeriodId,
      siteData,
      loading,
      activePeriodLabel,
    }),
    [catalog, periodId, setPeriodId, siteData, loading, activePeriodLabel],
  );

  return (
    <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>
  );
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error('usePeriod outside PeriodProvider');
  return ctx;
}