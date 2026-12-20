import type {
  BehaviorState,
  CharacterManifest,
  PetEntityState,
  ViewportBounds,
} from '../../types/shimeji';
import { computePlayableArea, PHYSICS_CONSTANTS } from './physics';
import type { PhysicsStepResult } from './physics';

export type RandomSource = () => number;

export function pickNextDurationMs(state: BehaviorState, rng: RandomSource): number {
  const jitter = (min: number, max: number) => min + (max - min) * rng();
  switch (state) {
    case 'IDLE': return jitter(1400, 3200);
    case 'WALK': return jitter(2200, 5200);
    case 'RUN': return jitter(1200, 2600);
    case 'CLIMB_WALL': return jitter(2500, 4800);
    case 'CLIMB_CEILING': return jitter(2200, 4400);
    case 'SIT': return jitter(2800, 5500);
    case 'WAVE': return jitter(1300, 2200);
    case 'POWER_POSE': return jitter(1400, 2100);
    case 'SLEEP': return jitter(4500, 8000);
    case 'INTERACT_WITH_PET': return jitter(1800, 2800);
    case 'FALL':
    case 'THROWN':
    case 'DRAGGED':
      return 10000;
  }
}

export function enterBehaviorState(
  entity: PetEntityState,
  nextState: BehaviorState,
  character: CharacterManifest,
  animationSpeed: number,
  rng: RandomSource,
): void {
  const speedScale = character.speedMultiplier * Math.max(0.5, Math.min(2.0, animationSpeed));
  entity.state = nextState;
  entity.stateElapsedMs = 0;
  entity.stateDurationMs = pickNextDurationMs(nextState, rng);

  if (nextState !== 'INTERACT_WITH_PET') {
    entity.interactionPartnerId = null;
  }

  switch (nextState) {
    case 'IDLE':
    case 'SIT':
    case 'WAVE':
    case 'SLEEP':
    case 'INTERACT_WITH_PET':
      entity.vx = 0;
      entity.vy = 0;
      break;

    case 'POWER_POSE':
      entity.vx = 0;
      entity.vy = 0;
      entity.activeEffect = character.powerEffect;
      entity.effectTimerMs = 1200;
      break;

    case 'WALK':
      entity.vx = entity.facing * PHYSICS_CONSTANTS.BASE_WALK_SPEED * speedScale;
      entity.vy = 0;
      break;

    case 'RUN':
      entity.vx = entity.facing * PHYSICS_CONSTANTS.BASE_RUN_SPEED * speedScale;
      entity.vy = 0;
      break;

    case 'CLIMB_WALL':
      entity.vx = 0;
      entity.vy = -PHYSICS_CONSTANTS.BASE_CLIMB_SPEED * speedScale;
      break;

    case 'CLIMB_CEILING':
      entity.vx = entity.facing * PHYSICS_CONSTANTS.BASE_WALK_SPEED * 0.85 * speedScale;
      entity.vy = 0;
      break;

    case 'FALL':
      entity.vx *= 0.4;
      entity.vy = 0;
      entity.attachedEdge = 'NONE';
      break;

    case 'DRAGGED':
    case 'THROWN':
      break;
  }
}

interface WeightedTransition {
  state: BehaviorState;
  weight: number;
}

function chooseWeighted(options: WeightedTransition[], rng: RandomSource): BehaviorState {
  const total = options.reduce((sum, o) => sum + o.weight, 0);
  let pick = rng() * total;
  for (const o of options) {
    pick -= o.weight;
    if (pick <= 0) return o.state;
  }
  return options[0].state;
}

/**
 * Evaluates autonomous transitions based on physics contacts, energy, wall affinity,
 * and configured movement frequency.
 */
