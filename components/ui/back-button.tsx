import { Href, router } from 'expo-router';

import { IconButton } from '@/components/ui/primitives';

/** Back arrow for stack screens; falls back to a tab when the screen was opened directly. */
export function BackButton({ fallback = '/' }: { fallback?: Href }) {
  return (
    <IconButton
      accessibilityLabel="Go back"
      icon="arrow-back"
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
    />
  );
}
