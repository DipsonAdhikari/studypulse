import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

export function ProgressRing({
  children,
  color,
  progress,
  size,
  strokeWidth = 10,
  trackColor,
}: {
  children?: ReactNode;
  color: string;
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
        <Circle cx={center} cy={center} fill="none" r={ringRadius} stroke={trackColor} strokeWidth={strokeWidth} />
        {clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            fill="none"
            r={ringRadius}
            stroke={color}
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
