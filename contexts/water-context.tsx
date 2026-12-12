import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { usePreferences } from '@/contexts/preferences-context';
import { toDateKey } from '@/lib/date';
import { addWater, deleteWater, fetchWater, WaterLog } from '@/lib/water-api';

type WaterContextValue = {
  error: string;
  logs: WaterLog[];
  /** Adds or removes servings so today's count becomes `count`. */
  setServings: (count: number) => Promise<void>;
  addServing: () => Promise<void>;
  removeLast: () => Promise<void>;
  refresh: () => Promise<void>;
  totalMl: number;
};

const WaterContext = createContext<WaterContextValue | null>(null);

export function WaterProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const { waterContainer, waterServingMl } = usePreferences();
  const [logs, setLogs] = useState<WaterLog[]>([]);
  const [error, setError] = useState('');
  const userId = session?.user.id;

  const refresh = useCallback(async () => {
    if (!userId) {
      setLogs([]);
      return;
    }
    try {
      setLogs(await fetchWater(userId, 1));
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load water.');
    }
  }, [userId]);

  // Clear the old account's logs when the user changes (during render, not in an effect).
  const [loadedFor, setLoadedFor] = useState(userId);
  if (loadedFor !== userId) {
    setLoadedFor(userId);
    setLogs([]);
  }

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    fetchWater(userId, 1)
      .then((rows) => {
        if (!alive) return;
        setLogs(rows);
        setError('');
      })
      .catch((loadError) => alive && setError(loadError instanceof Error ? loadError.message : 'Could not load water.'));
    return () => {
      alive = false;
    };
  }, [userId]);

  const today = toDateKey(new Date());
  const todayLogs = useMemo(() => logs.filter((log) => log.log_date === today), [logs, today]);

  const addServing = useCallback(async () => {
    if (!userId) return;
    try {
      const log = await addWater(userId, waterServingMl, waterContainer);
      setLogs((current) => [...current, log]);
      setError('');
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'Could not save.');
    }
  }, [userId, waterContainer, waterServingMl]);

  const removeLast = useCallback(async () => {
    const last = todayLogs[todayLogs.length - 1];
    if (!userId || !last) return;
    setLogs((current) => current.filter((log) => log.id !== last.id));
    try {
      await deleteWater(userId, last.id);
    } catch {
      refresh();
    }
  }, [refresh, todayLogs, userId]);

  const setServings = useCallback(
    async (count: number) => {
      if (!userId) return;
      const diff = count - todayLogs.length;
      if (diff > 0) {
        for (let i = 0; i < diff; i += 1) await addServing();
      } else if (diff < 0) {
        const extra = todayLogs.slice(diff);
        setLogs((current) => current.filter((log) => !extra.some((item) => item.id === log.id)));
        await Promise.all(extra.map((log) => deleteWater(userId, log.id))).catch(() => refresh());
      }
    },
    [addServing, refresh, todayLogs, userId],
  );

  const value = useMemo<WaterContextValue>(
    () => ({
      addServing,
      error,
      logs: todayLogs,
      refresh,
      removeLast,
      setServings,
      totalMl: todayLogs.reduce((total, log) => total + log.ml, 0),
    }),
    [addServing, error, refresh, removeLast, setServings, todayLogs],
  );

  return <WaterContext.Provider value={value}>{children}</WaterContext.Provider>;
}

export function useWater() {
  const context = useContext(WaterContext);
  if (!context) throw new Error('useWater must be used inside WaterProvider');
  return context;
}
