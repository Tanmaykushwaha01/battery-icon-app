export type AppScreenRoute =
  | 'ONBOARDING'
  | 'HOME'
  | 'GALLERY'
  | 'BATTERY_DESIGNER'
  | 'SETTINGS_SECURITY';

export interface PermissionStatusMap {
  overlay: boolean;       // Android SYSTEM_ALERT_WINDOW / iOS PiP available
  notifications: boolean; // POST_NOTIFICATIONS / UNUserNotificationCenter
  batteryOptimizationExempt: boolean; // Android REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
  accessibility: boolean; // Android optional exclusion & status-bar pill helper
  liveActivities: boolean; // iOS ActivityKit enabled
}
