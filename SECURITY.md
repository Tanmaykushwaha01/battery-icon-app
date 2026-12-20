# HeroPals Security Architecture & Threat Model

## 1. Zero-Trust Design Principles
- **No client-side source of truth:** Premium pack entitlements and asset access never rely on a local boolean (`isPremium`). Every sensitive operation requires a short-lived (15 min) **EdDSA (Ed25519)** server-issued entitlement JWT bound to the device's hardware key thumbprint (`deviceKeyThumbprint`) and a single-use server challenge `nonce`.
- **Multi-signal risk scoring (no brittle single `if (isRooted) exit()`):** Native C/C++ (Android JNI), Kotlin, Swift, and Obj-C++ emit weighted `ThreatSignal` objects aggregated into a risk score (0–100) and trust tier (`TRUSTED`, `ELEVATED_RISK`, `DEGRADED`, `COMPROMISED`), gracefully degrading cloud/premium capabilities rather than exposing a single patchable branch.
- **In-memory security session state:** Entitlement tokens and integrity verdicts live strictly in memory (`useSecurityStore.ts`) and are never persisted to disk.
- **Encrypted local config:** User preferences use `react-native-mmkv` keyed by **Android Keystore (StrongBox/TEE)** or **iOS Keychain / Secure Enclave** (`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`). Manual backups use **PBKDF2-SHA256 (120,000 iter) → AES-256-GCM + HMAC-SHA256 Encrypt-then-MAC**.

## 2. Anti-Reverse-Engineering & Anti-Tamper Matrix

| Threat Vector | Android Mitigation | iOS Mitigation |
| --- | --- | --- |
| Dynamic Hooking (Frida / Xposed / LSPosed / Substrate) | Native C++ `/proc/self/maps` scan, local port `27042` probe, ARM64 inline-hook prologue check on `stat`/`access` | Obj-C++ `_dyld_image_count` scan (`MobileSubstrate`, `Substitute`, `ElleKit`, `FridaGadget`, `Cycript`), ARM64 prologue check |
| Debugging / Memory Inspection | `/proc/self/status` `TracerPid` + `ptrace(PTRACE_TRACEME)` (release only) | `sysctl` `P_TRACED` + `PT_DENY_ATTACH` (release only) |
| Root / Jailbreak | Native `stat()`/`access()` across `su`/Magisk/KernelSU/APatch paths + `/proc/self/mounts` + SELinux enforce check | Jailbreak path scan + sandbox write probe + suspicious URL scheme declaration |
| Binary Repackaging / Cloning | Native C++ constant-time compare against XOR-masked split-byte APK cert SHA-256 + installer check + dual-space path check | App Attest team/bundle ID verification server-side |
| Emulator / Simulator | Build fingerprint/QEMU/Goldfish/ranchu check (bypassable only when `BuildConfig.ALLOW_DEV_INTEGRITY_BYPASS == true`) | `#if targetEnvironment(simulator)` check (release builds enforce flag) |
| MITM / Traffic Interception | `network_security_config.xml` + OkHttp `CertificatePinner` (SPKI SHA-256 primary + backup) + cleartext disabled | `NSAllowsArbitraryLoads = false` + TLS pinning enforced via native bridge |
| Entitlement / Receipt Replay | Server nonce consumption (`409`), JWT `jti` replay cache, IAP `transactionId` uniqueness | Same + Apple App Store Server API v2 JWS verification |
| Asset Extraction / Piracy | Server-issued short-lived (180s) HMAC-signed CDN URLs + per-pack ephemeral AES-256-GCM decryption strictly inside native memory | Same using Apple CryptoKit `AES.GCM.open` |

## 3. Pre-Release Checklist (Required Before Shipping)
1. Replace placeholder SPKI SHA-256 pins in `src/security/tlsPinning.ts` and `android/app/src/main/res/xml/network_security_config.xml` with your production leaf + backup CA pins.
2. Inject your real release keystore SHA-256 digest (XORed with `0x5A`) into `kExpectedCertDigestMasked` in `android/app/src/main/cpp/security_core.cpp`.
3. Configure Google Cloud project number for **Play Integrity API** (`decodeIntegrityToken` server-side) and Apple **App Attest** CBOR attestation/assertion verifier in `backend/src/attestation.ts`.
4. Wire real **Google Play Developer API** and **Apple App Store Server API v2** calls into `backend/src/iap.ts`.
5. Replace ephemeral key generation in `backend/src/crypto.ts` with KMS/HSM-backed Ed25519 signing keys (`AWS KMS`, `GCP Cloud KMS`, or `Vault Transit`) and wrap ephemeral asset content keys using the client's hardware-backed public key (ECDH/RSA-OAEP).
6. Enable Hermes bytecode compilation and upload ProGuard/R8 mapping + iOS dSYM files to your crash reporter (never ship symbols).
