import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { usePetStore } from '../store/usePetStore';
import { useBatteryStore } from '../store/useBatteryStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { runNativeIntegrityScan } from '../security/integrityClient';
import { encryptConfigBackup, fingerprintEnvelope } from '../security/secureConfig';
import { ScreenHeader } from '../components/ScreenHeader';
import { Theme } from '../components/Theme';

export const SettingsSecurityScreen: React.FC = () => {
  const { settings, excludedPackages, updateSettings, addExcludedPackage, removeExcludedPackage } =
    usePetStore();
  const batteryConfig = useBatteryStore((s) => s.config);
  const { integrity, scanning, lastBackupFingerprint, setIntegrity, setScanning, setLastBackupFingerprint } =
    useSecurityStore();

  const [newPkg, setNewPkg] = React.useState('');
  const [passphrase, setPassphrase] = React.useState('');
  const [backupStatus, setBackupStatus] = React.useState<string | null>(null);

  const handleScan = async () => {
    setScanning(true);
    try {
      const result = await runNativeIntegrityScan();
      setIntegrity(result);
    } finally {
      setScanning(false);
    }
  };

  const handleEncryptBackup = async () => {
    try {
      const env = await encryptConfigBackup(
        { settings, excludedPackages, batteryConfig },
        passphrase,
      );
      const fp = fingerprintEnvelope(env);
      setLastBackupFingerprint(fp);
      setBackupStatus(`Encrypted backup sealed (HMAC ${fp}) · AES-256-GCM`);
      setPassphrase('');
    } catch (err) {
      setBackupStatus((err as Error).message);
    }
  };

  const tierColor =
    integrity?.trustTier === 'TRUSTED'
      ? Theme.colors.success
      : integrity?.trustTier === 'ELEVATED_RISK'
      ? Theme.colors.warning
      : Theme.colors.danger;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Settings & Security"
        subtitle="Anti-tamper diagnostics, exclusions & encrypted backups"
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Security Integrity Status Card */}
        <View style={[styles.diagCard, { borderColor: tierColor }]}>
          <View style={styles.diagRow}>
            <Text style={styles.diagTitle}>Device Integrity Posture</Text>
            <Text style={[styles.diagTier, { color: tierColor }]}>
              {integrity?.trustTier ?? 'PENDING'}
            </Text>
          </View>
          <Text style={styles.diagMeta}>
            Risk Score: {integrity?.riskScore ?? '—'} / 100 · Signals: {integrity?.signals.length ?? 0}
          </Text>
          <Text style={styles.diagDetail}>
            Checks: Play Integrity / App Attest · Root/JB · Frida/Xposed/dyld · ptrace/TracerPid · APK SHA-256 · Clone/Emulator
          </Text>

          {integrity?.signals.map((sig, i) => (
            <View key={`${sig.code}-${i}`} style={styles.signalItem}>
              <Text style={styles.signalCode}>[{sig.severity}] {sig.code}</Text>
              <Text style={styles.signalDetail}>{sig.detail}</Text>
            </View>
          ))}

          <TouchableOpacity style={styles.scanBtn} onPress={() => void handleScan()} disabled={scanning}>
            <Text style={styles.scanBtnText}>{scanning ? 'Scanning Native Layer…' : 'Run Security Diagnostics'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.section}>Performance & Safety</Text>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>Battery Saver (30 FPS Cap)</Text>
          <Switch
            value={settings.fpsSaverMode}
            onValueChange={(v) => updateSettings({ fpsSaverMode: v })}
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>Auto-Hide on Landscape Video</Text>
          <Switch
            value={settings.hideOnLandscapeVideo}
            onValueChange={(v) => updateSettings({ hideOnLandscapeVideo: v })}
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>Auto-Hide on Lock Screen</Text>
          <Switch
            value={settings.hideOnLockScreen}
            onValueChange={(v) => updateSettings({ hideOnLockScreen: v })}
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.label}>Haptic Power Effects</Text>
          <Switch
            value={settings.hapticsEnabled}
            onValueChange={(v) => updateSettings({ hapticsEnabled: v })}
          />
        </View>

        <Text style={styles.section}>App Exclusion List (Auto-Hide Over Sensitive Apps)</Text>
        <View style={styles.addPkgRow}>
          <TextInput
            value={newPkg}
            onChangeText={setNewPkg}
            placeholder="e.g. com.example.bank"
            placeholderTextColor={Theme.colors.textMuted}
            style={styles.input}
          />
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => {
              addExcludedPackage(newPkg);
              setNewPkg('');
            }}
          >
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
        {excludedPackages.map((pkg) => (
          <View key={pkg} style={styles.pkgItem}>
            <Text style={styles.pkgText}>{pkg}</Text>
            <Pressable onPress={() => removeExcludedPackage(pkg)}>
              <Text style={styles.removeText}>Remove</Text>
            </Pressable>
          </View>
        ))}

        <Text style={styles.section}>Encrypted Backup (AES-256-GCM + HMAC-SHA256)</Text>
        <TextInput
          value={passphrase}
          onChangeText={setPassphrase}
          secureTextEntry
          placeholder="Backup passphrase (min 8 chars)"
          placeholderTextColor={Theme.colors.textMuted}
          style={styles.input}
        />
        <TouchableOpacity style={styles.backupBtn} onPress={() => void handleEncryptBackup()}>
          <Text style={styles.scanBtnText}>Seal Encrypted Config Backup</Text>
        </TouchableOpacity>
        {backupStatus ? <Text style={styles.backupStatus}>{backupStatus}</Text> : null}
        {lastBackupFingerprint ? (
          <Text style={styles.backupMeta}>Last sealed fingerprint: {lastBackupFingerprint}</Text>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.colors.bg },
  scroll: { padding: Theme.spacing.lg, paddingBottom: 40 },
  diagCard: {
    backgroundColor: Theme.colors.surface,
    borderWidth: 1.5,
    borderRadius: Theme.radius.md,
    padding: Theme.spacing.lg,
  },
  diagRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diagTitle: { color: Theme.colors.text, fontSize: 15, fontWeight: '700' },
  diagTier: { fontSize: 12, fontWeight: '800' },
  diagMeta: { color: Theme.colors.text, fontSize: 12, marginTop: 6, fontWeight: '600' },
  diagDetail: { color: Theme.colors.textMuted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  signalItem: {
    marginTop: 8,
    backgroundColor: '#1E1B2E',
    padding: 8,
    borderRadius: Theme.radius.sm,
  },
  signalCode: { color: '#FCA5A5', fontSize: 11, fontWeight: '700' },
  signalDetail: { color: '#E2E8F0', fontSize: 10, marginTop: 2 },
  scanBtn: {
    marginTop: 12,
    backgroundColor: Theme.colors.primaryDeep,
    paddingVertical: 10,
    borderRadius: Theme.radius.sm,
    alignItems: 'center',
  },
  scanBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  section: {
    color: Theme.colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: Theme.spacing.xl,
    marginBottom: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Theme.colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Theme.radius.sm,
    marginBottom: 8,
  },
  label: { color: Theme.colors.text, fontSize: 13, fontWeight: '500' },
  addPkgRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  input: {
    flex: 1,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: Theme.colors.text,
    fontSize: 12,
  },
  addBtn: {
    backgroundColor: Theme.colors.primaryDeep,
    paddingHorizontal: 16,
    borderRadius: Theme.radius.sm,
    justifyContent: 'center',
  },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  pkgItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Theme.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Theme.radius.sm,
    marginBottom: 6,
  },
  pkgText: { color: '#CBD5E1', fontSize: 12 },
  removeText: { color: '#FDA4AF', fontSize: 11, fontWeight: '700' },
  backupBtn: {
    marginTop: 10,
    backgroundColor: Theme.colors.accent,
    paddingVertical: 11,
    borderRadius: Theme.radius.sm,
    alignItems: 'center',
  },
  backupStatus: { color: Theme.colors.success, fontSize: 12, marginTop: 8 },
  backupMeta: { color: Theme.colors.textMuted, fontSize: 11, marginTop: 4 },
});
