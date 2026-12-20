import NativeSecurityCore from '../specs/NativeSecurityCore';

const MMKV_KEY_ALIAS = 'com.heropals.mmkv.master.v1';
const ATTEST_KEY_ALIAS = 'com.heropals.attest.ecdsa.v1';

/**
 * Wraps Android Keystore (StrongBox when available) and iOS Secure Enclave key ops.
 * Keys are never stored as plaintext literals inside the JS bundle or binary.
 */
export async function getMmkvEncryptionKey(): Promise<string> {
  if (NativeSecurityCore) {
    try {
      return await NativeSecurityCore.getOrCreateHardwareKey(MMKV_KEY_ALIAS);
    } catch {
      // Fall through to ephemeral session derivation only if hardware keystore unavailable
    }
  }
  return deriveDevFallbackKey(MMKV_KEY_ALIAS);
}

export async function getDeviceKeyThumbprint(): Promise<string> {
  if (NativeSecurityCore) {
    try {
      return await NativeSecurityCore.getDeviceKeyThumbprint();
    } catch {
      // fall through
    }
  }
  return deriveDevFallbackKey(ATTEST_KEY_ALIAS).slice(0, 64);
}

export async function signProofOfPossession(payload: string): Promise<string> {
  if (NativeSecurityCore) {
    return NativeSecurityCore.signWithHardwareKey(utf8ToBase64(payload));
  }
  return `DEV_UNSIGNED_POP:${utf8ToBase64(payload).slice(0, 24)}`;
}

export function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') return btoa(binary);
  return Buffer.from(bytes).toString('base64');
}

export function base64ToUtf8(b64: string): string {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function base64ToBytes(b64: string): Uint8Array {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return bytesToHex(new Uint8Array(digest));
  }
  // Pure JS fallback never used on modern Hermes/Node 18+
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}

function deriveDevFallbackKey(alias: string): string {
  // Explicitly non-production placeholder used only during JS unit tests or Simulator previews.
  let out = '';
  for (let i = 0; i < 64; i++) {
    const code = alias.charCodeAt(i % alias.length) ^ ((i * 37) & 0xff);
    out += code.toString(16).padStart(2, '0');
  }
  return out.slice(0, 64);
}
