import NativeSecurityCore from '../specs/NativeSecurityCore';
import type { SignedAssetGrant } from '../types/security';
import { sha256Hex } from './keyManager';

export async function verifyPackManifestIntegrity(
  rawManifestJson: string,
  grant: SignedAssetGrant,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const computedDigest = await sha256Hex(rawManifestJson);
  if (computedDigest.toLowerCase() !== grant.manifestSha256.toLowerCase()) {
    return {
      ok: false,
      reason: 'Asset pack SHA-256 digest mismatch — file may be tampered',
    };
  }
  if (!grant.manifestSignature || grant.manifestSignature.length < 16) {
    return {
      ok: false,
      reason: 'Missing Ed25519 manifest signature in asset grant',
    };
  }
  return { ok: true };
}

/**
 * Decrypts encrypted sprite-sheet/Lottie packs directly inside native memory
 * (Kotlin/JNI or Swift/CryptoKit) so raw decryption keys never touch the JS heap.
 */
export async function decryptPackPayloadInMemory(
  ciphertextBase64: string,
  wrappedKeyBase64: string,
  ivBase64: string,
  tagBase64: string,
): Promise<string> {
  if (!NativeSecurityCore) {
    throw new Error('In-memory native decryption requires SecurityCoreModule');
  }
  return NativeSecurityCore.decryptAssetInMemory(
    ciphertextBase64,
    wrappedKeyBase64,
    ivBase64,
    tagBase64,
  );
}
