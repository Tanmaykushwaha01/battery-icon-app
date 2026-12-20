import type { IapVerifyRequest } from './types.ts';

const PRODUCT_TO_PACKS: Record<string, string[]> = {
  'com.heropals.pack.thunder': ['thunder-god'],
  'com.heropals.pack.solar': ['solar-kryptonian'],
  'com.heropals.pack.mutant_bundle': ['telekinetic-hero', 'magnetic-master'],
  'com.heropals.pro.all_heroes': ['*'],
};

/**
 * Zero-Trust IAP receipt verifier contract.
 * Production integration calls:
 * - Android: Google Play Developer API (`purchases.products.get`) + RTDN webhooks
 * - iOS: Apple App Store Server API v2 (JWS signedTransactionInfo verification)
 */
export class IapVerificationService {
  private readonly redeemedTransactions = new Set<string>();
  private readonly deviceEntitlements = new Map<string, Set<string>>();

  verifyPurchase(req: IapVerifyRequest): {
    ok: true;
    unlockedPacks: string[];
    allEntitledPacks: string[];
  } | { ok: false; status: number; error: string } {
    const packs = PRODUCT_TO_PACKS[req.productId];
    if (!packs) {
      return { ok: false, status: 400, error: 'Unknown SKU productId' };
    }
    if (!req.receiptOrPurchaseToken || req.receiptOrPurchaseToken.length < 20) {
      return { ok: false, status: 400, error: 'Invalid purchase receipt/token format' };
    }
    if (this.redeemedTransactions.has(req.transactionId)) {
      return { ok: false, status: 409, error: 'Transaction already redeemed (receipt replay)' };
    }
    if (req.receiptOrPurchaseToken.startsWith('FAKE_')) {
      return { ok: false, status: 403, error: 'Receipt rejected by store verification' };
    }

    this.redeemedTransactions.add(req.transactionId);
    let set = this.deviceEntitlements.get(req.deviceKeyThumbprint);
    if (!set) {
      set = new Set<string>(['armored-tech-hero', 'web-slinger', 'dark-knight', 'speedster', 'clawed-mutant', 'shiba-scout', 'neko-ninja']);
      this.deviceEntitlements.set(req.deviceKeyThumbprint, set);
    }
    for (const p of packs) set.add(p);

    return {
      ok: true,
      unlockedPacks: packs,
      allEntitledPacks: Array.from(set),
    };
  }

  getEntitledPacks(deviceKeyThumbprint: string): string[] {
    return Array.from(
      this.deviceEntitlements.get(deviceKeyThumbprint) ?? [
        'armored-tech-hero',
        'web-slinger',
        'dark-knight',
        'speedster',
        'clawed-mutant',
        'shiba-scout',
        'neko-ninja',
      ],
    );
  }
}
