import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /**
   * Executes native C/C++ (Android JNI) or Swift/Obj-C++ (iOS) multi-signal integrity checks:
   * root/jailbreak, Magisk/KernelSU, dyld injection, Frida/Xposed/LSPosed, ptrace/TracerPid,
   * APK signature SHA-256 verification, installer check, clone detection, emulator check.
   * Returns JSON-encoded NativeIntegrityReport.
   */
  runIntegrityChecks(allowDevBypass: boolean): Promise<string>;

  /**
   * Generates or retrieves a hardware-backed encryption key alias inside
   * Android Keystore (StrongBox if available) or iOS Secure Enclave.
   * Returns a hex/base64 wrapped derivation token suitable for MMKV encryptionKey.
   */
  getOrCreateHardwareKey(alias: string): Promise<string>;

  /**
   * Computes SHA-256 public key thumbprint of the hardware-backed attestation key.
   */
  getDeviceKeyThumbprint(): Promise<string>;

  /**
   * Android: Requests Google Play Integrity token bound to server nonce.
   * iOS: Generates Apple App Attest attestation or assertion bound to server nonce.
   * Returns JSON-encoded DeviceAttestationResponse.
   */
  requestDeviceAttestation(nonce: string, isInitialAttestation: boolean): Promise<string>;

  /**
   * Signs an arbitrary payload using the hardware-backed private key (ECDSA P-256)
   * for zero-trust client proof-of-possession requests.
   */
  signWithHardwareKey(payloadBase64: string): Promise<string>;

  /**
   * Decrypts an ephemeral AES-256-GCM asset pack payload strictly inside native memory
   * using a server-wrapped key, avoiding plaintext key exposure in the JS heap.
   */
  decryptAssetInMemory(
    ciphertextBase64: string,
    wrappedKeyBase64: string,
    ivBase64: string,
    tagBase64: string,
  ): Promise<string>;

  /**
   * Returns the app signing certificate SHA-256 fingerprint (Android) or team/bundle digest (iOS).
   */
  getAppSignatureDigest(): Promise<string>;

  /**
   * Validates TLS pinning status via native OkHttp CertificatePinner / URLSession delegate.
   */
  pinnedFetch(
    url: string,
    method: string,
    headersJson: string,
    body: string | null,
    pinsJson: string,
  ): Promise<string>;
}

export default TurboModuleRegistry.get<Spec>('SecurityCoreModule');
