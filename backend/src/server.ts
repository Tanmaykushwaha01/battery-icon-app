import http from 'node:http';
import { createEphemeralKeyRing } from './crypto.ts';
import { AttestationService } from './attestation.ts';
import { IapVerificationService } from './iap.ts';
import { buildSignedRemoteConfig } from './remoteConfig.ts';
import { signAssetDownloadGrant } from './assetSigner.ts';
import type { AssetSignRequest, AttestationVerifyRequest, IapVerifyRequest } from './types.ts';

export function createApiContext() {
  const keyRing = createEphemeralKeyRing();
  const attestation = new AttestationService(keyRing);
  const iap = new IapVerificationService();
  return { keyRing, attestation, iap };
}

async function readJson<T>(req: http.IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T;
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(body));
}

export function startServer(port = Number(process.env.PORT ?? 8787)): http.Server {
  const { keyRing, attestation, iap } = createApiContext();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/v1/config') {
        return sendJson(res, 200, buildSignedRemoteConfig(keyRing));
      }
      if (req.method === 'POST' && url.pathname === '/v1/attest/challenge') {
        return sendJson(res, 200, attestation.issueChallenge());
      }
      if (req.method === 'POST' && url.pathname === '/v1/attest/verify') {
        const body = await readJson<AttestationVerifyRequest>(req);
        const entitled = iap.getEntitledPacks(body.deviceKeyThumbprint);
        const result = attestation.verifyAndIssueSession(body, entitled);
        if (!result.ok) return sendJson(res, result.status, { error: result.error });
        return sendJson(res, 200, { token: result.token, payload: result.payload, publicKeySpkiBase64: keyRing.publicKeySpkiBase64 });
      }
      if (req.method === 'POST' && url.pathname === '/v1/iap/verify') {
        const body = await readJson<IapVerifyRequest>(req);
        const result = iap.verifyPurchase(body);
        if (!result.ok) return sendJson(res, result.status, { error: result.error });
        return sendJson(res, 200, result);
      }
      if (req.method === 'POST' && url.pathname === '/v1/assets/sign') {
        const body = await readJson<AssetSignRequest>(req);
        const result = signAssetDownloadGrant(body, keyRing);
        if (!result.ok) return sendJson(res, result.status, { error: result.error });
        return sendJson(res, 200, result.grant);
      }
      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 400, { error: (err as Error).message });
    }
  });

  server.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`HeroPals security API listening on http://localhost:${port}`);
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
