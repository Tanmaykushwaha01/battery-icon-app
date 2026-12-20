import type { CharacterManifest, CharacterPackManifest } from '../../types/shimeji';
import type { SignedAssetGrant } from '../../types/security';
import { verifyPackManifestIntegrity } from '../../security/assetCrypto';

export interface PackValidationResult {
  valid: boolean;
  errors: string[];
}

const PACK_ID_RE = /^[a-z0-9][a-z0-9_-]{2,48}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_CATEGORIES = new Set(['TECH_MYSTIC', 'DARK_COSMIC', 'MUTANT', 'CLASSIC_PET']);

/**
 * Runtime validator mirroring `src/data/characterPackSchema.json`.
 * Rejects tampered, malformed, or untrusted dynamic character packs before loading.
 */
export function validateCharacterPackSchema(input: unknown): PackValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Manifest must be a non-null object'] };
  }
  const m = input as Record<string, unknown>;
  if (m.schemaVersion !== '1.0.0') errors.push('Unsupported schemaVersion');
  if (typeof m.packId !== 'string' || !PACK_ID_RE.test(m.packId)) {
    errors.push('Invalid packId format');
  }
  if (typeof m.version !== 'string' || !SEMVER_RE.test(m.version)) {
    errors.push('Invalid version semver');
  }
  if (m.signatureAlg !== 'Ed25519') errors.push('signatureAlg must be Ed25519');
  if (typeof m.signature !== 'string' || m.signature.length < 16) {
    errors.push('Missing or invalid manifest signature');
  }
  if (!Array.isArray(m.characters) || m.characters.length === 0 || m.characters.length > 24) {
    errors.push('characters must contain 1–24 entries');
  } else {
    for (const [idx, c] of m.characters.entries()) {
      const ch = c as Partial<CharacterManifest>;
      if (!ch.id || !PACK_ID_RE.test(ch.id)) errors.push(`characters[${idx}].id invalid`);
      if (!ch.category || !VALID_CATEGORIES.has(ch.category)) {
        errors.push(`characters[${idx}].category invalid`);
      }
      if (
        !ch.palette ||
        !HEX_COLOR_RE.test(ch.palette.primary) ||
        !HEX_COLOR_RE.test(ch.palette.secondary) ||
        !HEX_COLOR_RE.test(ch.palette.accent) ||
        !HEX_COLOR_RE.test(ch.palette.glow)
      ) {
        errors.push(`characters[${idx}].palette invalid hex colors`);
      }
      if (
        typeof ch.weightFactor !== 'number' ||
        ch.weightFactor < 0.5 ||
        ch.weightFactor > 2.0
      ) {
        errors.push(`characters[${idx}].weightFactor out of range`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Verifies a dynamic pack downloaded using a server-issued SignedAssetGrant.
 * Enforces expiry check, SHA-256 digest verification, Ed25519 signature check,
 * and schema validation before exposing characters to the pet engine.
 */
export async function verifyAndLoadCharacterPack(
  rawJson: string,
  grant: SignedAssetGrant,
  nowMs = Date.now(),
): Promise<{ ok: true; pack: CharacterPackManifest } | { ok: false; reason: string }> {
  if (nowMs > grant.expiresAt * 1000) {
    return { ok: false, reason: 'Signed asset grant has expired' };
  }

  const cryptoCheck = await verifyPackManifestIntegrity(rawJson, grant);
  if (!cryptoCheck.ok) {
    return { ok: false, reason: cryptoCheck.reason };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, reason: 'Corrupted pack JSON payload' };
  }

  const schemaCheck = validateCharacterPackSchema(parsed);
  if (!schemaCheck.valid) {
    return { ok: false, reason: `Schema rejected: ${schemaCheck.errors.join('; ')}` };
  }

  return { ok: true, pack: parsed as CharacterPackManifest };
}
