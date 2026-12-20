import type { PetEntityState, ViewportBounds } from '../../types/shimeji';

export const PHYSICS_CONSTANTS = {
  BASE_PET_SIZE: 64,
  GRAVITY_PX_S2: 1450,
  TERMINAL_VELOCITY_PX_S: 1200,
  BOUNCE_DAMPING: 0.52,
  FLOOR_FRICTION: 0.84,
  WALL_SNAP_THRESHOLD: 6,
  CEILING_SNAP_THRESHOLD: 6,
  BASE_WALK_SPEED: 78,
  BASE_RUN_SPEED: 165,
  BASE_CLIMB_SPEED: 64,
  MIN_THROW_SPEED: 120,
} as const;

export interface PlayableArea {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  petSize: number;
}

export function computePlayableArea(
  bounds: ViewportBounds,
  scale: number,
): PlayableArea {
  const petSize = PHYSICS_CONSTANTS.BASE_PET_SIZE * Math.max(0.5, Math.min(2.0, scale));
  const minX = bounds.safeLeft;
  const maxX = Math.max(minX, bounds.width - bounds.safeRight - petSize);
  const minY = bounds.safeTop;
  const effectiveBottom = Math.max(bounds.safeBottom, bounds.keyboardHeight);
  const maxY = Math.max(minY, bounds.height - effectiveBottom - petSize);
  return { minX, maxX, minY, maxY, petSize };
}

export interface PhysicsStepResult {
  landedOnFloor: boolean;
  hitLeftWall: boolean;
  hitRightWall: boolean;
  hitCeiling: boolean;
  bouncedHard: boolean;
}

/**
 * Steps position and velocity using fixed/clamped delta-time physics.
 * Handles gravity, terminal velocity, bounce damping, friction, and safe-area/edge snapping.
 */
export function stepPetPhysics(
  entity: PetEntityState,
  dtSec: number,
  bounds: ViewportBounds,
  scale: number,
  weightFactor: number,
): PhysicsStepResult {
  const clampedDt = Math.min(0.05, Math.max(0, dtSec));
  const area = computePlayableArea(bounds, scale);
  const result: PhysicsStepResult = {
    landedOnFloor: false,
    hitLeftWall: false,
    hitRightWall: false,
    hitCeiling: false,
    bouncedHard: false,
  };

  if (entity.state === 'DRAGGED') {
    entity.x = clamp(entity.x, area.minX, area.maxX);
    entity.y = clamp(entity.y, area.minY, area.maxY);
    entity.attachedEdge = 'NONE';
    return result;
  }

  const gravity = PHYSICS_CONSTANTS.GRAVITY_PX_S2 * Math.max(0.6, Math.min(1.5, weightFactor));

  // Airborne states apply gravity
  if (entity.state === 'FALL' || entity.state === 'THROWN') {
    entity.vy = Math.min(
      PHYSICS_CONSTANTS.TERMINAL_VELOCITY_PX_S,
      entity.vy + gravity * clampedDt,
    );
    entity.x += entity.vx * clampedDt;
    entity.y += entity.vy * clampedDt;
    entity.rotationDeg = clamp(entity.vx * 0.04, -28, 28);
    entity.attachedEdge = 'NONE';

    // Wall collisions
    if (entity.x <= area.minX) {
      entity.x = area.minX;
      result.hitLeftWall = true;
      if (Math.abs(entity.vx) > PHYSICS_CONSTANTS.MIN_THROW_SPEED) {
        entity.vx = -entity.vx * PHYSICS_CONSTANTS.BOUNCE_DAMPING;
        entity.facing = 1;
        result.bouncedHard = true;
      } else {
        entity.vx = 0;
        entity.attachedEdge = 'LEFT_WALL';
      }
    } else if (entity.x >= area.maxX) {
      entity.x = area.maxX;
      result.hitRightWall = true;
      if (Math.abs(entity.vx) > PHYSICS_CONSTANTS.MIN_THROW_SPEED) {
        entity.vx = -entity.vx * PHYSICS_CONSTANTS.BOUNCE_DAMPING;
        entity.facing = -1;
        result.bouncedHard = true;
      } else {
        entity.vx = 0;
        entity.attachedEdge = 'RIGHT_WALL';
      }
    }

    // Ceiling collision
    if (entity.y <= area.minY) {
      entity.y = area.minY;
      result.hitCeiling = true;
      if (entity.vy < -PHYSICS_CONSTANTS.MIN_THROW_SPEED) {
        entity.vy = -entity.vy * PHYSICS_CONSTANTS.BOUNCE_DAMPING;
        result.bouncedHard = true;
      } else {
        entity.vy = 0;
        entity.attachedEdge = 'CEILING';
      }
    }

    // Floor collision
    if (entity.y >= area.maxY) {
      entity.y = area.maxY;
      result.landedOnFloor = true;
      if (entity.state === 'THROWN' && Math.abs(entity.vy) > 220) {
        entity.vy = -entity.vy * PHYSICS_CONSTANTS.BOUNCE_DAMPING;
        entity.vx *= PHYSICS_CONSTANTS.FLOOR_FRICTION;
        result.bouncedHard = true;
      } else {
        entity.vy = 0;
        entity.vx *= PHYSICS_CONSTANTS.FLOOR_FRICTION;
        if (Math.abs(entity.vx) < 12) entity.vx = 0;
        entity.rotationDeg = 0;
        entity.attachedEdge = 'FLOOR';
      }
    }
    return result;
  }

  // Grounded / climbing / ceiling movement
  entity.x += entity.vx * clampedDt;
  entity.y += entity.vy * clampedDt;
  entity.rotationDeg = 0;

  if (entity.state === 'CLIMB_WALL') {
    if (entity.x <= area.minX + PHYSICS_CONSTANTS.WALL_SNAP_THRESHOLD) {
      entity.x = area.minX;
      entity.attachedEdge = 'LEFT_WALL';
      result.hitLeftWall = true;
    } else if (entity.x >= area.maxX - PHYSICS_CONSTANTS.WALL_SNAP_THRESHOLD) {
      entity.x = area.maxX;
      entity.attachedEdge = 'RIGHT_WALL';
      result.hitRightWall = true;
    }
    if (entity.y <= area.minY + PHYSICS_CONSTANTS.CEILING_SNAP_THRESHOLD) {
      entity.y = area.minY;
      result.hitCeiling = true;
    }
    if (entity.y >= area.maxY) {
      entity.y = area.maxY;
      result.landedOnFloor = true;
    }
    return result;
  }

  if (entity.state === 'CLIMB_CEILING') {
    entity.y = area.minY;
    entity.attachedEdge = 'CEILING';
    if (entity.x <= area.minX) {
      entity.x = area.minX;
      result.hitLeftWall = true;
    } else if (entity.x >= area.maxX) {
      entity.x = area.maxX;
      result.hitRightWall = true;
    }
    return result;
  }

  // Default: snap to floor when viewport shrinks/keyboard opens
  entity.x = clamp(entity.x, area.minX, area.maxX);
  if (entity.y < area.maxY - 2) {
    entity.state = 'FALL';
    entity.attachedEdge = 'NONE';
  } else {
    entity.y = area.maxY;
    entity.attachedEdge = 'FLOOR';
  }

  if (entity.x <= area.minX) result.hitLeftWall = true;
  if (entity.x >= area.maxX) result.hitRightWall = true;

  return result;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
