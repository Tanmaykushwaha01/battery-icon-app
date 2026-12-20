import { createHash, createHmac, generateKeyPairSync, randomBytes, sign, verify } from 'node:crypto';
import type { EntitlementTokenPayload } from './types.ts';

export interface ServerKeyRing {
  kid: string;
  privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];
  publicKey: ReturnType<typeof generateKeyPairSync>['publicKey'];
  publicKeySpkiBase64: string;
  cdnSigningSecret: Buffer;
}

export function createEphemeralKeyRing(): ServerKeyRing {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  return {
    kid: 'hp-ed25519-2026-01',
    privateKey,
    publicKey,
    publicKeySpkiBase64: Buffer.from(spki).toString('base64'),
    cdnSigningSecret: randomBytes(32),
  };
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function signEntitlementJwt(
  payload: EntitlementTokenPayload,
  keyRing: ServerKeyRing,
): string {
  const header = base64Url(JSON.stringify({ alg: 'EdDSA', typ: 'JWT', kid: keyRing.kid }));
  const body = base64Url(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const sig = sign(null, Buffer.from(signingInput), keyRing.privateKey);
  return `${signingInput}.${base64Url(sig)}`;
}

export function verifyEntitlementJwt(
  token: string,
  keyRing: ServerKeyRing,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; payload: EntitlementTokenPayload } | { ok: false; reason: string } {
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, reason: 'Malformed JWT' };
  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as { alg?: string };
  if (header.alg !== 'EdDSA') return { ok: false, reason: 'Disallowed algorithm' };
  const sigOk = verify(
    null,
    Buffer.from(`${parts[0]}.${parts[1]}`),
    keyRing.publicKey,
    Buffer.from(parts[2], 'base64url'),
  );
  if (!sigOk) return { ok: false, reason: 'Invalid Ed25519 signature' };
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as EntitlementTokenPayload;
  if (nowSec > payload.exp) return { ok: false, reason: 'Token expired' };
  return { ok: true, payload };
}

export function signEd25519String(message: string, keyRing: ServerKeyRing): string {
  return sign(null, Buffer.from(message), keyRing.privateKey).toString('base64');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hmacBase64Url(value: string, secret: Buffer): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function generateNonce(): string {
  return randomBytes(24).toString('base64url');
}
