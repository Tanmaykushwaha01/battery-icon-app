import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CharacterManifest, CharacterPackManifest } from '../types/shimeji';
import { BUILT_IN_STARTER_PACK } from '../data/starterPack';
import { encryptedStateStorage } from './mmkvStorage';

export interface PackStoreState {
  installedPacks: CharacterPackManifest[];
  downloadingPackIds: string[];
  getAllCharacters: () => CharacterManifest[];
  installVerifiedPack: (pack: CharacterPackManifest) => void;
  setDownloading: (packId: string, active: boolean) => void;
}

export const usePackStore = create<PackStoreState>()(
  persist(
    (set, get) => ({
      installedPacks: [BUILT_IN_STARTER_PACK],
      downloadingPackIds: [],

      getAllCharacters: () => {
        const seen = new Set<string>();
        const out: CharacterManifest[] = [];
        for (const pack of get().installedPacks) {
          for (const ch of pack.characters) {
            if (!seen.has(ch.id)) {
              seen.add(ch.id);
              out.push(ch);
            }
          }
        }
        return out;
      },

      installVerifiedPack: (pack) =>
        set((state) => ({
          installedPacks: [
            ...state.installedPacks.filter((p) => p.packId !== pack.packId),
            pack,
          ],
          downloadingPackIds: state.downloadingPackIds.filter((id) => id !== pack.packId),
        })),

      setDownloading: (packId, active) =>
        set((state) => ({
          downloadingPackIds: active
            ? Array.from(new Set([...state.downloadingPackIds, packId]))
            : state.downloadingPackIds.filter((id) => id !== packId),
        })),
    }),
    {
      name: 'heropals-packs-v1',
      storage: createJSONStorage(() => encryptedStateStorage),
    },
  ),
);
