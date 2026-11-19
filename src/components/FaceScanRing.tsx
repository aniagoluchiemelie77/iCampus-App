import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

interface Props {
  /** Diameter of the camera circle inside the ring. */
  size: number;
  /** 0–1 completion, drawn clockwise from 12 o'clock. */
  progress: number;
  color: string;
  trackColor: string;
  /** Shown in the pill under the circle (e.g. "45%"). Hidden when empty. */
  label?: string;
  labelColor?: string;
  labelBackground?: string;
  children?: React.ReactNode;
}

const TICKS = 60;
const GAP = 12; // space between the camera circle and the ticks
const TICK_LENGTH = 14;

/**
 * Circular camera frame with a ring of tick marks that fill clockwise from
 * the top (start and end at 12 o'clock) as the check progresses.
 */
export const FaceScanRing = ({
  size,
  progress,
  color,
  trackColor,
  label,
  labelColor = '#fff',
  labelBackground,
  children,
}: Props) => {
  const outer = size + (GAP + TICK_LENGTH) * 2;
  const center = outer / 2;
  const innerRadius = size / 2 + GAP;
  const outerRadius = innerRadius + TICK_LENGTH;
  const filled = Math.round(Math.max(0, Math.min(1, progress)) * TICKS);

  return (
    <View
      style={{ width: outer, height: outer }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
    >
      <Svg width={outer} height={outer} style={StyleSheet.absoluteFill}>
        {Array.from({ length: TICKS }, (_, i) => {
          // i = 0 sits at 12 o'clock, then clockwise.
          const angle = (i / TICKS) * 2 * Math.PI - Math.PI / 2;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const isFilled = i < filled;
          return (
            <Line
              key={i}
              x1={center + innerRadius * cos}
              y1={center + innerRadius * sin}
              x2={center + (isFilled ? outerRadius : outerRadius - 4) * cos}
              y2={center + (isFilled ? outerRadius : outerRadius - 4) * sin}
              stroke={isFilled ? color : trackColor}
              strokeWidth={isFilled ? 4 : 3}
              strokeLinecap="round"
            />
          );
        })}
        {/* Start / end marker at the top. */}
        <Circle cx={center} cy={center - outerRadius - 5} r={3.5} fill={color} />
      </Svg>
      <View
        style={[
          styles.window,
          { width: size, height: size, borderRadius: size / 2, top: center - size / 2, left: center - size / 2 },
        ]}
      >
        {children}
      </View>
      {!!label && (
        <View style={[styles.pill, { backgroundColor: labelBackground ?? color }]}>
          <Text style={[styles.pillText, { color: labelColor }]}>{label}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  window: { position: 'absolute', overflow: 'hidden', backgroundColor: '#000' },
  pill: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pillText: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
