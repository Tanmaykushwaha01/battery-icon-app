/**
 * Multi-layered security, attestation, anti-tamper & zero-trust entitlement types.
 */

export type ThreatSignalCode =
  | 'ROOT_BINARY_FOUND'
  | 'MAGISK_KERNELSU_ARTIFACT'
  | 'JAILBREAK_PATH_FOUND'
  | 'DYLD_INJECTION_DETECTED'
  | 'FRIDA_ARTIFACT_DETECTED'
  | 'XPOSED_LSPOSED_DETECTED'
  | 'DEBUGGER_ATTACHED'
  | 'INLINE_HOOK_DETECTED'
  | 'SIGNATURE_MISMATCH'
  | 'UNTRUSTED_INSTALLER'
  | 'CLONED_APP_ENVIRONMENT'
  | 'EMULATOR_DETECTED'
  | 'SELINUX_PERMISSIVE'
  | 'TEST_KEYS_BUILD'
  | 'TIME_TAMPERING_DETECTED'
  | 'ATTESTATION_FAILED'
  | 'TLS_PIN_FAILURE';

export type SecuritySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type TrustTier = 'TRUSTED' | 'ELEVATED_RISK' | 'DEGRADED' | 'COMPROMISED';

export interface ThreatSignal {
  code: ThreatSignalCode;
  severity: SecuritySeverity;
  source: 'NATIVE_CPP' | 'KOTLIN' | 'SWIFT' | 'OBJCPP' | 'SERVER' | 'JS';
  detail: string;
  timestamp: number;
}

export interface NativeIntegrityReport {
  platform: 'android' | 'ios' | 'mock';
  isRootedOrJailbroken: boolean;
  isDebuggerAttached: boolean;
  isHookFrameworkDetected: boolean;
  isSignatureValid: boolean;
  isInstallerTrusted: boolean;
  isClonedEnvironment: boolean;
  isEmulator: boolean;
  selinuxEnforcing: boolean;
  expectedSignatureMatched: boolean;
  signals: ThreatSignal[];
  attestationKeyId?: string;
  checkedAt: number;
}

export interface DeviceAttestationResponse {
  platform: 'android' | 'ios';
  nonce: string;
  token: string; // Play Integrity token OR App Attest CBOR attestation/assertion
  keyId?: string; // iOS App Attest key ID
  appVersion: string;
  packageOrBundleId: string;
}

export interface EntitlementTokenPayload {
  iss: string; // Issuer (e.g., https://api.heropals.app)
  sub: string; // Device-bound anonymous subject ID
  jti: string; // Unique token ID (anti-replay)
  iat: number; // Issued at (unix seconds)
  exp: number; // Short-lived expiry (e.g., +900s / 15m)
  nonce: string; // Challenge nonce from server
  deviceKeyThumbprint: string; // SHA-256 of hardware-backed public key
  trustTier: TrustTier;
  entitledPacks: string[];
  features: string[];
  maxConcurrentPets: number;
  integrityVerdicts: string[];
}

export interface VerifiedEntitlementSession {
  rawToken: string;
  payload: EntitlementTokenPayload;
  verifiedAt: number;
  expiresAt: number;
}

export interface SignedAssetGrant {
  packId: string;
  version: string;
  downloadUrl: string; // Short-lived pre-signed CDN URL
  expiresAt: number;
  wrappedKeyBase64: string; // Ephemeral AES-256 content key wrapped to device key
  keyId: string;
  manifestSha256: string;
  manifestSignature: string; // Ed25519 signature
}

export interface RemoteConfigPayload {
  version: number;
  minSupportedAppVersion: string;
  killSwitchActive: boolean;
  maintenanceMessage?: string;
  allowEmulatorsInRelease: boolean;
  maxRiskScoreForPremiumAssets: number;
  signature: string;
  issuedAt: number;
}

export interface EncryptedConfigEnvelope {
  formatVersion: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  tagBase64: string;
  ciphertextBase64: string;
  hmacSha256Base64: string;
  createdAt: number;
}