export function updateBehaviorStateMachine(
  entity: PetEntityState,
  character: CharacterManifest,
  dtMs: number,
  stepResult: PhysicsStepResult,
  bounds: ViewportBounds,
  scale: number,
  animationSpeed: number,
  movementFrequency: number,
  rng: RandomSource = Math.random,
): void {
  entity.stateElapsedMs += dtMs;

  // Decay active power particle effect
  if (entity.effectTimerMs > 0) {
    entity.effectTimerMs = Math.max(0, entity.effectTimerMs - dtMs);
    if (entity.effectTimerMs === 0) entity.activeEffect = null;
  }

  // Energy drain / recovery
  if (entity.state === 'SLEEP' || entity.state === 'SIT') {
    entity.energy = Math.min(100, entity.energy + (dtMs / 1000) * 14);
  } else if (entity.state === 'RUN' || entity.state === 'CLIMB_WALL') {
    entity.energy = Math.max(0, entity.energy - (dtMs / 1000) * 5);
  } else if (entity.state === 'WALK') {
    entity.energy = Math.max(0, entity.energy - (dtMs / 1000) * 1.6);
  }

  if (entity.state === 'DRAGGED') return;

  // Physics-driven transitions take highest priority
  if (entity.state === 'FALL' || entity.state === 'THROWN') {
    if (stepResult.landedOnFloor && !stepResult.bouncedHard) {
      const next: BehaviorState = rng() < 0.35 ? 'SIT' : 'IDLE';
      enterBehaviorState(entity, next, character, animationSpeed, rng);
      return;
    }
    if (
      (stepResult.hitLeftWall || stepResult.hitRightWall) &&
      !stepResult.bouncedHard &&
      rng() < character.wallClimbAffinity
    ) {
      entity.facing = stepResult.hitLeftWall ? 1 : -1;
      entity.attachedEdge = stepResult.hitLeftWall ? 'LEFT_WALL' : 'RIGHT_WALL';
      enterBehaviorState(entity, 'CLIMB_WALL', character, animationSpeed, rng);
      return;
    }
    if (stepResult.hitCeiling && !stepResult.bouncedHard && rng() < character.wallClimbAffinity) {
      entity.attachedEdge = 'CEILING';
      enterBehaviorState(entity, 'CLIMB_CEILING', character, animationSpeed, rng);
      return;
    }
    return;
  }

  const area = computePlayableArea(bounds, scale);

  // Wall climbing edge transitions
  if (entity.state === 'CLIMB_WALL') {
    if (stepResult.hitCeiling) {
      entity.facing = entity.x <= area.minX + 2 ? 1 : -1;
      enterBehaviorState(entity, 'CLIMB_CEILING', character, animationSpeed, rng);
      return;
    }
    if (entity.stateElapsedMs >= entity.stateDurationMs) {
      enterBehaviorState(entity, rng() < 0.5 ? 'FALL' : 'CLIMB_WALL', character, animationSpeed, rng);
    }
    return;
  }

  // Ceiling crawling edge transitions
  if (entity.state === 'CLIMB_CEILING') {
    if (stepResult.hitLeftWall) entity.facing = 1;
    if (stepResult.hitRightWall) entity.facing = -1;
    entity.vx = entity.facing * Math.abs(entity.vx);
    if (entity.stateElapsedMs >= entity.stateDurationMs) {
      enterBehaviorState(entity, 'FALL', character, animationSpeed, rng);
    }
    return;
  }

  // Reverse direction or begin climbing when walking/running into a wall
  if ((entity.state === 'WALK' || entity.state === 'RUN') && (stepResult.hitLeftWall || stepResult.hitRightWall)) {
    if (rng() < character.wallClimbAffinity * movementFrequency) {
      entity.attachedEdge = stepResult.hitLeftWall ? 'LEFT_WALL' : 'RIGHT_WALL';
      enterBehaviorState(entity, 'CLIMB_WALL', character, animationSpeed, rng);
      return;
    }
    entity.facing = stepResult.hitLeftWall ? 1 : -1;
    entity.vx = entity.facing * Math.abs(entity.vx);
  }

  // Scheduled autonomous state switch when timer completes
  if (entity.stateElapsedMs >= entity.stateDurationMs) {
    if (entity.energy < 15 && entity.state !== 'SLEEP') {
      enterBehaviorState(entity, 'SLEEP', character, animationSpeed, rng);
      return;
    }

    const activeWeight = 1.5 * Math.max(0.2, Math.min(1.0, movementFrequency));
    const options: WeightedTransition[] = [
      { state: 'IDLE', weight: 1.6 },
      { state: 'WALK', weight: 2.2 * activeWeight },
      { state: 'RUN', weight: 1.1 * activeWeight },
      { state: 'SIT', weight: 1.2 },
      { state: 'WAVE', weight: 0.7 },
      { state: 'POWER_POSE', weight: 0.9 },
      { state: 'SLEEP', weight: entity.energy < 40 ? 1.5 : 0.25 },
    ];

    const chosen = chooseWeighted(options, rng);
    if (chosen === 'WALK' || chosen === 'RUN') {
      entity.facing = rng() < 0.5 ? 1 : -1;
    }
    enterBehaviorState(entity, chosen, character, animationSpeed, rng);
  }
}
