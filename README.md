# HeroPals

Production-grade **React Native (New Architecture / Fabric + TurboModules) + TypeScript** application combining:
- **Shimeji-style Interactive Screen Pets** (original/parody superhero archetypes mapped to Tech/Mystic, Dark/Cosmic, Mutant, and Classic Pet themes — zero hardcoded copyrighted trademarks)
- **Customizable Emoji Battery Indicator** (5 styles, dynamic mood tiers, charging aura, temperature warnings, cutout alignment)
- **Hardened Multi-Layered Security Architecture** (Android NDK C++ JNI + Play Integrity + Keystore/StrongBox, iOS Obj-C++ anti-debug + App Attest + Secure Enclave, Zero-Trust Ed25519 JWT backend contract)

## Platform Reality Enforcement
- **Android (`android/`):** True system-wide floating Shimeji pets (`ShimejiOverlayService.kt` with `TYPE_APPLICATION_OVERLAY` + `FLAG_NOT_FOCUSABLE | FLAG_LAYOUT_NO_LIMITS`), top status-bar Emoji Battery pill (`StatusBarBatteryOverlay.kt`), and optional `AppExclusionAccessibilityService.kt` for auto-hiding over banking/sensitive apps.
- **iOS (`ios/`):** Apple sandboxing forbids drawing over other apps. Implements full in-app interactive pets, **ActivityKit Dynamic Island & Lock Screen Live Activities** (`BatteryLiveActivity.swift`), **WidgetKit** Home/Lock Screen widgets (`HeroPalsBatteryWidget.swift`), and **Picture-in-Picture (PiP)** floating pet equivalent (`PiPPetController.swift`).

## Repository Structure
- `src/specs/` — New Architecture TurboModule specs (`NativeSecurityCore`, `NativeOverlayBridge`, `NativeBatteryTelemetry`)
- `src/engine/shimeji/` — Autonomous 13-state FSM, physics (gravity, terminal velocity, throw bounce, edge snapping, keyboard avoidance), multi-pet collision detector (1–6 pets)
- `src/engine/packs/` — Dynamic Character Pack Engine + JSON Schema validator (`src/data/characterPackSchema.json`)
- `src/features/battery/` — Expression mapper, 5 emoji style sets, native telemetry bridge
- `src/security/` — Risk scoring, Ed25519 JWT verifier, TLS SPKI pinning, asset crypto, AES-256-GCM + HMAC backup envelope
- `src/store/` — Zustand stores with hardware-key encrypted MMKV persistence (in-memory only for security/entitlement sessions)
- `src/screens/` — Onboarding Wizard, Control Center, Hero & Pet Gallery, Emoji Battery Studio, Settings & Security Diagnostics
- `android/` — Gradle, CMake/NDK `security_core.cpp`, Kotlin TurboModules, Overlay Foreground Service, Accessibility Service, ProGuard/R8, `network_security_config.xml`
- `ios/` — Swift/Obj-C++ `SecurityCore`, `AntiDebug.mm`, `BatteryTelemetry`, `OverlayBridge`, `PiPPetController`, `HeroPalsWidgetExtension`
- `backend/` — Node.js/TypeScript API contract (`/v1/attest/*`, `/v1/iap/verify`, `/v1/config`, `/v1/assets/sign`)
- `__tests__/` — Unit & end-to-end contract tests for Shimeji engine, battery mapper, security layer, and backend API

## Quick Start
```bash
npm install
npm run typecheck
npm run backend:typecheck
npm test

# Native builds (requires Android SDK / NDK on host or Xcode on macOS)
npm run android
npm run ios
```
