import React from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import type { CharacterManifest, PetEntityState } from '../../types/shimeji';
import { PowerParticleOverlay } from './PowerParticleOverlay';

interface ShimejiPetViewProps {
  entity: PetEntityState;
  character: CharacterManifest;
  size: number;
  opacity: number;
  onTap: (instanceId: string) => void;
  onDragStart: (instanceId: string, x: number, y: number) => void;
  onDragMove: (instanceId: string, x: number, y: number) => void;
  onDragEnd: (instanceId: string, vx: number, vy: number) => void;
}

const STATE_BADGE: Partial<Record<PetEntityState['state'], string>> = {
  SLEEP: '💤',
  POWER_POSE: '💥',
  INTERACT_WITH_PET: '✨',
  CLIMB_WALL: '🧗',
  CLIMB_CEILING: '🙃',
  WAVE: '👋',
};

export const ShimejiPetView: React.FC<ShimejiPetViewProps> = ({
  entity,
  character,
  size,
  opacity,
  onTap,
  onDragStart,
  onDragMove,
  onDragEnd,
}) => {
  const startPosRef = React.useRef({ x: entity.x, y: entity.y });
  const movedRef = React.useRef(false);

  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startPosRef.current = { x: entity.x, y: entity.y };
          movedRef.current = false;
          onDragStart(entity.instanceId, entity.x, entity.y);
        },
        onPanResponderMove: (_evt, gesture) => {
          if (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4) {
            movedRef.current = true;
          }
          onDragMove(
            entity.instanceId,
            startPosRef.current.x + gesture.dx,
            startPosRef.current.y + gesture.dy,
          );
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (!movedRef.current) {
            onTap(entity.instanceId);
          }
          onDragEnd(entity.instanceId, gesture.vx * 550, gesture.vy * 550);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entity.instanceId],
  );

  const progress = entity.effectTimerMs > 0 ? Math.min(1, 1 - entity.effectTimerMs / 1200) : 0;
  const moodBadge = STATE_BADGE[entity.state];

  return (
    <View
      {...responder.panHandlers}
      style={[
        styles.petContainer,
        {
          width: size,
          height: size,
          left: entity.x,
          top: entity.y,
          opacity,
          transform: [
            { rotate: `${entity.rotationDeg}deg` },
            { scaleX: entity.facing === -1 ? -1 : 1 },
          ],
        },
      ]}
    >
      <PowerParticleOverlay
        effect={entity.activeEffect}
        color={character.palette.glow}
        size={size}
        progress={progress}
      />

      <Pressable
        onPress={() => onTap(entity.instanceId)}
        style={[
          styles.avatarBody,
          {
            backgroundColor: character.palette.primary,
            borderColor: character.palette.accent,
            borderRadius: size * 0.42,
            shadowColor: character.palette.glow,
          },
        ]}
      >
        <Text style={{ fontSize: size * 0.46 }}>{character.emojiGlyph}</Text>
      </Pressable>

      {moodBadge ? (
        <Text
          style={[
            styles.stateBadge,
            { transform: [{ scaleX: entity.facing === -1 ? -1 : 1 }] },
          ]}
        >
          {moodBadge}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  petContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBody: {
    width: '100%',
    height: '100%',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.55,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  stateBadge: {
    position: 'absolute',
    top: -12,
    right: -6,
    fontSize: 14,
  },
});
