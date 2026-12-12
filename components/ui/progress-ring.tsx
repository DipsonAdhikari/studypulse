import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

export function ProgressRing({
  children,
  color,
  gradient,
  progress,
  size,
  strokeWidth = 10,
  trackColor,
}: {
  children?: ReactNode;
  color: string;
  /** Optional two-stop gradient for the progress arc (overrides `color`). */
  gradient?: readonly [string, string];
  progress: number;
  size: number;
  strokeWidth?: number;
  trackColor: string;
}) {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const ringRadius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * ringRadius;
  const center = size / 2;

  return (
    <View style={[styles.wrap, { height: size, width: size }]}>
      <Svg height={size} style={StyleSheet.absoluteFill} width={size}>
        {gradient ? (
          <Defs>
            <LinearGradient id="ring" x1="0" x2="1" y1="0" y2="1">
              <Stop offset="0" stopColor={gradient[0]} />
              <Stop offset="1" stopColor={gradient[1]} />
            </LinearGradient>
          </Defs>
        ) : null}
        <Circle cx={center} cy={center} fill="none" r={ringRadius} stroke={trackColor} strokeWidth={strokeWidth} />
        {clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            fill="none"
            r={ringRadius}
            stroke={gradient ? 'url(#ring)' : color}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped)}
            strokeLinecap="round"
            strokeWidth={strokeWidth}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
