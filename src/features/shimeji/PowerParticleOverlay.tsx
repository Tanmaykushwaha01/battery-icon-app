import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Circle, Group, Line, vec } from '@shopify/react-native-skia';
import type { PowerEffectType } from '../../types/shimeji';

interface PowerParticleOverlayProps {
  effect: PowerEffectType | null;
  color: string;
  size: number;
  progress: number; // 0.0 -> 1.0
}

/**
 * GPU-accelerated Skia particle burst renderer for hero signature powers
 * (repulsor blasts, lightning arcs, webs, solar beams, claws, magnetic rings).
 */
export const PowerParticleOverlay: React.FC<PowerParticleOverlayProps> = ({
  effect,
  color,
  size,
  progress,
}) => {
  if (!effect) return null;
  const cx = size * 0.75;
  const cy = size * 0.75;
  const canvasSize = size * 1.5;
  const radius = Math.max(4, size * 0.55 * progress);
  const alpha = Math.max(0.1, 1 - progress * 0.75);

  return (
    <View pointerEvents="none" style={[styles.wrap, { width: canvasSize, height: canvasSize }]}>
      <Canvas style={{ width: canvasSize, height: canvasSize }}>
        <Group opacity={alpha}>
          {effect === 'REPULSOR_BLAST' || effect === 'MAGNETIC_RING' || effect === 'TELEKINETIC_PULSE' ? (
            <>
              <Circle cx={cx} cy={cy} r={radius} color={color} style="stroke" strokeWidth={4} />
              <Circle cx={cx} cy={cy} r={radius * 0.55} color="#FFFFFF" opacity={0.65} />
            </>
          ) : null}

          {effect === 'LIGHTNING_ARC' || effect === 'SPEED_TRAIL' ? (
            <>
              <Line p1={vec(cx - radius, cy - radius * 0.6)} p2={vec(cx, cy)} color={color} strokeWidth={3} />
              <Line p1={vec(cx, cy)} p2={vec(cx + radius * 0.4, cy - radius * 0.3)} color="#FFFFFF" strokeWidth={2.5} />
              <Line p1={vec(cx + radius * 0.4, cy - radius * 0.3)} p2={vec(cx + radius, cy + radius * 0.6)} color={color} strokeWidth={3} />
            </>
          ) : null}

          {effect === 'CLAW_SLASH' ? (
            <>
              <Line p1={vec(cx - radius * 0.7, cy - radius * 0.6)} p2={vec(cx + radius * 0.7, cy + radius * 0.4)} color={color} strokeWidth={3.5} />
              <Line p1={vec(cx - radius * 0.7, cy - radius * 0.25)} p2={vec(cx + radius * 0.7, cy + radius * 0.75)} color="#FFFFFF" strokeWidth={3} />
              <Line p1={vec(cx - radius * 0.55, cy - radius * 0.85)} p2={vec(cx + radius * 0.85, cy + radius * 0.15)} color={color} strokeWidth={3} />
            </>
          ) : null}

          {effect === 'WEB_SHOT' || effect === 'SOLAR_BEAM' || effect === 'BAT_SWARM' || effect === 'HEART_SPARKLE' ? (
            <>
              <Circle cx={cx - radius * 0.6} cy={cy - radius * 0.4} r={6} color={color} />
              <Circle cx={cx + radius * 0.65} cy={cy - radius * 0.35} r={5} color="#FFFFFF" />
              <Circle cx={cx} cy={cy - radius * 0.8} r={4.5} color={color} />
              <Circle cx={cx + radius * 0.4} cy={cy + radius * 0.5} r={5.5} color={color} />
            </>
          ) : null}
        </Group>
      </Canvas>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: '-25%',
    top: '-25%',
  },
});
