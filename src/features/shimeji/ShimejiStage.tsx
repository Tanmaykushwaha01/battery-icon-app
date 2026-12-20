import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type {
  ActivePetSlot,
  CharacterManifest,
  PetEntityState,
  PetSettings,
  ViewportBounds,
} from '../../types/shimeji';
import { PHYSICS_CONSTANTS } from '../../engine/shimeji/physics';
import {
  beginDrag,
  createPetEntity,
  releaseThrow,
  tickPetEngine,
  triggerPowerTap,
} from '../../engine/shimeji/petEngine';
import { ShimejiPetView } from './ShimejiPetView';
import { Theme } from '../../components/Theme';

interface ShimejiStageProps {
  slots: ActivePetSlot[];
  characters: CharacterManifest[];
  settings: PetSettings;
  enabled: boolean;
  height?: number;
}

export const ShimejiStage: React.FC<ShimejiStageProps> = ({
  slots,
  characters,
  settings,
  enabled,
  height = 240,
}) => {
  const [stageWidth, setStageWidth] = React.useState(340);
  const [entities, setEntities] = React.useState<PetEntityState[]>([]);
  const [statusNote, setStatusNote] = React.useState('Tap or throw a hero to test physics!');

  const charMap = React.useMemo(() => {
    const m = new Map<string, CharacterManifest>();
    for (const c of characters) m.set(c.id, c);
    return m;
  }, [characters]);

  const bounds: ViewportBounds = React.useMemo(
    () => ({
      width: stageWidth,
      height,
      safeTop: 8,
      safeBottom: 8,
      safeLeft: 6,
      safeRight: 6,
      keyboardHeight: 0,
    }),
    [stageWidth, height],
  );

  // Sync entity list with active slots
  React.useEffect(() => {
    setEntities((prev) => {
      const byId = new Map(prev.map((e) => [e.instanceId, e]));
      return slots
        .map((slot, idx) => {
          const existing = byId.get(slot.slotId);
          if (existing) return existing;
          const ch = charMap.get(slot.characterId);
          if (!ch) return null;
          return createPetEntity(slot.slotId, ch, bounds, settings.scale, idx);
        })
        .filter((e): e is PetEntityState => e !== null);
    });
  }, [slots, charMap, bounds, settings.scale]);

  // Fixed-rate simulation loop (30fps in saver mode, 60fps standard)
  React.useEffect(() => {
    if (!enabled) return;
    const intervalMs = settings.fpsSaverMode ? 33 : 16;
    const timer = setInterval(() => {
      setEntities((prev) => {
        if (prev.length === 0) return prev;
        const result = tickPetEngine(prev, charMap, intervalMs, bounds, settings);
        if (result.triggeredTeamUps.length > 0) {
          setStatusNote('Team-up combo triggered! ⚡');
        }
        return result.entities;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [enabled, charMap, bounds, settings]);

  const petSize = PHYSICS_CONSTANTS.BASE_PET_SIZE * settings.scale;

  return (
    <View
      style={[styles.stage, { height }]}
      onLayout={(e) => setStageWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.hud}>
        <Text style={styles.hudText}>
          {enabled ? (settings.frozen ? 'FROZEN' : `LIVE · ${entities.length}/6 ACTIVE`) : 'OVERLAY PAUSED'}
        </Text>
        <Text style={styles.hudSub}>{statusNote}</Text>
      </View>

      {enabled
        ? entities.map((entity) => {
            const character = charMap.get(entity.characterId);
            if (!character) return null;
            return (
              <ShimejiPetView
                key={entity.instanceId}
                entity={entity}
                character={character}
                size={petSize}
                opacity={settings.opacity}
                onTap={(id) => {
                  setStatusNote(`${character.displayName}: ${character.powerEffect.replace(/_/g, ' ')}!`);
                  setEntities((prev) =>
                    prev.map((e) =>
                      e.instanceId === id ? triggerPowerTap(e, character, settings.animationSpeed) : e,
                    ),
                  );
                }}
                onDragStart={(id, x, y) => {
                  setEntities((prev) => prev.map((e) => (e.instanceId === id ? beginDrag(e, x, y) : e)));
                }}
                onDragMove={(id, x, y) => {
                  setEntities((prev) => prev.map((e) => (e.instanceId === id ? { ...e, x, y } : e)));
                }}
                onDragEnd={(id, vx, vy) => {
                  setEntities((prev) => prev.map((e) => (e.instanceId === id ? releaseThrow(e, vx, vy) : e)));
                }}
              />
            );
          })
        : null}
    </View>
  );
};

const styles = StyleSheet.create({
  stage: {
    width: '100%',
    backgroundColor: '#0B1222',
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    overflow: 'hidden',
    position: 'relative',
  },
  hud: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hudText: {
    color: Theme.colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  hudSub: {
    color: Theme.colors.textMuted,
    fontSize: 10,
  },
});
