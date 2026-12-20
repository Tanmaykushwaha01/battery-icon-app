import type {
  CharacterManifest,
  PetEntityState,
  PetSettings,
  ViewportBounds,
} from '../../types/shimeji';
import { detectPetCollisions } from './collision';
import { computePlayableArea, stepPetPhysics } from './physics';
import { enterBehaviorState, updateBehaviorStateMachine } from './stateMachine';
import type { RandomSource } from './stateMachine';

export const MAX_CONCURRENT_PETS = 6;

export function createPetEntity(
  instanceId: string,
  character: CharacterManifest,
  bounds: ViewportBounds,
  scale: number,
  index = 0,
): PetEntityState {
  const area = computePlayableArea(bounds, scale);
  const spread = (area.maxX - area.minX) / Math.max(2, MAX_CONCURRENT_PETS);
  const startX = Math.min(area.maxX, area.minX + 24 + index * spread);
  return {
    instanceId,
    characterId: character.id,
    state: 'FALL',
    x: startX,
    y: area.minY + 40 + (index % 2) * 28,
    vx: 0,
    vy: 0,
    facing: index % 2 === 0 ? 1 : -1,
    stateElapsedMs: 0,
    stateDurationMs: 2000,
    attachedEdge: 'NONE',
    energy: 85,
    activeEffect: null,
    effectTimerMs: 0,
    interactionPartnerId: null,
    rotationDeg: 0,
  };
}

export interface EngineTickResult {
  entities: PetEntityState[];
  triggeredTeamUps: Array<{ aId: string; bId: string; midX: number; midY: number }>;
  triggeredHaptics: Array<{ instanceId: string; pattern: CharacterManifest['hapticPattern'] }>;
}

/**
 * Pure simulation step for 1–6 simultaneous Shimeji entities.
 * Designed to be testable in Node/Jest AND run at 60/120fps on JS/UI loops.
 */
export function tickPetEngine(
  entities: ReadonlyArray<PetEntityState>,
  charactersById: ReadonlyMap<string, CharacterManifest>,
  dtMs: number,
  bounds: ViewportBounds,
  settings: PetSettings,
  rng: RandomSource = Math.random,
): EngineTickResult {
  const nextEntities: PetEntityState[] = entities.map((e) => ({ ...e }));
  const triggeredTeamUps: EngineTickResult['triggeredTeamUps'] = [];
  const triggeredHaptics: EngineTickResult['triggeredHaptics'] = [];

  if (settings.frozen) {
    return { entities: nextEntities, triggeredTeamUps, triggeredHaptics };
  }

  const dtSec = dtMs / 1000;
  for (const entity of nextEntities) {
    const character = charactersById.get(entity.characterId);
    if (!character) continue;

    const prevState = entity.state;
    const stepResult = stepPetPhysics(
      entity,
      dtSec,
      bounds,
      settings.scale,
      character.weightFactor,
    );

    updateBehaviorStateMachine(
      entity,
      character,
      dtMs,
      stepResult,
      bounds,
      settings.scale,
      settings.animationSpeed,
      settings.movementFrequency,
      rng,
    );

    if (prevState !== 'POWER_POSE' && entity.state === 'POWER_POSE' && settings.hapticsEnabled) {
      triggeredHaptics.push({ instanceId: entity.instanceId, pattern: character.hapticPattern });
    }
    if (stepResult.bouncedHard && settings.hapticsEnabled) {
      triggeredHaptics.push({ instanceId: entity.instanceId, pattern: 'heavy_impact' });
    }
  }

  // Multi-pet team-up / playful collision detection
  const area = computePlayableArea(bounds, settings.scale);
  const pairs = detectPetCollisions(nextEntities, area.petSize);
  for (const pair of pairs) {
    if (rng() > 0.08 * settings.movementFrequency) continue;
    const a = nextEntities.find((e) => e.instanceId === pair.aId);
    const b = nextEntities.find((e) => e.instanceId === pair.bId);
    if (!a || !b) continue;
    const charA = charactersById.get(a.characterId);
    const charB = charactersById.get(b.characterId);
    if (!charA || !charB) continue;

    a.facing = b.x >= a.x ? 1 : -1;
    b.facing = a.x >= b.x ? 1 : -1;
    a.interactionPartnerId = b.instanceId;
    b.interactionPartnerId = a.instanceId;
    a.activeEffect = charA.powerEffect;
    a.effectTimerMs = 1100;
    b.activeEffect = charB.powerEffect;
    b.effectTimerMs = 1100;
    enterBehaviorState(a, 'INTERACT_WITH_PET', charA, settings.animationSpeed, rng);
    enterBehaviorState(b, 'INTERACT_WITH_PET', charB, settings.animationSpeed, rng);
    triggeredTeamUps.push({ aId: a.instanceId, bId: b.instanceId, midX: pair.midX, midY: pair.midY });
  }

  return { entities: nextEntities, triggeredTeamUps, triggeredHaptics };
}

export function triggerPowerTap(
  entity: PetEntityState,
  character: CharacterManifest,
  animationSpeed: number,
  rng: RandomSource = Math.random,
): PetEntityState {
  const copy = { ...entity };
  enterBehaviorState(copy, 'POWER_POSE', character, animationSpeed, rng);
  return copy;
}

export function beginDrag(entity: PetEntityState, x: number, y: number): PetEntityState {
  return {
    ...entity,
    state: 'DRAGGED',
    x,
    y,
    vx: 0,
    vy: 0,
    attachedEdge: 'NONE',
    rotationDeg: 0,
  };
}

export function releaseThrow(
  entity: PetEntityState,
  vx: number,
  vy: number,
): PetEntityState {
  return {
    ...entity,
    state: Math.hypot(vx, vy) > 150 ? 'THROWN' : 'FALL',
    vx,
    vy,
    attachedEdge: 'NONE',
  };
}
