/**
 * Core Shimeji superhero & pet type contracts.
 * Original/parody archetypes only — no trademarked names hardcoded.
 */

export type BehaviorState =
  | 'IDLE'
  | 'WALK'
  | 'RUN'
  | 'CLIMB_WALL'
  | 'CLIMB_CEILING'
  | 'FALL'
  | 'SIT'
  | 'WAVE'
  | 'POWER_POSE'
  | 'DRAGGED'
  | 'THROWN'
  | 'SLEEP'
  | 'INTERACT_WITH_PET';

export type CharacterCategory =
  | 'TECH_MYSTIC'
  | 'DARK_COSMIC'
  | 'MUTANT'
  | 'CLASSIC_PET';

export type PowerEffectType =
  | 'REPULSOR_BLAST'
  | 'WEB_SHOT'
  | 'LIGHTNING_ARC'
  | 'BAT_SWARM'
  | 'SOLAR_BEAM'
  | 'SPEED_TRAIL'
  | 'CLAW_SLASH'
  | 'TELEKINETIC_PULSE'
  | 'MAGNETIC_RING'
  | 'HEART_SPARKLE';

export type HapticPattern =
  | 'light_tap'
  | 'double_pulse'
  | 'heavy_impact'
  | 'thunder_rumble'
  | 'claw_snap'
  | 'none';

export interface SpriteAnimationSpec {
  readonly row: number;
  readonly frameCount: number;
  readonly fps: number;
  readonly loop: boolean;
}

export interface CharacterPalette {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly glow: string;
}

export interface CharacterManifest {
  readonly id: string;
  readonly codename: string;
  readonly displayName: string;
  readonly archetypeHint: string;
  readonly category: CharacterCategory;
  readonly version: string;
  readonly emojiGlyph: string;
  readonly palette: CharacterPalette;
  readonly powerEffect: PowerEffectType;
  readonly hapticPattern: HapticPattern;
  readonly isStarter: boolean;
  readonly isPremium: boolean;
  readonly weightFactor: number; // Affects gravity/throw physics (0.6 - 1.5)
  readonly speedMultiplier: number; // Base movement speed multiplier
  readonly wallClimbAffinity: number; // 0.0 - 1.0 probability weight
  readonly spriteSheet?: {
    readonly width: number;
    readonly height: number;
    readonly cellWidth: number;
    readonly cellHeight: number;
    readonly animations: Partial<Record<BehaviorState, SpriteAnimationSpec>>;
  };
}

export interface CharacterPackManifest {
  readonly schemaVersion: '1.0.0';
  readonly packId: string;
  readonly title: string;
  readonly author: string;
  readonly version: string;
  readonly minAppVersion: string;
  readonly signatureAlg: 'Ed25519';
  readonly signature: string; // Base64 signature over canonical payload
  readonly encryption: {
    readonly algorithm: 'AES-256-GCM' | 'NONE';
    readonly ivBase64?: string;
    readonly tagBase64?: string;
    readonly keyId?: string;
  };
  readonly sha256: string;
  readonly characters: ReadonlyArray<CharacterManifest>;
}

export interface PetSettings {
  scale: number; // 0.5 - 2.0
  opacity: number; // 0.3 - 1.0
  animationSpeed: number; // 0.5 - 2.0
  movementFrequency: number; // 0.2 - 1.0
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  frozen: boolean;
  hideOnLandscapeVideo: boolean;
  hideOnLockScreen: boolean;
  fpsSaverMode: boolean;
}

export interface ActivePetSlot {
  slotId: string;
  characterId: string;
  packId: string;
  spawnedAt: number;
  customLabel?: string;
}

export interface ViewportBounds {
  width: number;
  height: number;
  safeTop: number;
  safeBottom: number;
  safeLeft: number;
  safeRight: number;
  keyboardHeight: number;
}

export interface PetEntityState {
  instanceId: string;
  characterId: string;
  state: BehaviorState;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  stateElapsedMs: number;
  stateDurationMs: number;
  attachedEdge: 'NONE' | 'FLOOR' | 'LEFT_WALL' | 'RIGHT_WALL' | 'CEILING';
  energy: number; // 0 - 100 (low triggers SLEEP)
  activeEffect: PowerEffectType | null;
  effectTimerMs: number;
  interactionPartnerId: string | null;
  rotationDeg: number;
}

export interface CollisionPair {
  aId: string;
  bId: string;
  distance: number;
  midX: number;
  midY: number;
}
