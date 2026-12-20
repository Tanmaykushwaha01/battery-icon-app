import React from 'react';
import { Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { AppScreenRoute } from './src/types/navigation';
import { initializeEncryptedStorage } from './src/store/mmkvStorage';
import { usePetStore } from './src/store/usePetStore';
import { useBatteryStore } from './src/store/useBatteryStore';
import { useSecurityStore } from './src/store/useSecurityStore';
import { runNativeIntegrityScan } from './src/security/integrityClient';
import { subscribeBatteryTelemetry } from './src/features/battery/BatteryTelemetryBridge';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { GalleryScreen } from './src/screens/GalleryScreen';
import { BatteryDesignerScreen } from './src/screens/BatteryDesignerScreen';
import { SettingsSecurityScreen } from './src/screens/SettingsSecurityScreen';
import { Theme } from './src/components/Theme';

const NAV_ITEMS: Array<{ route: AppScreenRoute; label: string; icon: string }> = [
  { route: 'HOME', label: 'Control', icon: '🎮' },
  { route: 'GALLERY', label: 'Heroes', icon: '🦸' },
  { route: 'BATTERY_DESIGNER', label: 'Battery', icon: '🔋' },
  { route: 'SETTINGS_SECURITY', label: 'Security', icon: '🛡️' },
];

export default function App(): React.ReactElement {
  const onboardingCompleted = usePetStore((s) => s.onboardingCompleted);
  const setOnboardingCompleted = usePetStore((s) => s.setOnboardingCompleted);
  const setTelemetry = useBatteryStore((s) => s.setTelemetry);
  const setIntegrity = useSecurityStore((s) => s.setIntegrity);

  const [activeRoute, setActiveRoute] = React.useState<AppScreenRoute>(
    onboardingCompleted ? 'HOME' : 'ONBOARDING',
  );

  React.useEffect(() => {
    void initializeEncryptedStorage();
    void runNativeIntegrityScan().then(setIntegrity);
    const unsub = subscribeBatteryTelemetry(setTelemetry);
    return unsub;
  }, [setIntegrity, setTelemetry]);

  const handleOnboardingDone = () => {
    setOnboardingCompleted(true);
    setActiveRoute('HOME');
  };

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor={Theme.colors.bg} />

        <View style={styles.flex}>
          {activeRoute === 'ONBOARDING' ? (
            <OnboardingScreen onComplete={handleOnboardingDone} />
          ) : activeRoute === 'HOME' ? (
            <HomeScreen onNavigate={setActiveRoute} />
          ) : activeRoute === 'GALLERY' ? (
            <GalleryScreen />
          ) : activeRoute === 'BATTERY_DESIGNER' ? (
            <BatteryDesignerScreen />
          ) : (
            <SettingsSecurityScreen />
          )}
        </View>

        {activeRoute !== 'ONBOARDING' ? (
          <View style={styles.tabBar}>
            {NAV_ITEMS.map((item) => {
              const active = activeRoute === item.route;
              return (
                <Pressable
                  key={item.route}
                  style={styles.tabItem}
                  onPress={() => setActiveRoute(item.route)}
                >
                  <Text style={styles.tabIcon}>{item.icon}</Text>
                  <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: Theme.colors.bg },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.border,
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { fontSize: 18 },
  tabLabel: { color: Theme.colors.textMuted, fontSize: 10, fontWeight: '600' },
  tabLabelActive: { color: Theme.colors.primary, fontWeight: '800' },
});
