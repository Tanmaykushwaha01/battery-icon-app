import assert from 'node:assert/strict';
import test from 'node:test';
import { generateKeyPairSync, sign } from 'node:crypto';
import { evaluateIntegrityRisk } from '../src/security/integrityClient';
import {
  clearReplayCache,
  hasPackEntitlement,
  verifyEntitlementToken,
} from '../src/security/entitlementVerifier';
import { decryptConfigBackup, encryptConfigBackup } from '../src/security/secureConfig';
import { validateCharacterPackSchema } from '../src/engine/packs/packEngine';
import { BUILT_IN_STARTER_PACK } from '../src/data/starterPack';
import type { NativeIntegrityReport } from '../src/types/security';

const cleanReport: NativeIntegrityReport = {
  platform: 'android',
  isRootedOrJailbroken: false,
  isDebuggerAttached: false,
  isHookFrameworkDetected: false,
  isSignatureValid: true,
  isInstallerTrusted: true,
  isClonedEnvironment: false,
  isEmulator: false,
  selinuxEnforcing: true,
  expectedSignatureMatched: true,
  signals: [],
  checkedAt: Date.now(),
};

test('multi-signal risk scoring degrades gracefully instead of single boolean check', () => {
  const clean = evaluateIntegrityRisk(cleanReport);
  assert.equal(clean.trustTier, 'TRUSTED');
  assert.equal(clean.allowPremiumAssets, true);
  assert.equal(clean.allowCoreApp, true);

  const emulatorOnly = evaluateIntegrityRisk({ ...cleanReport, isEmulator: true });
  assert.equal(emulatorOnly.trustTier, 'ELEVATED_RISK');
  assert.equal(emulatorOnly.allowCoreApp, true);

  const fridaAndRoot = evaluateIntegrityRisk({
    ...cleanReport,
    isRootedOrJailbroken: true,
    isHookFrameworkDetected: true,
  });
  assert.equal(fridaAndRoot.trustTier, 'COMPROMISED');
  assert.equal(fridaAndRoot.allowPremiumAssets, false);
  assert.equal(fridaAndRoot.allowCoreApp, false);
});

test('zero-trust Ed25519 JWT verifier enforces alg, nonce, device key, expiry & anti-replay', async () => {
  clearReplayCache();
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const spkiB64 = Buffer.from(publicKey.export({ type: 'spki', format: 'der' })).toString('base64');
  const nowSec = 1_760_000_000;

  const makeJwt = (header: object, payload: object) => {
    const h = Buffer.from(JSON.stringify(header)).toString('base64url');
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = sign(null, Buffer.from(`${h}.${p}`), privateKey).toString('base64url');
    return `${h}.${p}.${sig}`;
  };

  const validPayload = {
    iss: 'https://api.heropals.app',
    sub: 'dev:abc123',
    jti: 'jti-unique-001',
    iat: nowSec,
    exp: nowSec + 900,
    nonce: 'server-nonce-xyz',
    deviceKeyThumbprint: 'thumbprint-999',
    trustTier: 'TRUSTED',
    entitledPacks: ['thunder-god'],
    features: ['OVERLAY'],
    maxConcurrentPets: 6,
    integrityVerdicts: ['MEETS_STRONG_INTEGRITY'],
  };

  const token = makeJwt({ alg: 'EdDSA', typ: 'JWT' }, validPayload);
  const ok = await verifyEntitlementToken(token, {
    publicKeySpkiBase64: spkiB64,
    expectedNonce: 'server-nonce-xyz',
    expectedDeviceKeyThumbprint: 'thumbprint-999',
    nowSec,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(hasPackEntitlement(ok.session, 'thunder-god', nowSec * 1000), true);
    assert.equal(hasPackEntitlement(ok.session, 'magnetic-master', nowSec * 1000), false);
  }

  // Replay rejected
  const replay = await verifyEntitlementToken(token, {
    publicKeySpkiBase64: spkiB64,
    nowSec,
  });
  assert.equal(replay.ok, false);

  // alg: none attack rejected
  const noneToken = makeJwt({ alg: 'none' }, { ...validPayload, jti: 'jti-2' });
  const noneRes = await verifyEntitlementToken(noneToken, {
    publicKeySpkiBase64: spkiB64,
    nowSec,
  });
  assert.equal(noneRes.ok, false);

  // Wrong device binding rejected
  const wrongDevToken = makeJwt({ alg: 'EdDSA' }, { ...validPayload, jti: 'jti-3' });
  const wrongDev = await verifyEntitlementToken(wrongDevToken, {
    publicKeySpkiBase64: spkiB64,
    expectedDeviceKeyThumbprint: 'attacker-device',
    nowSec,
  });
  assert.equal(wrongDev.ok, false);
});

test('encrypted config backup roundtrips cleanly and rejects tampering', async () => {
  const sample = { scale: 1.2, excludedPackages: ['com.example.bank'] };
  const envelope = await encryptConfigBackup(sample, 'super-strong-passphrase');
  const restored = await decryptConfigBackup<typeof sample>(envelope, 'super-strong-passphrase');
  assert.deepEqual(restored, sample);

  await assert.rejects(() => decryptConfigBackup(envelope, 'wrong-passphrase'));

  const tampered = { ...envelope, ciphertextBase64: 'AAAA' + envelope.ciphertextBase64.slice(4) };
  await assert.rejects(() => decryptConfigBackup(tampered, 'super-strong-passphrase'));
});

test('starter pack manifest conforms to dynamic character pack schema', () => {
  const check = validateCharacterPackSchema(BUILT_IN_STARTER_PACK);
  assert.equal(check.valid, true, check.errors.join(', '));
});
