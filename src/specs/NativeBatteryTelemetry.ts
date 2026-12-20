import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /**
   * Returns JSON-encoded BatteryTelemetry snapshot:
   * level, chargingState, isCharging, temperatureCelsius, isLowPowerMode, voltageMv, timestamp.
   */
  getBatteryTelemetry(): Promise<string>;

  /** Starts native BroadcastReceiver (Android) or UIDevice observers (iOS). */
  startMonitoring(): Promise<boolean>;

  /** Stops native telemetry listeners. */
  stopMonitoring(): Promise<boolean>;

  // Required for NativeEventEmitter compatibility on New Arch
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.get<Spec>('BatteryTelemetryModule');
