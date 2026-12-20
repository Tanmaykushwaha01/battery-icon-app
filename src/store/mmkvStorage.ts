import type { StateStorage } from 'zustand/middleware';
import { getMmkvEncryptionKey } from '../security/keyManager';

interface KeyValueDriver {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  delete(key: string): void;
}

class MemoryDriver implements KeyValueDriver {
  private map = new Map<string, string>();
  getString(key: string): string | undefined {
    return this.map.get(key);
  }
  set(key: string, value: string): void {
    this.map.set(key, value);
  }
  delete(key: string): void {
    this.map.delete(key);
  }
}

let activeDriver: KeyValueDriver = new MemoryDriver();
let initialized = false;

/**
 * Initializes encrypted `react-native-mmkv` using a key retrieved from
 * Android Keystore (StrongBox) / iOS Secure Enclave.
 */
export async function initializeEncryptedStorage(): Promise<boolean> {
  if (initialized) return true;
  try {
    const encryptionKey = await getMmkvEncryptionKey();
    // Dynamically load react-native-mmkv so unit tests in Node don't crash
    const mmkvMod = require('react-native-mmkv') as {
      MMKV: new (opts: { id: string; encryptionKey: string }) => KeyValueDriver;
    };
    activeDriver = new mmkvMod.MMKV({
      id: 'heropals-secure-vault',
      encryptionKey,
    });
    initialized = true;
    return true;
  } catch {
    activeDriver = new MemoryDriver();
    initialized = true;
    return false;
  }
}

export const encryptedStateStorage: StateStorage = {
  getItem: (name: string) => activeDriver.getString(name) ?? null,
  setItem: (name: string, value: string) => activeDriver.set(name, value),
  removeItem: (name: string) => activeDriver.delete(name),
};
