import { randomBytes } from 'node:crypto';
import type { AssetSignRequest } from './types.ts';
import type { ServerKeyRing } from './crypto.ts';
import { hmacBase64Url, sha256Hex, signEd25519String, verifyEntitlementJwt } from './crypto.ts';

const CDN_BASE = 'https://cdn.heropals.app/packs';
const URL_TTL_SEC = 180; // 3-minute short-lived signed URL

export function signAssetDownloadGrant(
  req: AssetSignRequest,
  keyRing: ServerKeyRing,
  nowSec = Math.floor(Date.now() / 1000),
) {
  const verified = verifyEntitlementJwt(req.entitlementToken, keyRing, nowSec);
  if (!verified.ok) {
    return { ok: false as const, status: 401, error: `Entitlement rejected: ${verified.reason}` };
  }
  const { payload } = verified;
  if (payload.deviceKeyThumbprint !== req.deviceKeyThumbprint) {
    return { ok: false as const, status: 403, error: 'Entitlement token bound to another device' };
  }
  if (payload.trustTier === 'COMPROMISED' || payload.trustTier === 'DEGRADED') {
    return { ok: false as const, status: 403, error: `Device trust tier ${payload.trustTier} denied premium CDN access` };
  }
  const allowed =
    payload.entitledPacks.includes(req.packId) || payload.entitledPacks.includes('*');
  if (!allowed) {
    return { ok: false as const, status: 403, error: `Device not entitled to pack ${req.packId}` };
  }

  const expiresAt = nowSec + URL_TTL_SEC;
  const resourcePath = `${req.packId}/${req.version}/pack.enc`;
  const sig = hmacBase64Url(`${resourcePath}|${expiresAt}|${req.deviceKeyThumbprint}`, keyRing.cdnSigningSecret);
  const downloadUrl = `${CDN_BASE}/${resourcePath}?exp=${expiresAt}&sig=${sig}`;

  // Ephemeral AES-256 content key (in production wrapped with device ECDH/RSA-OAEP public key)
  const ephemeralKey = randomBytes(32).toString('base64');
  const manifestSha256 = sha256Hex(`${req.packId}@${req.version}`);
  const manifestSignature = signEd25519String(`${req.packId}|${req.version}|${manifestSha256}`, keyRing);

  return {
    ok: true as const,
    grant: {
      packId: req.packId,
      version: req.version,
      downloadUrl,
      expiresAt,
      wrappedKeyBase64: ephemeralKey,
      keyId: keyRing.kid,
      manifestSha256,
      manifestSignature,
    },
  };
}
