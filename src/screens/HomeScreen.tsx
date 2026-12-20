import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import NativeOverlayBridge from '../specs/NativeOverlayBridge';
import { usePetStore } from '../store/usePetStore';
import { useBatteryStore } from '../store/useBatteryStore';
import { usePackStore } from '../store/usePackStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { ShimejiStage } from '../features/shimeji/ShimejiStage';
import { EmojiBatteryBadge } from '../components/EmojiBatteryBadge';
import { mapBatteryExpression } from '../features/battery/expressionMapper';
import { ScreenHeader } from '../components/ScreenHeader';
import { Theme } from '../components/Theme';
import type { AppScreenRoute } from '../types/navigation';

interface HomeScreenProps {
  onNavigate: (route: AppScreenRoute) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigate }) => {
  const { masterEnabled, activeSlots, settings, setMasterEnabled, removePetSlot, toggleFrozen, updateSettings } =
    usePetStore();
  const { telemetry, config } = useBatteryStore();
  const characters = usePackStore((s) => s.getAllCharacters());
  const integrity = useSecurityStore((s) => s.integrity);
  const expr = mapBatteryExpression(telemetry, config);

  const handleMasterToggle = async (next: boolean) => {
    setMasterEnabled(next);
    if (!NativeOverlayBridge) return;
    if (Platform.OS === 'android') {
      if (next) {
        await NativeOverlayBridge.startShimejiOverlay(JSON.stringify({ activeSlots, settings }));
      } else {
        await NativeOverlayBridge.stopShimejiOverlay();
      }
    } else if (next) {
      await NativeOverlayBridge.startOrUpdateLiveActivity(JSON.stringify({ telemetry, config }));
    } else {
      await NativeOverlayBridge.endLiveActivity();
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="HeroPals Control"
        subtitle={
          integrity
            ? `Integrity: ${integrity.trustTier} (risk ${integrity.riskScore}/100)`
            : 'Initializing hardware integrity checks…'
        }
        rightSlot={
          <View style={styles.masterPill}>
            <Text style={styles.masterLabel}>{masterEnabled ? 'ON' : 'OFF'}</Text>
            <Switch
              value={masterEnabled}
              onValueChange={(v) => void handleMasterToggle(v)}
              trackColor={{ false: '#334155', true: Theme.colors.primaryDeep }}
              thumbColor={masterEnabled ? Theme.colors.primary : '#CBD5E1'}
            />
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <ShimejiStage
          slots={activeSlots}
          characters={characters}
          settings={settings}
          enabled={masterEnabled}
          height={240}
        />

        <View style={styles.quickRow}>
          <TouchableOpacity
            style={[styles.chipBtn, settings.frozen && styles.chipBtnActive]}
            onPress={toggleFrozen}
          >
            <Text style={styles.chipBtnText}>{settings.frozen ? '▶ Resume Pets' : '❄ Freeze / Sleep'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.chipBtn}
            onPress={() => updateSettings({ scale: settings.scale >= 1.5 ? 0.8 : +(settings.scale + 0.2).toFixed(1) })}
          >
            <Text style={styles.chipBtnText}>Size {settings.scale.toFixed(1)}x</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.chipBtn} onPress={() => onNavigate('GALLERY')}>
            <Text style={styles.chipBtnText}>+ Add Hero ({activeSlots.length}/6)</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Active Pet Slots</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
          {activeSlots.map((slot) => {
            const ch = characters.find((c) => c.id === slot.characterId);
            if (!ch) return null;
            return (
              <View key={slot.slotId} style={[styles.slotCard, { borderColor: ch.palette.accent }]}>
                <Text style={styles.slotEmoji}>{ch.emojiGlyph}</Text>
                <Text style={styles.slotName} numberOfLines={1}>{ch.displayName}</Text>
                <Text style={styles.slotMeta}>{ch.codename}</Text>
                <Pressable style={styles.removeBtn} onPress={() => removePetSlot(slot.slotId)}>
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>
            );
          })}
          {activeSlots.length < 6 ? (
            <Pressable style={styles.addSlotCard} onPress={() => onNavigate('GALLERY')}>
              <Text style={styles.addPlus}>+</Text>
              <Text style={styles.addLabel}>Spawn Hero</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <Text style={styles.sectionTitle}>Emoji Battery Status</Text>
        <Pressable style={styles.batteryCard} onPress={() => onNavigate('BATTERY_DESIGNER')}>
          <View style={styles.batteryLeft}>
            <Text style={styles.batteryTitle}>{expr.moodLabel}</Text>
            <Text style={styles.batterySub}>{expr.statusMessage}</Text>
            <Text style={styles.batteryMeta}>
              {telemetry.temperatureCelsius.toFixed(1)}°C · {telemetry.chargingState}
              {telemetry.isLowPowerMode ? ' · Eco' : ''}
            </Text>
          </View>
          <EmojiBatteryBadge telemetry={telemetry} config={config} />
        </Pressable>

        {Platform.OS === 'ios' ? (
          <TouchableOpacity
            style={styles.pipButton}
            onPress={() => {
              if (NativeOverlayBridge) {
                void NativeOverlayBridge.startPiPFloatingPet(JSON.stringify({ activeSlots, settings }));
              }
            }}
          >
            <Text style={styles.pipText}>Launch iOS Picture-in-Picture Pet</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.colors.bg },
  scroll: { padding: Theme.spacing.lg, paddingBottom: 32 },
  masterPill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  masterLabel: { color: Theme.colors.primary, fontSize: 11, fontWeight: '800' },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Theme.spacing.md,
    flexWrap: 'wrap',
  },
  chipBtn: {
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipBtnActive: {
    backgroundColor: '#1E3A8A',
    borderColor: Theme.colors.primary,
  },
  chipBtnText: { color: Theme.colors.text, fontSize: 12, fontWeight: '600' },
  sectionTitle: {
    color: Theme.colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginTop: Theme.spacing.xl,
    marginBottom: Theme.spacing.sm,
  },
  carousel: { gap: 10, paddingRight: 16 },
  slotCard: {
    width: 116,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderRadius: Theme.radius.md,
    padding: 10,
    alignItems: 'center',
  },
  slotEmoji: { fontSize: 30, marginBottom: 4 },
  slotName: { color: Theme.colors.text, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  slotMeta: { color: Theme.colors.textMuted, fontSize: 9, marginTop: 2 },
  removeBtn: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Theme.radius.pill,
    backgroundColor: '#3F1D2E',
  },
  removeText: { color: '#FDA4AF', fontSize: 10, fontWeight: '700' },
  addSlotCard: {
    width: 96,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Theme.colors.border,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPlus: { color: Theme.colors.primary, fontSize: 28, fontWeight: '400' },
  addLabel: { color: Theme.colors.textMuted, fontSize: 11, fontWeight: '600' },
  batteryCard: {
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  batteryLeft: { flex: 1, paddingRight: 12 },
  batteryTitle: { color: Theme.colors.text, fontSize: 15, fontWeight: '700' },
  batterySub: { color: Theme.colors.textMuted, fontSize: 12, marginTop: 2 },
  batteryMeta: { color: Theme.colors.primary, fontSize: 11, marginTop: 6, fontWeight: '600' },
  pipButton: {
    marginTop: Theme.spacing.lg,
    backgroundColor: Theme.colors.accent,
    paddingVertical: 12,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
  },
  pipText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
