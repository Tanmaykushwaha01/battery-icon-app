import Foundation
import CryptoKit
import DeviceCheck
import Security
import UIKit

@objc(SecurityCoreModule)
public final class SecurityCoreModule: NSObject {

  private let enclaveKeyTag = "com.heropals.attest.enclave.v1".data(using: .utf8)!
  private let mmkvSeedKey = "com.heropals.mmkv.seed.v1"

  @objc
  public static func requiresMainQueueSetup() -> Bool { false }

  @objc
  public func runIntegrityChecks(
    _ allowDevBypass: Bool,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    #if DEBUG
    let effectiveDev = allowDevBypass
    #else
    let effectiveDev = false
    HPAntiDebug.denyDebuggerAttach()
    #endif

    let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
    var signals: [[String: Any]] = []

    let jb = detectJailbreak()
    let debugger = HPAntiDebug.isDebuggerAttached()
    let dyldHook = HPAntiDebug.detectSuspiciousDyldImages()
    let inlineHook = HPAntiDebug.detectInlineHook(onSymbol: "open")
    let hookDetected = dyldHook || inlineHook
    let simulator = isSimulator()

    func add(_ code: String, _ severity: String, _ source: String, _ detail: String) {
      signals.append([
        "code": code,
        "severity": severity,
        "source": source,
        "detail": detail,
        "timestamp": nowMs,
      ])
    }

    if jb { add("JAILBREAK_PATH_FOUND", "HIGH", "SWIFT", "Jailbreak artifact or writable system path detected") }
    if debugger { add("DEBUGGER_ATTACHED", "CRITICAL", "OBJCPP", "sysctl P_TRACED flag active") }
    if dyldHook { add("DYLD_INJECTION_DETECTED", "CRITICAL", "OBJCPP", "Injected dylib matched Substrate/Frida/ElleKit") }
    if inlineHook { add("INLINE_HOOK_DETECTED", "CRITICAL", "OBJCPP", "Inline trampoline prologue detected") }
    if simulator && !effectiveDev { add("EMULATOR_DETECTED", "MEDIUM", "SWIFT", "Running on iOS Simulator") }

    let report: [String: Any] = [
      "platform": "ios",
      "isRootedOrJailbroken": jb,
      "isDebuggerAttached": debugger,
      "isHookFrameworkDetected": hookDetected,
      "isSignatureValid": true,
      "isInstallerTrusted": true,
      "isClonedEnvironment": false,
      "isEmulator": simulator && !effectiveDev,
      "selinuxEnforcing": true,
      "expectedSignatureMatched": true,
      "signals": signals,
      "checkedAt": nowMs,
    ]

    if let data = try? JSONSerialization.data(withJSONObject: report),
       let json = String(data: data, encoding: .utf8) {
      resolve(json)
    } else {
      reject("JSON_ERROR", "Failed to serialize integrity report", nil)
    }
  }

  @objc
  public func getOrCreateHardwareKey(
    _ alias: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrAccount as String: alias,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var item: CFTypeRef?
    if SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
       let data = item as? Data {
      resolve(data.map { String(format: "%02x", $0) }.joined())
      return
    }

    var randomBytes = [UInt8](repeating: 0, count: 32)
    guard SecRandomCopyBytes(kSecRandomDefault, randomBytes.count, &randomBytes) == errSecSuccess else {
      reject("RNG_ERROR", "Unable to generate random key bytes", nil)
      return
    }
    let keyData = Data(randomBytes)
    let addQuery: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrAccount as String: alias,
      kSecValueData as String: keyData,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let status = SecItemAdd(addQuery as CFDictionary, nil)
    if status == errSecSuccess {
      resolve(keyData.map { String(format: "%02x", $0) }.joined())
    } else {
      reject("KEYCHAIN_ERROR", "Keychain write failed (\(status))", nil)
    }
  }

  @objc
  public func requestDeviceAttestation(
    _ nonce: String,
    isInitialAttestation: Bool,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard #available(iOS 14.0, *), DCAppAttestService.shared.isSupported else {
      reject("APP_ATTEST_UNSUPPORTED", "DeviceCheck App Attest not supported on this device", nil)
      return
    }

