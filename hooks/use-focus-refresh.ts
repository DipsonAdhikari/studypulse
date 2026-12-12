import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export type LoadOptions = { silent?: boolean };

/**
 * Runs `load` whenever the screen gains focus, so data changed on another tab shows up.
 * The first run shows the loading state; later runs pass `{ silent: true }` to refresh quietly.
 */
export function useFocusRefresh(load: (options?: LoadOptions) => unknown) {
  const hasLoaded = useRef(false);

  useFocusEffect(
    useCallback(() => {
      load({ silent: hasLoaded.current });
      hasLoaded.current = true;
    }, [load]),
  );
}
