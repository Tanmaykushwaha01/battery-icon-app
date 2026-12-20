import type { EntitlementTokenPayload, VerifiedEntitlementSession } from '../types/security';
import { base64ToBytes, base64ToUtf8 } from './keyManager';

const TRUSTED_ISSUER = 'https://api.heropals.app';
const CLOCK_SKEW_TOLERANCE_SEC = 30;
const seenTokenIds = new Set<string>();

export interface TokenVerifyOptions {
  expectedNonce?: string;
  expectedDeviceKeyThumbprint?: string;
  nowSec?: number;
  allowReplayForTest?: boolean;
  /**
   * Optional Ed25519 public key (SPKI base64) for WebCrypto signature verification.
   * In production, this is pinned and rotated via signed Remote Config.
   */
  publicKeySpkiBase64?: string;
  /** Optional custom verifier callback for native/Node crypto backends. */
  verifySignature?: (signingInput: string, signatureBytes: Uint8Array) => Promise<boolean>;
}

export type VerifyEntitlementResult =
  | { ok: true; session: VerifiedEntitlementSession }
  | { ok: false; reason: string };

/**
 * Zero-Trust entitlement JWT verifier:
 * - Enforces EdDSA (Ed25519) algorithm header (prevents `alg: none` & HS256 confusion)
 * - Verifies issuer, expiry, issued-at clock skew, anti-replay `jti`
 * - Binds token to server challenge `nonce` and hardware `deviceKeyThumbprint`
 * - Never trusts a local boolean `isPremium` flag
 */
export async function verifyEntitlementToken(
  rawToken: string,
  options: TokenVerifyOptions = {},
): Promise<VerifyEntitlementResult> {
  const parts = rawToken.split('.');
  if (parts.length !== 3) {
    return { ok: false, reason: 'Malformed entitlement token structure' };
  }

  let header: { alg?: string; typ?: string; kid?: string };
  let payload: EntitlementTokenPayload;
  try {
    header = JSON.parse(base64UrlDecode(parts[0])) as typeof header;
    payload = JSON.parse(base64UrlDecode(parts[1])) as EntitlementTokenPayload;
  } catch {
    return { ok: false, reason: 'Invalid base64url JSON in entitlement token' };
  }

  // Strictly reject alg:none or symmetric algorithm confusion attacks
  if (header.alg !== 'EdDSA') {
    return { ok: false, reason: `Rejected disallowed token alg: ${String(header.alg)}` };
  }

  const signingInput = `${parts[0]}.${parts[1]}`;
  const sigBytes = base64ToBytes(parts[2]);

  if (options.verifySignature) {
    const validSig = await options.verifySignature(signingInput, sigBytes);
    if (!validSig) {
      return { ok: false, reason: 'Entitlement token signature verification failed' };
    }
  } else if (options.publicKeySpkiBase64 && globalThis.crypto?.subtle) {
    try {
      const keyBytes = base64ToBytes(options.publicKeySpkiBase64);
      const cryptoKey = await globalThis.crypto.subtle.importKey(
        'spki',
        keyBytes as BufferSource,
        { name: 'Ed25519' },
        false,
        ['verify'],
      );
      const ok = await globalThis.crypto.subtle.verify(
        { name: 'Ed25519' },
        cryptoKey,
        sigBytes as BufferSource,
        new TextEncoder().encode(signingInput),
      );
      if (!ok) {
        return { ok: false, reason: 'Ed25519 signature invalid' };
      }
    } catch (err) {
      return { ok: false, reason: `Ed25519 verify error: ${(err as Error).message}` };
    }
  } else {
    return { ok: false, reason: 'No cryptographic verifier configured for entitlement token' };
  }

  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  if (payload.iss !== TRUSTED_ISSUER) {
    return { ok: false, reason: 'Untrusted token issuer' };
  }
  if (typeof payload.exp !== 'number' || nowSec > payload.exp + CLOCK_SKEW_TOLERANCE_SEC) {
    return { ok: false, reason: 'Entitlement token expired' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + CLOCK_SKEW_TOLERANCE_SEC) {
    return { ok: false, reason: 'Token issued in the future (clock tampering)' };
  }
  if (options.expectedNonce && payload.nonce !== options.expectedNonce) {
    return { ok: false, reason: 'Nonce mismatch — possible replay attack' };
  }
  if (
    options.expectedDeviceKeyThumbprint &&
    payload.deviceKeyThumbprint !== options.expectedDeviceKeyThumbprint
  ) {
    return { ok: false, reason: 'Token not bound to this hardware device key' };
  }
  if (!payload.jti) {
    return { ok: false, reason: 'Missing anti-replay token ID (jti)' };
  }
  if (!options.allowReplayForTest && seenTokenIds.has(payload.jti)) {
    return { ok: false, reason: 'Token replay detected (duplicate jti)' };
  }

  seenTokenIds.add(payload.jti);
  // Keep replay cache bounded
  if (seenTokenIds.size > 200) {
    const oldest = seenTokenIds.values().next().value;
    if (oldest) seenTokenIds.delete(oldest);
  }

  return {
    ok: true,
    session: {
      rawToken,
      payload,
      verifiedAt: nowSec * 1000,
      expiresAt: payload.exp * 1000,
    },
  };
}

export function clearReplayCache(): void {
  seenTokenIds.clear();
}

export function hasPackEntitlement(
  session: VerifiedEntitlementSession | null,
  packId: string,
  nowMs = Date.now(),
): boolean {
  if (!session) return false;
  if (nowMs > session.expiresAt) return false;
  if (session.payload.trustTier === 'COMPROMISED') return false;
  return session.payload.entitledPacks.includes(packId) || session.payload.entitledPacks.includes('*');
}

function base64UrlDecode(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return base64ToUtf8(padded);
}
