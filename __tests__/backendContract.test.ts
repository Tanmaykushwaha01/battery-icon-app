import assert from 'node:assert/strict';
import test from 'node:test';
import { createApiContext } from '../backend/src/server.ts';
import { signAssetDownloadGrant } from '../backend/src/assetSigner.ts';

test('backend attestation -> IAP -> signed asset URL flow enforces zero-trust checks', () => {
  const { keyRing, attestation, iap } = createApiContext();
  const deviceKey = 'device-ecdsa-thumbprint-001';

  // 1. Issue server challenge nonce
  const { nonce } = attestation.issueChallenge();

  // 2. Verify purchase first
  const iapOk = iap.verifyPurchase({
    platform: 'android',
    productId: 'com.heropals.pack.thunder',
    receiptOrPurchaseToken: 'valid-play-billing-purchase-token-123456',
    transactionId: 'tx-1001',
    deviceKeyThumbprint: deviceKey,
  });
  assert.equal(iapOk.ok, true);

  // Replay same transactionId must fail with 409
  const iapReplay = iap.verifyPurchase({
    platform: 'android',
    productId: 'com.heropals.pack.thunder',
    receiptOrPurchaseToken: 'valid-play-billing-purchase-token-123456',
    transactionId: 'tx-1001',
    deviceKeyThumbprint: deviceKey,
  });
  assert.equal(iapReplay.ok, false);
  if (!iapReplay.ok) assert.equal(iapReplay.status, 409);

  // 3. Attest device bound to nonce
  const session = attestation.verifyAndIssueSession(
    {
      platform: 'android',
      nonce,
      token: 'valid-play-integrity-jws-token-abcdef',
      deviceKeyThumbprint: deviceKey,
      appVersion: '1.0.0',
      packageOrBundleId: 'com.heropals',
    },
    iap.getEntitledPacks(deviceKey),
  );
  assert.equal(session.ok, true);
  if (!session.ok) return;

  // Replay same nonce must fail with 409
  const nonceReplay = attestation.verifyAndIssueSession(
    {
      platform: 'android',
      nonce,
      token: 'valid-play-integrity-jws-token-abcdef',
      deviceKeyThumbprint: deviceKey,
      appVersion: '1.0.0',
      packageOrBundleId: 'com.heropals',
    },
    [],
  );
  assert.equal(nonceReplay.ok, false);
  if (!nonceReplay.ok) assert.equal(nonceReplay.status, 409);

  // 4. Sign short-lived CDN asset download URL for entitled pack
  const grant = signAssetDownloadGrant(
    {
      packId: 'thunder-god',
      version: '1.0.0',
      entitlementToken: session.token,
      deviceKeyThumbprint: deviceKey,
    },
    keyRing,
  );
  assert.equal(grant.ok, true);
  if (grant.ok) {
    assert.ok(grant.grant.downloadUrl.includes('sig='));
    assert.ok(grant.grant.wrappedKeyBase64.length > 16);
  }

  // 5. Block unentitled pack
  const deniedPack = signAssetDownloadGrant(
    {
      packId: 'magnetic-master',
      version: '1.0.0',
      entitlementToken: session.token,
      deviceKeyThumbprint: deviceKey,
    },
    keyRing,
  );
  assert.equal(deniedPack.ok, false);
  if (!deniedPack.ok) assert.equal(deniedPack.status, 403);

  // 6. Block token stolen onto another device
  const stolenToken = signAssetDownloadGrant(
    {
      packId: 'thunder-god',
      version: '1.0.0',
      entitlementToken: session.token,
      deviceKeyThumbprint: 'attacker-device-thumbprint',
    },
    keyRing,
  );
  assert.equal(stolenToken.ok, false);
  if (!stolenToken.ok) assert.equal(stolenToken.status, 403);
});