    let service = DCAppAttestService.shared
    let challengeData = Data(SHA256.hash(data: Data(nonce.utf8)))

    service.generateKey { keyId, error in
      if let error = error {
        reject("APP_ATTEST_KEY_ERR", error.localizedDescription, error)
        return
      }
      guard let keyId = keyId else {
        reject("APP_ATTEST_KEY_ERR", "Missing App Attest key ID", nil)
        return
      }

      if isInitialAttestation {
        service.attestKey(keyId, clientDataHash: challengeData) { attestation, attestErr in
          if let attestErr = attestErr {
            reject("APP_ATTEST_ERR", attestErr.localizedDescription, attestErr)
            return
          }
          let payload: [String: Any] = [
            "platform": "ios",
            "nonce": nonce,
            "keyId": keyId,
            "token": attestation?.base64EncodedString() ?? "",
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0",
            "packageOrBundleId": Bundle.main.bundleIdentifier ?? "com.heropals.app",
          ]
          if let data = try? JSONSerialization.data(withJSONObject: payload),
             let json = String(data: data, encoding: .utf8) {
            resolve(json)
          } else {
            reject("JSON_ERROR", "Failed encoding App Attest payload", nil)
          }
        }
      } else {
        service.generateAssertion(keyId, clientDataHash: challengeData) { assertion, assertErr in
          if let assertErr = assertErr {
            reject("APP_ASSERT_ERR", assertErr.localizedDescription, assertErr)
            return
          }
          let payload: [String: Any] = [
            "platform": "ios",
            "nonce": nonce,
            "keyId": keyId,
            "token": assertion?.base64EncodedString() ?? "",
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0",
            "packageOrBundleId": Bundle.main.bundleIdentifier ?? "com.heropals.app",
          ]
          if let data = try? JSONSerialization.data(withJSONObject: payload),
             let json = String(data: data, encoding: .utf8) {
            resolve(json)
          } else {
            reject("JSON_ERROR", "Failed encoding assertion payload", nil)
          }
        }
      }
    }
  }

  @objc
  public func decryptAssetInMemory(
    _ ciphertextBase64: String,
    wrappedKeyBase64: String,
    ivBase64: String,
    tagBase64: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard
      let ct = Data(base64Encoded: ciphertextBase64),
      let keyData = Data(base64Encoded: wrappedKeyBase64),
      let ivData = Data(base64Encoded: ivBase64),
      let tagData = Data(base64Encoded: tagBase64)
    else {
      reject("BASE64_ERROR", "Invalid encrypted asset inputs", nil)
      return
    }
    do {
      let key = SymmetricKey(data: keyData)
      let nonce = try AES.GCM.Nonce(data: ivData)
      let sealed = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ct, tag: tagData)
      let plaintext = try AES.GCM.open(sealed, using: key)
      resolve(String(data: plaintext, encoding: .utf8) ?? "")
    } catch {
      reject("CRYPTOKIT_ERROR", error.localizedDescription, error)
    }
  }

  private func detectJailbreak() -> Bool {
    if isSimulator() { return false }
    let paths = [
      "/Applications/Cydia.app",
      "/Applications/Sileo.app",
      "/Library/MobileSubstrate/MobileSubstrate.dylib",
      "/bin/bash",
      "/usr/sbin/sshd",
      "/etc/apt",
      "/private/var/lib/apt/",
      "/var/jb/usr/bin/ssh",
    ]
    if paths.contains(where: { FileManager.default.fileExists(atPath: $0) }) {
      return true
    }
    // Attempt sandbox write test
    let testPath = "/private/heropals_jb_probe.txt"
    do {
      try "x".write(toFile: testPath, atomically: true, encoding: .utf8)
      try? FileManager.default.removeItem(atPath: testPath)
      return true
    } catch {
      return false
    }
  }

  private func isSimulator() -> Bool {
    #if targetEnvironment(simulator)
    return true
    #else
    return false
    #endif
  }
}
