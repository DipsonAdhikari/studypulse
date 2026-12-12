import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export type LoadOptions = { silent?: boolean };

/** Quiet reloads on focus are skipped if the screen loaded this recently. */
const FRESH_MS = 30_000;

/**
 * Runs `load` whenever the screen gains focus, so data changed on another tab shows up.
 * The first run shows the loading state; later runs pass `{ silent: true }` to refresh quietly,
 * and are skipped when the data is under 30 seconds old so switching tabs stays instant.
 */
export function useFocusRefresh(load: (options?: LoadOptions) => unknown) {
  const lastRun = useRef(0);
  const lastLoad = useRef<typeof load | null>(null);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      const silent = lastRun.current > 0;
      // A new `load` (e.g. the user changed) always runs; the same one is throttled.
      if (silent && lastLoad.current === load && now - lastRun.current < FRESH_MS) return;
      lastRun.current = now;
      lastLoad.current = load;
      load({ silent });
    }, [load]),
  );
}
