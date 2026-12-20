import { NativeEventEmitter, NativeModules } from 'react-native';
import NativeBatteryTelemetry from '../../specs/NativeBatteryTelemetry';
import type { BatteryTelemetry } from '../../types/battery';

const FALLBACK_TELEMETRY: BatteryTelemetry = {
  level: 78,
  chargingState: 'UNPLUGGED',
  isCharging: false,
  temperatureCelsius: 31.4,
  isLowPowerMode: false,
  voltageMv: 4120,
  timestamp: Date.now(),
};

export async function fetchBatterySnapshot(): Promise<BatteryTelemetry> {
  if (!NativeBatteryTelemetry) {
    return { ...FALLBACK_TELEMETRY, timestamp: Date.now() };
  }
  try {
    const raw = await NativeBatteryTelemetry.getBatteryTelemetry();
    const parsed = JSON.parse(raw) as BatteryTelemetry;
    return {
      ...parsed,
      level: Math.max(0, Math.min(100, Math.round(parsed.level))),
    };
  } catch {
    return { ...FALLBACK_TELEMETRY, timestamp: Date.now() };
  }
}

export function subscribeBatteryTelemetry(
  onUpdate: (telemetry: BatteryTelemetry) => void,
): () => void {
  if (!NativeBatteryTelemetry || !NativeModules.BatteryTelemetryModule) {
    onUpdate({ ...FALLBACK_TELEMETRY, timestamp: Date.now() });
    return () => {};
  }

  const emitter = new NativeEventEmitter(NativeModules.BatteryTelemetryModule);
  const sub = emitter.addListener('onBatteryTelemetryChanged', (raw: string | BatteryTelemetry) => {
    try {
      const data = typeof raw === 'string' ? (JSON.parse(raw) as BatteryTelemetry) : raw;
      onUpdate({
        ...data,
        level: Math.max(0, Math.min(100, Math.round(data.level))),
      });
    } catch {
      // Ignore malformed native event payload
    }
  });

  void NativeBatteryTelemetry.startMonitoring();

  return () => {
    sub.remove();
    void NativeBatteryTelemetry.stopMonitoring();
  };
}
