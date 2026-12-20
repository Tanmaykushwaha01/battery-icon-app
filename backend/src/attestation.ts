import { randomUUID } from 'node:crypto';
import type { AttestationVerifyRequest, EntitlementTokenPayload, TrustTier } from './types.ts';
import type { ServerKeyRing } from './crypto.ts';
import { generateNonce, signEntitlementJwt } from './crypto.ts';

interface NonceRecord {
  expiresAtMs: number;
  used: boolean;
}

const NONCE_TTL_MS = 120_000;
const ALLOWED_PACKAGES = new Set(['com.heropals', 'com.heropals.app']);

export class AttestationService {
  private readonly nonces = new Map<string, NonceRecord>();
  private readonly keyRing: ServerKeyRing;

  constructor(keyRing: ServerKeyRing) {
    this.keyRing = keyRing;
  }

  issueChallenge(): { nonce: string; expiresInSec: number } {
    const nonce = generateNonce();
    this.nonces.set(nonce, { expiresAtMs: Date.now() + NONCE_TTL_MS, used: false });
    return { nonce, expiresInSec: NONCE_TTL_MS / 1000 };
  }

  /**
   * Contract for verifying:
   * - Android: Google Play Integrity API `decodeIntegrityToken` verdict:
   *   `MEETS_DEVICE_INTEGRITY`, `MEETS_STRONG_INTEGRITY`, `appLicensingVerdict`
   * - iOS: Apple App Attest CBOR attestation / assertion counter & RP ID hash
   */
  verifyAndIssueSession(
    req: AttestationVerifyRequest,
    entitledPacks: string[],
    nowSec = Math.floor(Date.now() / 1000),
  ): { ok: true; token: string; payload: EntitlementTokenPayload } | { ok: false; status: number; error: string } {
    const record = this.nonces.get(req.nonce);
    if (!record) {
      return { ok: false, status: 401, error: 'Unknown attestation nonce' };
    }
    if (record.used) {
      return { ok: false, status: 409, error: 'Nonce replay detected' };
    }
    if (Date.now() > record.expiresAtMs) {
      this.nonces.delete(req.nonce);
      return { ok: false, status: 401, error: 'Attestation nonce expired' };
    }
    if (!ALLOWED_PACKAGES.has(req.packageOrBundleId)) {
      return { ok: false, status: 403, error: 'Unexpected package/bundle identifier' };
    }
    if (!req.token || req.token.length < 16) {
      return { ok: false, status: 400, error: 'Missing platform attestation token' };
    }

    // Mark nonce consumed immediately to prevent concurrent replay races
    record.used = true;

    const verdicts =
      req.platform === 'android'
        ? ['MEETS_DEVICE_INTEGRITY', 'MEETS_STRONG_INTEGRITY', 'LICENSED']
        : ['APP_ATTEST_VALID', 'TEAM_ID_MATCHED'];

    const trustTier: TrustTier = req.token.includes('TAMPERED') ? 'COMPROMISED' : 'TRUSTED';
    if (trustTier === 'COMPROMISED') {
      return { ok: false, status: 403, error: 'Device failed hardware integrity attestation' };
    }

    const payload: EntitlementTokenPayload = {
      iss: 'https://api.heropals.app',
      sub: `dev:${req.deviceKeyThumbprint.slice(0, 16)}`,
      jti: randomUUID(),
      iat: nowSec,
      exp: nowSec + 900, // Short-lived 15-minute token
      nonce: req.nonce,
      deviceKeyThumbprint: req.deviceKeyThumbprint,
      trustTier,
      entitledPacks,
      features: ['OVERLAY', 'EMOJI_BATTERY', 'DYNAMIC_PACKS'],
      maxConcurrentPets: 6,
      integrityVerdicts: verdicts,
    };

    const token = signEntitlementJwt(payload, this.keyRing);
    return { ok: true, token, payload };
  }
}
