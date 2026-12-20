import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  // Permission checks & prompts
  checkPermissions(): Promise<string>; // JSON PermissionStatusMap
  requestOverlayPermission(): Promise<boolean>;
  requestNotificationPermission(): Promise<boolean>;
  requestBatteryOptimizationExemption(): Promise<boolean>;
  openAccessibilitySettings(): Promise<boolean>;

  // Android WindowManager floating Shimeji overlay service (no-op fallback on iOS)
  startShimejiOverlay(configJson: string): Promise<boolean>;
  updateShimejiOverlay(configJson: string): Promise<boolean>;
  stopShimejiOverlay(): Promise<boolean>;
  setOverlayPaused(paused: boolean): Promise<boolean>;

  // Android top status-bar battery pill overlay
  updateStatusBarBatteryOverlay(configJson: string): Promise<boolean>;
  setExcludedPackages(packagesJson: string): Promise<boolean>;
  getInstalledAppPackages(): Promise<string>; // JSON array of { packageName, label }

  // iOS ActivityKit Live Activity / Dynamic Island + WidgetKit + PiP equivalent
  startOrUpdateLiveActivity(stateJson: string): Promise<boolean>;
  endLiveActivity(): Promise<boolean>;
  reloadBatteryWidgets(): Promise<boolean>;
  startPiPFloatingPet(configJson: string): Promise<boolean>;
  stopPiPFloatingPet(): Promise<boolean>;
}

export default TurboModuleRegistry.get<Spec>('OverlayBridgeModule');
