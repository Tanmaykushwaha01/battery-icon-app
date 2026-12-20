import type {
  BatteryExpressionTier,
  BatteryTelemetry,
  EmojiBatteryConfig,
  MappedBatteryExpression,
} from '../../types/battery';
import { EMOJI_STYLE_SETS } from './emojiSets';

export function resolveBatteryTier(level: number, isCharging: boolean): BatteryExpressionTier {
  if (isCharging) return 'CHARGING';
  const clamped = Math.max(0, Math.min(100, Math.round(level)));
  if (clamped >= 81) return 'ENERGETIC';
  if (clamped >= 51) return 'HAPPY';
  if (clamped >= 21) return 'TIRED';
  if (clamped >= 1) return 'CRITICAL';
  return 'EMPTY';
}

export function mapBatteryExpression(
  telemetry: Pick<BatteryTelemetry, 'level' | 'isCharging' | 'chargingState' | 'temperatureCelsius' | 'isLowPowerMode'>,
  config: Pick<EmojiBatteryConfig, 'style' | 'gradients' | 'showTemperatureWarning'>,
): MappedBatteryExpression {
  const tier = resolveBatteryTier(telemetry.level, telemetry.isCharging);
  const styleSet = EMOJI_STYLE_SETS[config.style];
  const overheat = config.showTemperatureWarning && telemetry.temperatureCelsius >= 43;

  switch (tier) {
    case 'CHARGING':
      return {
        tier,
        moodLabel: telemetry.chargingState === 'WIRELESS' ? 'Wireless Surge' : 'Powering Up',
        glyph: styleSet.glyphs.CHARGING,
        secondaryGlyph: overheat ? '🌡️' : styleSet.secondary.CHARGING,
        gradient: config.gradients.charging,
        glowColor: config.gradients.charging[1],
        pulseSpeedMs: 900,
        shouldShake: false,
        statusMessage: overheat
          ? 'Charging warm — cooling recommended'
          : 'Hero core absorbing charge energy',
      };
    case 'ENERGETIC':
      return {
        tier,
        moodLabel: 'Fully Charged',
        glyph: styleSet.glyphs.ENERGETIC,
        secondaryGlyph: overheat ? '🌡️' : styleSet.secondary.ENERGETIC,
        gradient: config.gradients.energetic,
        glowColor: config.gradients.energetic[0],
        pulseSpeedMs: 2600,
        shouldShake: false,
        statusMessage: 'Peak power ready for action',
      };
    case 'HAPPY':
      return {
        tier,
        moodLabel: 'Steady',
        glyph: styleSet.glyphs.HAPPY,
        secondaryGlyph: overheat ? '🌡️' : styleSet.secondary.HAPPY,
        gradient: config.gradients.happy,
        glowColor: config.gradients.happy[0],
        pulseSpeedMs: 3200,
        shouldShake: false,
        statusMessage: telemetry.isLowPowerMode ? 'Eco shield active' : 'Cruising at nominal power',
      };
    case 'TIRED':
      return {
        tier,
        moodLabel: 'Low Shield',
        glyph: styleSet.glyphs.TIRED,
        secondaryGlyph: overheat ? '🌡️' : styleSet.secondary.TIRED,
        gradient: config.gradients.tired,
        glowColor: config.gradients.tired[0],
        pulseSpeedMs: 1800,
        shouldShake: false,
        statusMessage: 'Power dipping — consider a recharge soon',
      };
    case 'CRITICAL':
      return {
        tier,
        moodLabel: 'Critical Alert',
        glyph: styleSet.glyphs.CRITICAL,
        secondaryGlyph: styleSet.secondary.CRITICAL,
        gradient: config.gradients.critical,
        glowColor: config.gradients.critical[0],
        pulseSpeedMs: 550,
        shouldShake: true,
        statusMessage: 'Emergency reserve! Connect charger now',
      };
    case 'EMPTY':
      return {
        tier,
        moodLabel: 'Depleted',
        glyph: styleSet.glyphs.EMPTY,
        secondaryGlyph: styleSet.secondary.EMPTY,
        gradient: ['#475569', '#1E293B'],
        glowColor: '#64748B',
        pulseSpeedMs: 0,
        shouldShake: false,
        statusMessage: 'System power exhausted',
      };
  }
}

export const DEFAULT_BATTERY_CONFIG: EmojiBatteryConfig = {
  enabled: true,
  style: 'HERO_MASK',
  percentagePosition: 'RIGHT',
  fontSize: 13,
  fontWeight: '700',
  iconSize: 22,
  showChargingAura: true,
  showTemperatureWarning: true,
  enableStatusBarOverlay: true,
  enableLiveActivity: true,
  overlayOffsetX: 0,
  overlayOffsetY: 6,
  overlayOpacity: 0.94,
  companionCharacterId: 'armored-tech-hero',
  gradients: {
    energetic: ['#22C55E', '#10B981'],
    happy: ['#38BDF8', '#6366F1'],
    tired: ['#F59E0B', '#F97316'],
    critical: ['#EF4444', '#EC4899'],
    charging: ['#06B6D4', '#A855F7'],
  },
};
