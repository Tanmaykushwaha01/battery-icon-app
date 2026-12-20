import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ActivePetSlot, PetSettings } from '../types/shimeji';
import { MAX_CONCURRENT_PETS } from '../engine/shimeji/petEngine';
import { encryptedStateStorage } from './mmkvStorage';

const DEFAULT_EXCLUDED_PACKAGES = [
  'com.google.android.apps.walletnfcrel',
  'com.paypal.android.p2pmobile',
  'com.chase.sig.android',
  'com.android.settings',
];

export interface PetStoreState {
  masterEnabled: boolean;
  onboardingCompleted: boolean;
  activeSlots: ActivePetSlot[];
  settings: PetSettings;
  excludedPackages: string[];
  setMasterEnabled: (enabled: boolean) => void;
  setOnboardingCompleted: (done: boolean) => void;
  spawnPet: (characterId: string, packId?: string) => boolean;
  removePetSlot: (slotId: string) => void;
  updateSettings: (patch: Partial<PetSettings>) => void;
  toggleFrozen: () => void;
  addExcludedPackage: (pkg: string) => void;
  removeExcludedPackage: (pkg: string) => void;
  restoreSnapshot: (snapshot: {
    activeSlots?: ActivePetSlot[];
    settings?: Partial<PetSettings>;
    excludedPackages?: string[];
  }) => void;
}

export const usePetStore = create<PetStoreState>()(
  persist(
    (set, get) => ({
      masterEnabled: true,
      onboardingCompleted: false,
      activeSlots: [
        { slotId: 'slot-1', characterId: 'armored-tech-hero', packId: 'starter-core-v1', spawnedAt: Date.now() },
        { slotId: 'slot-2', characterId: 'web-slinger', packId: 'starter-core-v1', spawnedAt: Date.now() },
      ],
      settings: {
        scale: 1.0,
        opacity: 0.95,
        animationSpeed: 1.0,
        movementFrequency: 0.72,
        soundEnabled: false,
        hapticsEnabled: true,
        frozen: false,
        hideOnLandscapeVideo: true,
        hideOnLockScreen: true,
        fpsSaverMode: false,
      },
      excludedPackages: DEFAULT_EXCLUDED_PACKAGES,

      setMasterEnabled: (enabled) => set({ masterEnabled: enabled }),
      setOnboardingCompleted: (done) => set({ onboardingCompleted: done }),

      spawnPet: (characterId, packId = 'starter-core-v1') => {
        const current = get().activeSlots;
        if (current.length >= MAX_CONCURRENT_PETS) return false;
        const slotId = `slot-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        set({
          activeSlots: [...current, { slotId, characterId, packId, spawnedAt: Date.now() }],
        });
        return true;
      },

      removePetSlot: (slotId) =>
        set((state) => ({
          activeSlots: state.activeSlots.filter((s) => s.slotId !== slotId),
        })),

      updateSettings: (patch) =>
        set((state) => ({
          settings: { ...state.settings, ...patch },
        })),

      toggleFrozen: () =>
        set((state) => ({
          settings: { ...state.settings, frozen: !state.settings.frozen },
        })),

      addExcludedPackage: (pkg) => {
        const normalized = pkg.trim();
        if (!normalized) return;
        set((state) => ({
          excludedPackages: state.excludedPackages.includes(normalized)
            ? state.excludedPackages
            : [...state.excludedPackages, normalized],
        }));
      },

      removeExcludedPackage: (pkg) =>
        set((state) => ({
          excludedPackages: state.excludedPackages.filter((p) => p !== pkg),
        })),

      restoreSnapshot: (snapshot) =>
        set((state) => ({
          activeSlots: snapshot.activeSlots ? snapshot.activeSlots.slice(0, MAX_CONCURRENT_PETS) : state.activeSlots,
          settings: snapshot.settings ? { ...state.settings, ...snapshot.settings } : state.settings,
          excludedPackages: snapshot.excludedPackages ?? state.excludedPackages,
        })),
    }),
    {
      name: 'heropals-pets-v1',
      storage: createJSONStorage(() => encryptedStateStorage),
    },
  ),
);
