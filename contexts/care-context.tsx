import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { addCare, CareInput, careStatus, CareRoutine, defaultRoutines, deleteCare, fetchCare, updateCare } from '@/lib/care';

type CareContextValue = {
  add: (inputs: CareInput[]) => Promise<void>;
  edit: (id: string, input: CareInput) => Promise<void>;
  error: string;
  isLoading: boolean;
  refresh: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  routines: CareRoutine[];
  /** Marks a routine done now, or undoes it if it was already done today. */
  toggleDone: (routine: CareRoutine) => Promise<void>;
};

const CareContext = createContext<CareContextValue | null>(null);

export function CareProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const [routines, setRoutines] = useState<CareRoutine[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const seeding = useRef(false);
  const userId = session?.user.id;

  const [loadedFor, setLoadedFor] = useState(userId);
  if (loadedFor !== userId) {
    setLoadedFor(userId);
    setRoutines([]);
  }

  const load = useCallback(async () => {
    if (!userId) return;
    let rows = await fetchCare(userId);
    // First run: start with the four everyday routines so the card isn't empty.
    const seededKey = `routinely.careSeeded.${userId}`;
    if (rows.length === 0 && !seeding.current && !(await AsyncStorage.getItem(seededKey))) {
      seeding.current = true;
      rows = await addCare(userId, defaultRoutines);
      await AsyncStorage.setItem(seededKey, '1');
    }
    setRoutines(rows);
    setError('');
  }, [userId]);

  const refresh = useCallback(async () => {
    try {
      await load();
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load routines.');
    }
  }, [load]);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    load()
      .catch((loadError) => alive && setError(loadError instanceof Error ? loadError.message : 'Could not load routines.'))
      .finally(() => alive && setIsLoading(false));
    return () => {
      alive = false;
    };
  }, [load, userId]);

  const toggleDone = useCallback(
    async (routine: CareRoutine) => {
      if (!userId) return;
      const undo = careStatus(routine).doneToday;
      const patch = undo
        ? { done_count: Math.max(0, routine.done_count - 1), last_done_at: routine.previous_done_at, previous_done_at: null }
        : { done_count: routine.done_count + 1, last_done_at: new Date().toISOString(), previous_done_at: routine.last_done_at };
      setRoutines((list) => list.map((item) => (item.id === routine.id ? { ...item, ...patch } : item)));
      try {
        await updateCare(userId, routine.id, patch);
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : 'Could not save.');
        refresh();
      }
    },
    [refresh, userId],
  );

  const add = useCallback(
    async (inputs: CareInput[]) => {
      if (!userId) return;
      const order = routines.reduce((max, item) => Math.max(max, item.sort_order + 1), 0);
      const rows = await addCare(userId, inputs, order);
      setRoutines((list) => [...list, ...rows]);
    },
    [routines, userId],
  );

  const edit = useCallback(
    async (id: string, input: CareInput) => {
      if (!userId) return;
      await updateCare(userId, id, input);
      setRoutines((list) => list.map((item) => (item.id === id ? { ...item, ...input } : item)));
    },
    [userId],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!userId) return;
      setRoutines((list) => list.filter((item) => item.id !== id));
      await deleteCare(userId, id).catch(() => refresh());
    },
    [refresh, userId],
  );

  const value = useMemo(
    () => ({ add, edit, error, isLoading, refresh, remove, routines, toggleDone }),
    [add, edit, error, isLoading, refresh, remove, routines, toggleDone],
  );

  return <CareContext.Provider value={value}>{children}</CareContext.Provider>;
}

export function useCare() {
  const value = useContext(CareContext);
  if (!value) throw new Error('useCare must be used inside CareProvider');
  return value;
}
