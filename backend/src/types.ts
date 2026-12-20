export type TrustTier = 'TRUSTED' | 'ELEVATED_RISK' | 'DEGRADED' | 'COMPROMISED';

export interface AttestationVerifyRequest {
  platform: 'android' | 'ios';
  nonce: string;
  token: string;
  keyId?: string;
  deviceKeyThumbprint: string;
  appVersion: string;
  packageOrBundleId: string;
}

export interface IapVerifyRequest {
  platform: 'android' | 'ios';
  productId: string;
  receiptOrPurchaseToken: string;
  transactionId: string;
  deviceKeyThumbprint: string;
}

export interface AssetSignRequest {
  packId: string;
  version: string;
  entitlementToken: string;
  deviceKeyThumbprint: string;
}

export interface EntitlementTokenPayload {
  iss: string;
  sub: string;
  jti: string;
  iat: number;
  exp: number;
  nonce: string;
  deviceKeyThumbprint: string;
  trustTier: TrustTier;
  entitledPacks: string[];
  features: string[];
  maxConcurrentPets: number;
  integrityVerdicts: string[];
}
