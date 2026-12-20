import assert from 'node:assert/strict';
import test from 'node:test';
import { STARTER_CHARACTERS } from '../src/data/starterPack';
import {
  beginDrag,
  createPetEntity,
  releaseThrow,
  tickPetEngine,
  triggerPowerTap,
} from '../src/engine/shimeji/petEngine';
import { stepPetPhysics } from '../src/engine/shimeji/physics';
import { detectPetCollisions } from '../src/engine/shimeji/collision';
import type { CharacterManifest, PetSettings, ViewportBounds } from '../src/types/shimeji';

const BOUNDS: ViewportBounds = {
  width: 390,
  height: 844,
  safeTop: 48,
  safeBottom: 34,
  safeLeft: 0,
  safeRight: 0,
  keyboardHeight: 0,
};

const SETTINGS: PetSettings = {
  scale: 1,
  opacity: 1,
  animationSpeed: 1,
  movementFrequency: 0.8,
  soundEnabled: false,
  hapticsEnabled: true,
  frozen: false,
  hideOnLandscapeVideo: true,
  hideOnLockScreen: true,
  fpsSaverMode: false,
};

const charMap = new Map<string, CharacterManifest>(
  STARTER_CHARACTERS.map((c) => [c.id, c]),
);

test('gravity pulls falling pet down and lands on safe floor', () => {
  const hero = STARTER_CHARACTERS[0];
  const pet = createPetEntity('p1', hero, BOUNDS, 1, 0);
  const startY = pet.y;
  let landed = false;

  for (let i = 0; i < 180; i++) {
    const res = stepPetPhysics(pet, 0.016, BOUNDS, 1, hero.weightFactor);
    if (res.landedOnFloor) landed = true;
  }

  assert.ok(pet.y > startY, 'Pet should fall downward under gravity');
  assert.equal(landed, true, 'Pet should land on floor boundary');
  assert.equal(pet.y, BOUNDS.height - BOUNDS.safeBottom - 64);
});

test('thrown pet bounces off right wall and damps velocity', () => {
  const hero = STARTER_CHARACTERS[1];
  const pet = releaseThrow(beginDrag(createPetEntity('p2', hero, BOUNDS, 1, 0), 320, 300), 900, -100);
  const res = stepPetPhysics(pet, 0.05, BOUNDS, 1, hero.weightFactor);

  assert.equal(res.hitRightWall, true);
  assert.equal(res.bouncedHard, true);
  assert.ok(pet.vx < 0, 'Horizontal velocity should reverse after wall bounce');
  assert.ok(Math.abs(pet.vx) < 900, 'Bounce damping should reduce speed');
});

test('keyboard height dynamically lifts playable floor', () => {
  const hero = STARTER_CHARACTERS[0];
  const pet = createPetEntity('p3', hero, BOUNDS, 1, 0);
  pet.state = 'IDLE';
  pet.y = 700;
  const kbBounds: ViewportBounds = { ...BOUNDS, keyboardHeight: 320 };
  stepPetPhysics(pet, 0.016, kbBounds, 1, hero.weightFactor);
  assert.ok(pet.y <= kbBounds.height - kbBounds.keyboardHeight - 64);
});

test('multi-pet collision detector finds close pets and skips sleeping pets', () => {
  const a = createPetEntity('a', STARTER_CHARACTERS[0], BOUNDS, 1, 0);
  const b = createPetEntity('b', STARTER_CHARACTERS[1], BOUNDS, 1, 1);
  a.state = 'IDLE';
  b.state = 'IDLE';
  a.x = 100;
  a.y = 400;
  b.x = 130;
  b.y = 402;

  const pairs = detectPetCollisions([a, b], 64);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].aId, 'a');
  assert.equal(pairs[0].bId, 'b');

  b.state = 'SLEEP';
  assert.equal(detectPetCollisions([a, b], 64).length, 0);
});

test('power tap activates character signature effect and POWER_POSE state', () => {
  const hero = STARTER_CHARACTERS[2]; // Thunder God
  const pet = createPetEntity('t1', hero, BOUNDS, 1, 0);
  const tapped = triggerPowerTap(pet, hero, 1);
  assert.equal(tapped.state, 'POWER_POSE');
  assert.equal(tapped.activeEffect, 'LIGHTNING_ARC');
  assert.ok(tapped.effectTimerMs > 0);
});

test('frozen setting halts tick simulation cleanly', () => {
  const hero = STARTER_CHARACTERS[0];
  const pet = createPetEntity('f1', hero, BOUNDS, 1, 0);
  const before = { ...pet };
  const result = tickPetEngine([pet], charMap, 16, BOUNDS, { ...SETTINGS, frozen: true });
  assert.equal(result.entities[0].x, before.x);
  assert.equal(result.entities[0].y, before.y);
});
