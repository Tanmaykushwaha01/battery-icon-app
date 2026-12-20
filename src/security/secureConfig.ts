import type { EncryptedConfigEnvelope } from '../types/security';
import { base64ToBytes, bytesToHex } from './keyManager';

const PBKDF2_ITERATIONS = 120_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  if (typeof btoa === 'function') return btoa(binary);
  return Buffer.from(bytes).toString('base64');
}

async function deriveAesKeyAndHmacKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<{ aesKey: CryptoKey; hmacKey: CryptoKey }> {
  const subtle = globalThis.crypto.subtle;
  const baseKey = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  // Derive 512 bits: 256 for AES-256-GCM + 256 for outer envelope HMAC-SHA256
  const bits = new Uint8Array(
    await subtle.deriveBits(
      { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
      baseKey,
      512,
    ),
  );

  const aesKey = await subtle.importKey(
    'raw',
    bits.slice(0, 32) as BufferSource,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );

  const hmacKey = await subtle.importKey(
    'raw',
    bits.slice(32, 64) as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );

  return { aesKey, hmacKey };
}

/**
 * Encrypts user pet/battery config into a tamper-evident backup envelope:
 * PBKDF2-SHA256 -> AES-256-GCM + HMAC-SHA256 Encrypt-then-MAC.
 */
export async function encryptConfigBackup(
  config: unknown,
  passphrase: string,
): Promise<EncryptedConfigEnvelope> {
  if (passphrase.length < 8) {
    throw new Error('Backup passphrase must be at least 8 characters');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const { aesKey, hmacKey } = await deriveAesKeyAndHmacKey(passphrase, salt, PBKDF2_ITERATIONS);

  const plaintext = new TextEncoder().encode(JSON.stringify(config));
  const encryptedBuf = new Uint8Array(
    await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource, tagLength: 128 },
      aesKey,
      plaintext as BufferSource,
    ),
  );

  const ciphertext = encryptedBuf.slice(0, encryptedBuf.length - 16);
  const tag = encryptedBuf.slice(encryptedBuf.length - 16);
  const saltBase64 = bytesToBase64(salt);
  const ivBase64 = bytesToBase64(iv);
  const tagBase64 = bytesToBase64(tag);
  const ciphertextBase64 = bytesToBase64(ciphertext);

  const macInput = new TextEncoder().encode(
    `1|${PBKDF2_ITERATIONS}|${saltBase64}|${ivBase64}|${tagBase64}|${ciphertextBase64}`,
  );
  const macBytes = new Uint8Array(
    await globalThis.crypto.subtle.sign('HMAC', hmacKey, macInput as BufferSource),
  );

  return {
    formatVersion: 1,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltBase64,
    ivBase64,
    tagBase64,
    ciphertextBase64,
    hmacSha256Base64: bytesToBase64(macBytes),
    createdAt: Date.now(),
  };
}

export async function decryptConfigBackup<T>(
  envelope: EncryptedConfigEnvelope,
  passphrase: string,
): Promise<T> {
  if (envelope.formatVersion !== 1 || envelope.algorithm !== 'AES-256-GCM') {
    throw new Error('Unsupported encrypted backup format');
  }
  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const tag = base64ToBytes(envelope.tagBase64);
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);
  const expectedMac = base64ToBytes(envelope.hmacSha256Base64);

  const { aesKey, hmacKey } = await deriveAesKeyAndHmacKey(passphrase, salt, envelope.iterations);

  const macInput = new TextEncoder().encode(
    `${envelope.formatVersion}|${envelope.iterations}|${envelope.saltBase64}|${envelope.ivBase64}|${envelope.tagBase64}|${envelope.ciphertextBase64}`,
  );
  const macValid = await globalThis.crypto.subtle.verify(
    'HMAC',
    hmacKey,
    expectedMac as BufferSource,
    macInput as BufferSource,
  );
  if (!macValid) {
    throw new Error('Backup integrity check failed (wrong passphrase or tampered file)');
  }

  const combined = new Uint8Array(ciphertext.length + tag.length);
  combined.set(ciphertext, 0);
  combined.set(tag, ciphertext.length);

  const plaintext = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, tagLength: 128 },
    aesKey,
    combined as BufferSource,
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export function fingerprintEnvelope(envelope: EncryptedConfigEnvelope): string {
  return bytesToHex(base64ToBytes(envelope.hmacSha256Base64)).slice(0, 12).toUpperCase();
}
