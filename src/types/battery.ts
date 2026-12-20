/**
 * Customizable Emoji Battery Indicator & Telemetry types.
 */

export type ChargingState =
  | 'UNPLUGGED'
  | 'CHARGING_AC'
  | 'CHARGING_USB'
  | 'WIRELESS'
  | 'FULL'
  | 'UNKNOWN';

export type BatteryExpressionTier =
  | 'ENERGETIC' // 81% - 100%
  | 'HAPPY'     // 51% - 80%
  | 'TIRED'     // 21% - 50%
  | 'CRITICAL'  // 1% - 20%
  | 'EMPTY'     // 0%
  | 'CHARGING'; // Overrides visual mood with power-up aura

export type EmojiBatteryStyle =
  | 'CLASSIC_EMOJI'
  | 'HERO_MASK'
  | 'CHIBI_PET'
  | 'NEON_CYBER'
  | 'MINIMAL';

export type PercentagePosition = 'INSIDE' | 'LEFT' | 'RIGHT' | 'HIDDEN';

export interface BatteryTelemetry {
  level: number; // 0 - 100 integer
  chargingState: ChargingState;
  isCharging: boolean;
  temperatureCelsius: number;
  isLowPowerMode: boolean;
  voltageMv?: number;
  timestamp: number;
}

export interface BatteryGradientMap {
  energetic: [string, string];
  happy: [string, string];
  tired: [string, string];
  critical: [string, string];
  charging: [string, string];
}

export interface EmojiBatteryConfig {
  enabled: boolean;
  style: EmojiBatteryStyle;
  percentagePosition: PercentagePosition;
  fontSize: number; // 10 - 24
  fontWeight: '400' | '600' | '700' | '800';
  iconSize: number; // 18 - 48
  showChargingAura: boolean;
  showTemperatureWarning: boolean;
  enableStatusBarOverlay: boolean; // Android native pill overlay
  enableLiveActivity: boolean;     // iOS Dynamic Island / ActivityKit
  overlayOffsetX: number; // dp relative to safe center/cutout
  overlayOffsetY: number; // dp from top
  overlayOpacity: number; // 0.3 - 1.0
  companionCharacterId: string; // Mini avatar shown on Live Activity / pill
  gradients: BatteryGradientMap;
}

export interface MappedBatteryExpression {
  tier: BatteryExpressionTier;
  moodLabel: string;
  glyph: string;
  secondaryGlyph: string;
  gradient: [string, string];
  glowColor: string;
  pulseSpeedMs: number;
  shouldShake: boolean;
  statusMessage: string;
}
