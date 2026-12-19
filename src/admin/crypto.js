// Encryption for the GitHub token stored in this browser.
// AES-256-GCM with a key derived from the admin passphrase using PBKDF2-SHA256.
// The passphrase never leaves the browser and is never stored.

const enc = new TextEncoder();
const dec = new TextDecoder();
const ITERATIONS = 310000;

const toB64 = (bytes) => {
  let s = '';
  new Uint8Array(bytes).forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s);
};
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(passphrase, salt, iterations, usage) {
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  );
}

export async function seal(payload, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, ITERATIONS, ['encrypt']);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payload)));
  return { v: 1, kdf: 'PBKDF2-SHA256', iter: ITERATIONS, salt: toB64(salt), iv: toB64(iv), ct: toB64(data) };
}

export async function open(vault, passphrase) {
  try {
    const key = await deriveKey(passphrase, fromB64(vault.salt), vault.iter, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(vault.iv) }, key, fromB64(vault.ct));
    return JSON.parse(dec.decode(plain));
  } catch {
    // AES-GCM authentication fails on a wrong passphrase or tampered data.
    throw new Error('Wrong passphrase, or the saved vault is damaged.');
  }
}
