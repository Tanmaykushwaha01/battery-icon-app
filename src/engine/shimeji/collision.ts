import type { CollisionPair, PetEntityState } from '../../types/shimeji';

const INTERACTION_COOLDOWN_STATES = new Set([
  'DRAGGED',
  'THROWN',
  'FALL',
  'SLEEP',
  'INTERACT_WITH_PET',
]);

/**
 * Detects pairwise proximity collisions between 1–6 active pets so they can
 * trigger team-up or playful interactions.
 */
export function detectPetCollisions(
  entities: ReadonlyArray<PetEntityState>,
  petSize: number,
  thresholdRatio = 0.92,
): CollisionPair[] {
  const pairs: CollisionPair[] = [];
  const threshold = petSize * thresholdRatio;

  for (let i = 0; i < entities.length; i++) {
    const a = entities[i];
    if (INTERACTION_COOLDOWN_STATES.has(a.state)) continue;
    for (let j = i + 1; j < entities.length; j++) {
      const b = entities[j];
      if (INTERACTION_COOLDOWN_STATES.has(b.state)) continue;

      const ax = a.x + petSize * 0.5;
      const ay = a.y + petSize * 0.5;
      const bx = b.x + petSize * 0.5;
      const by = b.y + petSize * 0.5;
      const dx = bx - ax;
      const dy = by - ay;
      const distance = Math.hypot(dx, dy);

      if (distance <= threshold) {
        pairs.push({
          aId: a.instanceId,
          bId: b.instanceId,
          distance,
          midX: (ax + bx) * 0.5,
          midY: (ay + by) * 0.5,
        });
      }
    }
  }
  return pairs;
}
