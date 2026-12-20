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
import type { BatteryTelemetry, PercentagePosition } from '../types/battery';
import { useBatteryStore } from '../store/useBatteryStore';
import { EMOJI_STYLE_LIST } from '../features/battery/emojiSets';
import { mapBatteryExpression } from '../features/battery/expressionMapper';
import { EmojiBatteryBadge } from '../components/EmojiBatteryBadge';
import { ScreenHeader } from '../components/ScreenHeader';
import { Theme } from '../components/Theme';

const POSITIONS: PercentagePosition[] = ['RIGHT', 'LEFT', 'INSIDE', 'HIDDEN'];
const LEVEL_PRESETS = [100, 88, 65, 38, 14, 5];

export const BatteryDesignerScreen: React.FC = () => {
  const { telemetry, config, updateConfig } = useBatteryStore();
  const [previewLevel, setPreviewLevel] = React.useState(telemetry.level);
  const [previewCharging, setPreviewCharging] = React.useState(telemetry.isCharging);

  const mockTelemetry: BatteryTelemetry = {
    ...telemetry,
    level: previewLevel,
    isCharging: previewCharging,
    chargingState: previewCharging ? 'CHARGING_AC' : 'UNPLUGGED',
  };
  const expr = mapBatteryExpression(mockTelemetry, config);

  const pushToNative = async () => {
    if (!NativeOverlayBridge) return;
    if (Platform.OS === 'android') {
      await NativeOverlayBridge.updateStatusBarBatteryOverlay(JSON.stringify(config));
    } else {
      await NativeOverlayBridge.startOrUpdateLiveActivity(
        JSON.stringify({ telemetry: mockTelemetry, config }),
      );
      await NativeOverlayBridge.reloadBatteryWidgets();
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Emoji Battery Studio"
        subtitle="Drag level presets & toggle charging to preview states live"
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Simulated status bar / Dynamic Island mockup */}
        <View style={styles.statusMockup}>
          <Text style={styles.mockTime}>9:41</Text>
          <View style={styles.notch} />
          <View
            style={{
              transform: [
                { translateX: config.overlayOffsetX },
                { translateY: Math.max(-4, Math.min(8, config.overlayOffsetY - 6)) },
              ],
            }}
          >
            <EmojiBatteryBadge telemetry={mockTelemetry} config={config} compact />
          </View>
        </View>

        <View style={styles.previewInfo}>
          <Text style={styles.previewMood}>{expr.moodLabel} ({previewLevel}%)</Text>
          <Text style={styles.previewMsg}>{expr.statusMessage}</Text>
        </View>

        <Text style={styles.section}>Preview Battery Level</Text>
        <View style={styles.presetRow}>
          {LEVEL_PRESETS.map((lvl) => (
            <Pressable
              key={lvl}
              style={[styles.presetBtn, previewLevel === lvl && styles.presetActive]}
              onPress={() => setPreviewLevel(lvl)}
            >
              <Text style={styles.presetText}>{lvl}%</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Simulate Charging Power-Up Aura</Text>
          <Switch value={previewCharging} onValueChange={setPreviewCharging} />
        </View>

        <Text style={styles.section}>Emoji / Icon Style</Text>
        <View style={styles.styleGrid}>
          {EMOJI_STYLE_LIST.map((s) => (
            <Pressable
              key={s.id}
              style={[styles.styleCard, config.style === s.id && styles.styleCardActive]}
              onPress={() => updateConfig({ style: s.id })}
            >
              <Text style={styles.styleGlyph}>{s.glyphs.ENERGETIC} {s.glyphs.CHARGING}</Text>
              <Text style={styles.styleTitle}>{s.label}</Text>
              <Text style={styles.styleDesc}>{s.description}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>Percentage Position</Text>
        <View style={styles.presetRow}>
          {POSITIONS.map((pos) => (
            <Pressable
              key={pos}
              style={[styles.presetBtn, config.percentagePosition === pos && styles.presetActive]}
              onPress={() => updateConfig({ percentagePosition: pos })}
            >
              <Text style={styles.presetText}>{pos}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>Punch-Hole / Cutout Alignment</Text>
        <View style={styles.offsetRow}>
          <TouchableOpacity
            style={styles.offsetBtn}
            onPress={() => updateConfig({ overlayOffsetX: Math.max(-60, config.overlayOffsetX - 4) })}
          >
            <Text style={styles.offsetBtnText}>← X ({config.overlayOffsetX}dp)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.offsetBtn}
            onPress={() => updateConfig({ overlayOffsetX: Math.min(60, config.overlayOffsetX + 4) })}
          >
            <Text style={styles.offsetBtnText}>X →</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.offsetBtn}
            onPress={() => updateConfig({ overlayOffsetY: Math.max(0, config.overlayOffsetY - 2) })}
          >
            <Text style={styles.offsetBtnText}>↑ Y ({config.overlayOffsetY}dp)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.offsetBtn}
            onPress={() => updateConfig({ overlayOffsetY: Math.min(40, config.overlayOffsetY + 2) })}
          >
            <Text style={styles.offsetBtnText}>Y ↓</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.applyBtn} onPress={() => void pushToNative()}>
          <Text style={styles.applyText}>
            {Platform.OS === 'android'
              ? 'Apply to Status-Bar Overlay'
              : 'Sync to Dynamic Island & Widgets'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.colors.bg },
  scroll: { padding: Theme.spacing.lg, paddingBottom: 36 },
  statusMockup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#020617',
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  mockTime: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  notch: { width: 84, height: 22, borderRadius: 999, backgroundColor: '#0F172A' },
  previewInfo: { marginTop: 10, alignItems: 'center' },
  previewMood: { color: Theme.colors.primary, fontSize: 14, fontWeight: '700' },
  previewMsg: { color: Theme.colors.textMuted, fontSize: 12, marginTop: 2 },
  section: {
    color: Theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: Theme.spacing.xl,
    marginBottom: 8,
  },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetBtn: {
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Theme.radius.pill,
  },
  presetActive: { backgroundColor: Theme.colors.primaryDeep, borderColor: Theme.colors.primary },
  presetText: { color: Theme.colors.text, fontSize: 12, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Theme.spacing.lg,
    backgroundColor: Theme.colors.surface,
    padding: 12,
    borderRadius: Theme.radius.md,
  },
  label: { color: Theme.colors.text, fontSize: 13, fontWeight: '600' },
  styleGrid: { gap: 8 },
  styleCard: {
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.radius.md,
    padding: 12,
  },
  styleCardActive: { borderColor: Theme.colors.primary, backgroundColor: '#0F1D36' },
  styleGlyph: { fontSize: 20, marginBottom: 4 },
  styleTitle: { color: Theme.colors.text, fontSize: 13, fontWeight: '700' },
  styleDesc: { color: Theme.colors.textMuted, fontSize: 11, marginTop: 2 },
  offsetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  offsetBtn: {
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  offsetBtnText: { color: Theme.colors.text, fontSize: 11, fontWeight: '600' },
  applyBtn: {
    marginTop: Theme.spacing.xl,
    backgroundColor: Theme.colors.primary,
    paddingVertical: 14,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
  },
  applyText: { color: '#090D16', fontSize: 14, fontWeight: '800' },
});
