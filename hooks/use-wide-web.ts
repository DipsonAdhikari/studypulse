import { Platform, useWindowDimensions } from 'react-native';

/** Width from which the website switches to its desktop layout (sidebar, grids). */
export const WIDE_WEB_MIN_WIDTH = 900;

/**
 * True only for the website on a laptop or desktop-sized window.
 * Always false in the Android app, so phone layouts never change.
 */
export function useWideWeb() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_WEB_MIN_WIDTH;
}
