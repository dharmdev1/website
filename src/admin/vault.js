// Session + encrypted storage for the admin connection (owner, repo, branch, token).
// The token is decrypted into memory only while unlocked, and the session locks itself when idle.

import { seal, open } from './crypto.js';

const KEY = 'zi.admin.vault.v1';
const IDLE_MS = 15 * 60 * 1000;
export const MIN_PASSPHRASE = 12;

let session = null; // { config, passphrase }
let idleTimer = 0;
let failures = 0;
const lockListeners = new Set();

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v) => localStorage.setItem(KEY, v);

export const hasVault = () => Boolean(read());
export const isUnlocked = () => Boolean(session);
export const getConfig = () => (session ? { ...session.config } : null);
export const onLock = (fn) => { lockListeners.add(fn); return () => lockListeners.delete(fn); };

function arm() {
  clearTimeout(idleTimer);
  if (session) idleTimer = setTimeout(lock, IDLE_MS);
}
['pointerdown', 'keydown'].forEach((evt) => window.addEventListener(evt, () => { if (session) arm(); }, true));

export function checkPassphrase(pass) {
  if (typeof pass !== 'string' || pass.length < MIN_PASSPHRASE) {
    throw new Error(`Use a passphrase of at least ${MIN_PASSPHRASE} characters.`);
  }
}

export async function createVault(config, passphrase) {
  checkPassphrase(passphrase);
  write(JSON.stringify(await seal(config, passphrase)));
  session = { config: { ...config }, passphrase };
  arm();
}

export async function unlock(passphrase) {
  const raw = read();
  if (!raw) throw new Error('No saved connection on this device.');
  // Slow down repeated wrong guesses on top of the PBKDF2 cost.
  if (failures > 2) await new Promise((r) => setTimeout(r, Math.min(failures, 8) * 800));
  try {
    const config = await open(JSON.parse(raw), passphrase);
    failures = 0;
    session = { config, passphrase };
    arm();
    return { ...config };
  } catch (err) {
    failures += 1;
    throw err;
  }
}

export async function updateConfig(patch) {
  if (!session) throw new Error('Vault is locked.');
  session.config = { ...session.config, ...patch };
  write(JSON.stringify(await seal(session.config, session.passphrase)));
}

export async function changePassphrase(current, next) {
  if (!session) throw new Error('Vault is locked.');
  if (current !== session.passphrase) throw new Error('Current passphrase is wrong.');
  checkPassphrase(next);
  write(JSON.stringify(await seal(session.config, next)));
  session.passphrase = next;
}

export function lock() {
  clearTimeout(idleTimer);
  session = null;
  lockListeners.forEach((fn) => fn());
}

export function forget() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  lock();
}
