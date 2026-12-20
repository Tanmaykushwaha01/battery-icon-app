import NativeSecurityCore from '../specs/NativeSecurityCore';
import { signProofOfPossession } from './keyManager';

/**
 * SPKI SHA-256 certificate pins (primary + rotated backup pin).
 * Replace placeholder hashes with real CA/leaf SPKI digests prior to release.
 */
export const TLS_SPKI_PINS: ReadonlyArray<string> = [
  'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', // Primary Leaf SPKI
  'sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=', // Backup Rotated SPKI
];

export const API_BASE_URL = 'https://api.heropals.app/v1';

export interface HardenedFetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  bearerToken?: string;
  headers?: Record<string, string>;
}

/**
 * Hardened API client enforcing:
 * - HTTPS-only transport
 * - Native SPKI certificate pinning (OkHttp CertificatePinner / URLSession)
 * - Hardware ECDSA proof-of-possession signature header (`X-Device-Pop`)
 * - Request timestamp header for server anti-replay window
 */
export async function hardenedApiFetch<T>(
  path: string,
  options: HardenedFetchOptions = {},
): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (!url.startsWith('https://')) {
    throw new Error('Insecure transport blocked: HTTPS required');
  }

  const method = options.method ?? 'GET';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const bodyStr = options.body !== undefined ? JSON.stringify(options.body) : null;
  const popPayload = `${method}|${path}|${timestamp}|${bodyStr ?? ''}`;
  const popSig = await signProofOfPossession(popPayload);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Request-Timestamp': timestamp,
    'X-Device-Pop': popSig,
    ...(options.bearerToken ? { Authorization: `Bearer ${options.bearerToken}` } : {}),
    ...options.headers,
  };

  if (NativeSecurityCore) {
    const raw = await NativeSecurityCore.pinnedFetch(
      url,
      method,
      JSON.stringify(headers),
      bodyStr,
      JSON.stringify(TLS_SPKI_PINS),
    );
    const res = JSON.parse(raw) as { status: number; body: string };
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`API error ${res.status}: ${res.body}`);
    }
    return JSON.parse(res.body) as T;
  }

  // Fallback for local dev / Jest environments where native TLS pinning module is absent
  const response = await fetch(url, { method, headers, body: bodyStr ?? undefined });
  if (!response.ok) {
    throw new Error(`API error ${response.status}`);
  }
  return (await response.json()) as T;
}
