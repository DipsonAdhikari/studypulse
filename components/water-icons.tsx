import { memo } from 'react';
import Svg, { ClipPath, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { WaterContainer } from '@/contexts/preferences-context';

/** Glass: slightly tapered tumbler. Bottle: neck, shoulders and cap. Both on a 24×32 grid. */
const shapes: Record<WaterContainer, { body: string; cap?: string }> = {
  glass: { body: 'M4 4 H20 L18.2 28.2 Q18 30 16.2 30 H7.8 Q6 30 5.8 28.2 Z' },
  bottle: {
    body: 'M9 7 H15 V9.5 Q15 11 16.5 12.2 Q19 14.2 19 17.5 V27.5 Q19 30 16.5 30 H7.5 Q5 30 5 27.5 V17.5 Q5 14.2 7.5 12.2 Q9 11 9 9.5 Z',
    cap: 'M8.5 2.5 Q8.5 2 9 2 H15 Q15.5 2 15.5 2.5 V6 H8.5 Z',
  },
};

/**
 * A glass or bottle that is either empty (soft outline) or full of water (blue gradient with a
 * highlight). Memoised so a row of them doesn't redraw on every tap.
 */
export const WaterVessel = memo(function WaterVessel({
  emptyColor,
  filled,
  kind,
  size = 30,
}: {
  emptyColor: string;
  filled: boolean;
  kind: WaterContainer;
  size?: number;
}) {
  const shape = shapes[kind];
  const id = `${kind}-${filled ? 'f' : 'e'}`;
  const waterTop = kind === 'bottle' ? 13 : 8;

  return (
    <Svg height={size} viewBox="0 0 24 32" width={(size * 24) / 32}>
      <Defs>
        <LinearGradient id={`water-${id}`} x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#38BDF8" />
          <Stop offset="1" stopColor="#2563EB" />
        </LinearGradient>
        <ClipPath id={`clip-${id}`}>
          <Path d={shape.body} />
        </ClipPath>
      </Defs>
      {shape.cap ? <Path d={shape.cap} fill={filled ? '#1D4ED8' : emptyColor} opacity={filled ? 1 : 0.7} /> : null}
      <Path d={shape.body} fill={filled ? '#E0F2FE' : 'transparent'} opacity={filled ? 0.35 : 1} />
      {filled ? (
        <>
          <Rect clipPath={`url(#clip-${id})`} fill={`url(#water-${id})`} height={32} width={24} x={0} y={waterTop} />
          {/* Highlight on the left wall */}
          <Rect clipPath={`url(#clip-${id})`} fill="#FFFFFF" height={14} opacity={0.35} rx={1} width={2} x={7.5} y={waterTop + 3} />
        </>
      ) : null}
      <Path d={shape.body} fill="none" stroke={filled ? '#2563EB' : emptyColor} strokeLinejoin="round" strokeWidth={1.6} />
    </Svg>
  );
});
