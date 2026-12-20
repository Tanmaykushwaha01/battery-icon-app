import { create } from 'zustand';
import type { IntegrityEvaluation } from '../security/integrityClient';
import type { VerifiedEntitlementSession } from '../types/security';

export interface SecurityStoreState {
  integrity: IntegrityEvaluation | null;
  entitlementSession: VerifiedEntitlementSession | null;
  scanning: boolean;
  lastBackupFingerprint: string | null;
  setIntegrity: (evaluation: IntegrityEvaluation) => void;
  setEntitlementSession: (session: VerifiedEntitlementSession | null) => void;
  setScanning: (scanning: boolean) => void;
  setLastBackupFingerprint: (fp: string | null) => void;
}

/**
 * Intentionally kept IN-MEMORY ONLY (not persisted to disk) so entitlement
 * sessions and integrity verdicts must always be freshly attested and verified.
 */
export const useSecurityStore = create<SecurityStoreState>((set) => ({
  integrity: null,
  entitlementSession: null,
  scanning: false,
  lastBackupFingerprint: null,

  setIntegrity: (integrity) => set({ integrity }),
  setEntitlementSession: (entitlementSession) => set({ entitlementSession }),
  setScanning: (scanning) => set({ scanning }),
  setLastBackupFingerprint: (lastBackupFingerprint) => set({ lastBackupFingerprint }),
}));
