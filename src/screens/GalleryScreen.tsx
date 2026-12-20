import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { CharacterCategory, CharacterManifest } from '../types/shimeji';
import { usePackStore } from '../store/usePackStore';
import { usePetStore } from '../store/usePetStore';
import { useSecurityStore } from '../store/useSecurityStore';
import { hasPackEntitlement } from '../security/entitlementVerifier';
import { ScreenHeader } from '../components/ScreenHeader';
import { Theme } from '../components/Theme';

type FilterTab = 'ALL' | CharacterCategory;

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'TECH_MYSTIC', label: 'Tech & Mystic' },
  { id: 'DARK_COSMIC', label: 'Dark & Cosmic' },
  { id: 'MUTANT', label: 'Mutant' },
  { id: 'CLASSIC_PET', label: 'Classic Pets' },
];

export const GalleryScreen: React.FC = () => {
  const [tab, setTab] = React.useState<FilterTab>('ALL');
  const [query, setQuery] = React.useState('');
  const [preview, setPreview] = React.useState<CharacterManifest | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const characters = usePackStore((s) => s.getAllCharacters());
  const { activeSlots, spawnPet } = usePetStore();
  const entitlementSession = useSecurityStore((s) => s.entitlementSession);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return characters.filter((c) => {
      if (tab !== 'ALL' && c.category !== tab) return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.codename.toLowerCase().includes(q) ||
        c.archetypeHint.toLowerCase().includes(q)
      );
    });
  }, [characters, tab, query]);

  const isUnlocked = (c: CharacterManifest) =>
    !c.isPremium || hasPackEntitlement(entitlementSession, c.id);

  const handleSpawn = (c: CharacterManifest) => {
    if (!isUnlocked(c)) {
      setFeedback('Requires server-verified entitlement token (IAP + device attestation).');
      return;
    }
    const ok = spawnPet(c.id);
    setFeedback(
      ok
        ? `Spawned ${c.displayName}! Active slots: ${activeSlots.length + 1}/6`
        : 'Maximum 6 simultaneous pets active. Remove one first.',
    );
    setPreview(null);
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Hero & Pet Gallery"
        subtitle="Original archetypes · Signed dynamic character packs"
      />

      <View style={styles.searchWrap}>
        <TextInput
          placeholder="Search codename, power, or archetype…"
          placeholderTextColor={Theme.colors.textMuted}
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            style={[styles.tab, tab === t.id && styles.tabActive]}
            onPress={() => setTab(t.id)}
          >
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {feedback ? (
        <View style={styles.feedbackBox}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.grid}>
        {filtered.map((c) => {
          const unlocked = isUnlocked(c);
          return (
            <Pressable
              key={c.id}
              style={[styles.card, { borderColor: c.palette.primary }]}
              onPress={() => setPreview(c)}
            >
              <View style={styles.cardTop}>
                <Text style={styles.emoji}>{c.emojiGlyph}</Text>
                <View style={[styles.statusPill, unlocked ? styles.pillFree : styles.pillLocked]}>
                  <Text style={styles.statusText}>{unlocked ? 'READY' : 'LOCKED'}</Text>
                </View>
              </View>
              <Text style={styles.name}>{c.displayName}</Text>
              <Text style={styles.codename}>{c.codename}</Text>
              <Text style={styles.hint} numberOfLines={2}>{c.archetypeHint}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Modal visible={preview !== null} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <View style={styles.modalBackdrop}>
          {preview ? (
            <View style={[styles.modalCard, { borderColor: preview.palette.accent }]}>
              <Text style={styles.modalEmoji}>{preview.emojiGlyph}</Text>
              <Text style={styles.modalTitle}>{preview.displayName}</Text>
              <Text style={styles.modalSub}>{preview.codename} · v{preview.version}</Text>
              <Text style={styles.modalDesc}>{preview.archetypeHint}</Text>
              <View style={styles.statRow}>
                <Text style={styles.stat}>Power: {preview.powerEffect.replace(/_/g, ' ')}</Text>
                <Text style={styles.stat}>Wall Climb: {Math.round(preview.wallClimbAffinity * 100)}%</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.stat}>Speed: {preview.speedMultiplier}x</Text>
                <Text style={styles.stat}>Weight: {preview.weightFactor}x</Text>
              </View>

              <TouchableOpacity
                style={[styles.spawnBtn, { backgroundColor: preview.palette.primary }]}
                onPress={() => handleSpawn(preview)}
              >
                <Text style={styles.spawnText}>
                  {isUnlocked(preview) ? 'Spawn on Screen' : 'Unlock via Server Attestation'}
                </Text>
              </TouchableOpacity>
              <Pressable onPress={() => setPreview(null)} style={styles.closeBtn}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Theme.colors.bg },
  searchWrap: { paddingHorizontal: Theme.spacing.lg, marginTop: 4 },
  searchInput: {
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    borderRadius: Theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Theme.colors.text,
    fontSize: 13,
  },
  tabs: { paddingHorizontal: Theme.spacing.lg, paddingVertical: 12, gap: 8 },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Theme.radius.pill,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.border,
  },
  tabActive: { backgroundColor: Theme.colors.primaryDeep, borderColor: Theme.colors.primary },
  tabText: { color: Theme.colors.textMuted, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF' },
  feedbackBox: {
    marginHorizontal: Theme.spacing.lg,
    marginBottom: 8,
    backgroundColor: '#172554',
    padding: 10,
    borderRadius: Theme.radius.sm,
  },
  feedbackText: { color: '#BAE6FD', fontSize: 12, fontWeight: '600' },
  grid: {
    paddingHorizontal: Theme.spacing.lg,
    paddingBottom: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    width: '48%',
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    padding: 12,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  emoji: { fontSize: 32 },
  statusPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: Theme.radius.pill },
  pillFree: { backgroundColor: '#166534' },
  pillLocked: { backgroundColor: '#581C87' },
  statusText: { color: '#F8FAFC', fontSize: 9, fontWeight: '800' },
  name: { color: Theme.colors.text, fontSize: 13, fontWeight: '700', marginTop: 8 },
  codename: { color: Theme.colors.primary, fontSize: 10, fontWeight: '700', marginTop: 2 },
  hint: { color: Theme.colors.textMuted, fontSize: 11, marginTop: 4, lineHeight: 15 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.lg,
    borderWidth: 2,
    padding: 20,
    alignItems: 'center',
  },
  modalEmoji: { fontSize: 54 },
  modalTitle: { color: Theme.colors.text, fontSize: 20, fontWeight: '800', marginTop: 8 },
  modalSub: { color: Theme.colors.primary, fontSize: 12, fontWeight: '600', marginTop: 2 },
  modalDesc: { color: Theme.colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 8 },
  statRow: { flexDirection: 'row', gap: 16, marginTop: 10 },
  stat: { color: '#E2E8F0', fontSize: 11, fontWeight: '600' },
  spawnBtn: {
    width: '100%',
    marginTop: 18,
    paddingVertical: 12,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
  },
  spawnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  closeBtn: { marginTop: 12, padding: 6 },
  closeText: { color: Theme.colors.textMuted, fontSize: 13, fontWeight: '600' },
});
