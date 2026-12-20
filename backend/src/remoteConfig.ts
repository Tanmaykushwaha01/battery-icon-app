import type { ServerKeyRing } from './crypto.ts';
import { signEd25519String } from './crypto.ts';

export function buildSignedRemoteConfig(keyRing: ServerKeyRing) {
  const body = {
    version: 1,
    minSupportedAppVersion: '1.0.0',
    killSwitchActive: false,
    allowEmulatorsInRelease: false,
    maxRiskScoreForPremiumAssets: 25,
    issuedAt: Math.floor(Date.now() / 1000),
  };
  const signature = signEd25519String(JSON.stringify(body), keyRing);
  return { ...body, signature };
}
