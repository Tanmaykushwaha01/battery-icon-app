import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BatteryTelemetry, EmojiBatteryConfig } from '../types/battery';
import { mapBatteryExpression } from '../features/battery/expressionMapper';

interface EmojiBatteryBadgeProps {
  telemetry: BatteryTelemetry;
  config: EmojiBatteryConfig;
  compact?: boolean;
}

export const EmojiBatteryBadge: React.FC<EmojiBatteryBadgeProps> = ({
  telemetry,
  config,
  compact = false,
}) => {
  const expr = mapBatteryExpression(telemetry, config);
  const clampedLevel = Math.max(0, Math.min(100, Math.round(telemetry.level)));
  const iconSize = compact ? Math.min(20, config.iconSize) : config.iconSize;
  const fontSize = compact ? Math.min(12, config.fontSize) : config.fontSize;

  const percentNode =
    config.percentagePosition === 'HIDDEN' ? null : (
      <Text
        style={[
          styles.percentText,
          {
            fontSize,
            fontWeight: config.fontWeight,
            color: expr.gradient[0],
          },
        ]}
      >
        {clampedLevel}%
      </Text>
    );

  return (
    <View
      style={[
        styles.pill,
        {
          borderColor: expr.gradient[0],
          opacity: config.overlayOpacity,
          shadowColor: expr.glowColor,
          shadowOpacity: config.showChargingAura && telemetry.isCharging ? 0.8 : 0.25,
        },
      ]}
    >
      {config.percentagePosition === 'LEFT' ? percentNode : null}

      <View style={styles.glyphWrap}>
        <Text style={{ fontSize: iconSize }}>{expr.glyph}</Text>
        {config.percentagePosition === 'INSIDE' ? (
          <View style={styles.insideOverlay}>
            <Text style={[styles.insideText, { fontSize: Math.max(8, fontSize - 4) }]}>
              {clampedLevel}
            </Text>
          </View>
        ) : null}
        {expr.secondaryGlyph ? (
          <Text style={[styles.secondaryGlyph, { fontSize: Math.max(10, iconSize * 0.45) }]}>
            {expr.secondaryGlyph}
          </Text>
        ) : null}
      </View>

      {config.percentagePosition === 'RIGHT' ? percentNode : null}

      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            {
              width: `${clampedLevel}%`,
              backgroundColor: expr.gradient[0],
            },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  glyphWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryGlyph: {
    position: 'absolute',
    right: -6,
    top: -4,
  },
  insideOverlay: {
    position: 'absolute',
    backgroundColor: 'rgba(9, 13, 22, 0.78)',
    borderRadius: 6,
    paddingHorizontal: 3,
  },
  insideText: {
    color: '#F8FAFC',
    fontWeight: '800',
  },
  percentText: {
    letterSpacing: 0.2,
  },
  barTrack: {
    width: 28,
    height: 6,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
});
