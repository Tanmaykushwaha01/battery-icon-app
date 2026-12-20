import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import NativeOverlayBridge from '../specs/NativeOverlayBridge';
import type { PermissionStatusMap } from '../types/navigation';
import { PermissionCard } from '../components/PermissionCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { Theme } from '../components/Theme';

interface OnboardingScreenProps {
  onComplete: () => void;
}

const DEFAULT_PERMS: PermissionStatusMap = {
  overlay: false,
  notifications: false,
  batteryOptimizationExempt: false,
  accessibility: false,
  liveActivities: Platform.OS === 'ios',
};

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [perms, setPerms] = React.useState<PermissionStatusMap>(DEFAULT_PERMS);

  const refresh = React.useCallback(async () => {
    if (!NativeOverlayBridge) return;
    try {
      const raw = await NativeOverlayBridge.checkPermissions();
      setPerms(JSON.parse(raw) as PermissionStatusMap);
    } catch {
      // Keep graceful defaults
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Welcome to HeroPals"
        subtitle={
          Platform.OS === 'android'
            ? 'Configure system overlay & battery telemetry permissions'
            : 'Enable Live Activities, Widgets & Picture-in-Picture pets'
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.realityBanner}>
          <Text style={styles.bannerTitle}>Platform Reality Notice</Text>
          <Text style={styles.bannerBody}>
            {Platform.OS === 'android'
              ? 'Android grants true system-wide floating Shimeji pets & status-bar battery pills via Overlay + Foreground Service.'
              : 'iOS sandboxing prevents drawing over other apps. HeroPals uses Live Activities / Dynamic Island, WidgetKit, and Picture-in-Picture (PiP) as native equivalents.'}
          </Text>
        </View>

        <PermissionCard
          title={Platform.OS === 'android' ? 'Display Over Other Apps' : 'Picture-in-Picture Floating Pet'}
          description={
            Platform.OS === 'android'
              ? 'Allows superhero pets to walk, climb, and react across apps while touches pass through empty space.'
              : 'Enables a floating pet window when leaving HeroPals using iOS AVPictureInPictureController.'
          }
          badgeText="REQUIRED"
          granted={perms.overlay}
          onAction={async () => {
            if (NativeOverlayBridge) await NativeOverlayBridge.requestOverlayPermission();
            setPerms((p) => ({ ...p, overlay: true }));
          }}
        />

        <PermissionCard
          title="Persistent Notifications & Quick Controls"
          description="Shows Pause, Hide, and Settings quick-actions so you can always control active screen pets."
          badgeText="REQUIRED"
          granted={perms.notifications}
          onAction={async () => {
            if (NativeOverlayBridge) await NativeOverlayBridge.requestNotificationPermission();
            setPerms((p) => ({ ...p, notifications: true }));
          }}
        />

        {Platform.OS === 'android' ? (
          <>
            <PermissionCard
              title="Battery Optimization Exemption"
              description="Prevents aggressive OEM background killers from stopping your pets or battery pill."
              badgeText="RECOMMENDED"
              granted={perms.batteryOptimizationExempt}
              optional
              onAction={async () => {
                if (NativeOverlayBridge) await NativeOverlayBridge.requestBatteryOptimizationExemption();
                setPerms((p) => ({ ...p, batteryOptimizationExempt: true }));
              }}
            />

            <PermissionCard
              title="App Exclusion & Status-Bar Alignment"
              description="Optional Accessibility helper that auto-hides pets over banking or sensitive apps."
              badgeText="OPTIONAL"
              granted={perms.accessibility}
              optional
              onAction={async () => {
                if (NativeOverlayBridge) await NativeOverlayBridge.openAccessibilitySettings();
              }}
            />
          </>
        ) : (
          <PermissionCard
            title="Live Activities & Dynamic Island"
            description="Displays your live Emoji Battery, charging pulse, and mini hero avatar on the Lock Screen and Dynamic Island."
            badgeText="RECOMMENDED"
            granted={perms.liveActivities}
            optional
            onAction={() => setPerms((p) => ({ ...p, liveActivities: true }))}
          />
        )}

        <TouchableOpacity style={styles.cta} onPress={onComplete}>
          <Text style={styles.ctaText}>Enter HeroPals Control Center →</Text>
        </TouchableOpacity>

        <Text style={styles.footnote}>
          Graceful fallback: even if you skip permissions, interactive pets and the Emoji Battery Studio still work inside the app.
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.colors.bg },
  scroll: { padding: Theme.spacing.lg, paddingBottom: 40 },
  realityBanner: {
    backgroundColor: '#172554',
    borderColor: '#1D4ED8',
    borderWidth: 1,
    borderRadius: Theme.radius.md,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.lg,
  },
  bannerTitle: { color: '#93C5FD', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  bannerBody: { color: '#E2E8F0', fontSize: 12, lineHeight: 17 },
  cta: {
    backgroundColor: Theme.colors.primary,
    paddingVertical: 14,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
    marginTop: Theme.spacing.md,
  },
  ctaText: { color: '#090D16', fontSize: 15, fontWeight: '800' },
  footnote: {
    color: Theme.colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: Theme.spacing.md,
    lineHeight: 16,
  },
});
