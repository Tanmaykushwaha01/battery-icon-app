import NativeSecurityCore from '../specs/NativeSecurityCore';
import type {
  DeviceAttestationResponse,
  NativeIntegrityReport,
  SecuritySeverity,
  ThreatSignal,
  TrustTier,
} from '../types/security';

const SEVERITY_WEIGHTS: Record<SecuritySeverity, number> = {
  LOW: 8,
  MEDIUM: 22,
  HIGH: 45,
  CRITICAL: 80,
};

export interface IntegrityEvaluation {
  riskScore: number; // 0 (clean) – 100 (compromised)
  trustTier: TrustTier;
  allowCoreApp: boolean;
  allowPremiumAssets: boolean;
  allowCloudBackup: boolean;
  signals: ThreatSignal[];
  report: NativeIntegrityReport;
}

/**
 * Multi-signal risk scoring — deliberately avoids a single brittle
 * `if (isRooted) exit()` check that attackers can easily patch out.
 */
export function evaluateIntegrityRisk(report: NativeIntegrityReport): IntegrityEvaluation {
  const signals: ThreatSignal[] = [...report.signals];

  if (report.isRootedOrJailbroken && !signals.some((s) => s.code === 'ROOT_BINARY_FOUND' || s.code === 'JAILBREAK_PATH_FOUND')) {
    signals.push({
      code: report.platform === 'ios' ? 'JAILBREAK_PATH_FOUND' : 'ROOT_BINARY_FOUND',
      severity: 'HIGH',
      source: 'JS',
      detail: 'Native root/jailbreak indicator active',
      timestamp: report.checkedAt,
    });
  }
  if (report.isHookFrameworkDetected && !signals.some((s) => s.code === 'FRIDA_ARTIFACT_DETECTED')) {
    signals.push({
      code: 'FRIDA_ARTIFACT_DETECTED',
      severity: 'CRITICAL',
      source: 'JS',
      detail: 'Dynamic instrumentation framework detected',
      timestamp: report.checkedAt,
    });
  }
  if (report.isDebuggerAttached && !signals.some((s) => s.code === 'DEBUGGER_ATTACHED')) {
    signals.push({
      code: 'DEBUGGER_ATTACHED',
      severity: 'CRITICAL',
      source: 'JS',
      detail: 'Active debugger attached to process',
      timestamp: report.checkedAt,
    });
  }
  if (!report.isSignatureValid || !report.expectedSignatureMatched) {
    if (!signals.some((s) => s.code === 'SIGNATURE_MISMATCH')) {
      signals.push({
        code: 'SIGNATURE_MISMATCH',
        severity: 'CRITICAL',
        source: 'JS',
        detail: 'Binary signing certificate mismatch — possible repackage',
        timestamp: report.checkedAt,
      });
    }
  }
  if (!report.isInstallerTrusted && !signals.some((s) => s.code === 'UNTRUSTED_INSTALLER')) {
    signals.push({
      code: 'UNTRUSTED_INSTALLER',
      severity: 'MEDIUM',
      source: 'JS',
      detail: 'App not installed from official store',
      timestamp: report.checkedAt,
    });
  }
  if (report.isClonedEnvironment && !signals.some((s) => s.code === 'CLONED_APP_ENVIRONMENT')) {
    signals.push({
      code: 'CLONED_APP_ENVIRONMENT',
      severity: 'HIGH',
      source: 'JS',
      detail: 'Virtual-space / cloned container detected',
      timestamp: report.checkedAt,
    });
  }
  if (report.isEmulator && !signals.some((s) => s.code === 'EMULATOR_DETECTED')) {
    signals.push({
      code: 'EMULATOR_DETECTED',
      severity: 'MEDIUM',
      source: 'JS',
      detail: 'Running inside emulator or simulator environment',
      timestamp: report.checkedAt,
    });
  }
  if (!report.selinuxEnforcing && report.platform === 'android' && !signals.some((s) => s.code === 'SELINUX_PERMISSIVE')) {
    signals.push({
      code: 'SELINUX_PERMISSIVE',
      severity: 'HIGH',
      source: 'JS',
      detail: 'SELinux is permissive/disabled',
      timestamp: report.checkedAt,
    });
  }

  const rawScore = signals.reduce((sum, s) => sum + SEVERITY_WEIGHTS[s.severity], 0);
  const riskScore = Math.min(100, rawScore);

  let trustTier: TrustTier = 'TRUSTED';
  if (riskScore >= 75) trustTier = 'COMPROMISED';
  else if (riskScore >= 40) trustTier = 'DEGRADED';
  else if (riskScore >= 15) trustTier = 'ELEVATED_RISK';

  // Graceful defense-in-depth degradation instead of instant hard crash
  return {
    riskScore,
    trustTier,
    allowCoreApp: trustTier !== 'COMPROMISED',
    allowPremiumAssets: trustTier === 'TRUSTED' || trustTier === 'ELEVATED_RISK',
    allowCloudBackup: trustTier === 'TRUSTED',
    signals,
    report,
  };
}

export async function runNativeIntegrityScan(
  allowDevBypass = typeof __DEV__ !== 'undefined' && __DEV__,
): Promise<IntegrityEvaluation> {
  if (!NativeSecurityCore) {
    const mockReport: NativeIntegrityReport = {
      platform: 'mock',
      isRootedOrJailbroken: false,
      isDebuggerAttached: false,
      isHookFrameworkDetected: false,
      isSignatureValid: true,
      isInstallerTrusted: true,
      isClonedEnvironment: false,
      isEmulator: allowDevBypass,
      selinuxEnforcing: true,
      expectedSignatureMatched: true,
      signals: allowDevBypass
        ? []
        : [
            {
              code: 'ATTESTATION_FAILED',
              severity: 'HIGH',
              source: 'JS',
              detail: 'Native SecurityCoreModule unavailable in release build',
              timestamp: Date.now(),
            },
          ],
      checkedAt: Date.now(),
    };
    return evaluateIntegrityRisk(mockReport);
  }

  const raw = await NativeSecurityCore.runIntegrityChecks(allowDevBypass);
  const report = JSON.parse(raw) as NativeIntegrityReport;
  return evaluateIntegrityRisk(report);
}

export async function requestPlatformAttestation(
  serverNonce: string,
  isInitialAttestation: boolean,
): Promise<DeviceAttestationResponse> {
  if (!NativeSecurityCore) {
    throw new Error('Native SecurityCoreModule is required for hardware attestation');
  }
  const raw = await NativeSecurityCore.requestDeviceAttestation(serverNonce, isInitialAttestation);
  return JSON.parse(raw) as DeviceAttestationResponse;
}
