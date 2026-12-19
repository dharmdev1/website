// Makes the value for the ADMIN_PASSWORD_HASH setting in Cloudflare, plus a SESSION_SECRET.
// Run:  node tools/hash-password.mjs
// The password is typed here, on your own computer, and is never stored or sent anywhere.
import { webcrypto as crypto } from 'node:crypto';
import readline from 'node:readline';

const ITER = 100000;
const b64 = (u8) => Buffer.from(u8).toString('base64');

function ask(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = rl._writeToOutput;
    rl._writeToOutput = (s) => { if (s.includes(question)) write.call(rl, s); else write.call(rl, ''); };
    rl.question(question, (a) => { rl.close(); process.stdout.write('\n'); resolve(a); });
  });
}

const pw = await ask('Choose a password (at least 12 characters, nothing is shown): ');
const again = await ask('Type it again: ');
if (pw !== again) { console.error('The two passwords do not match.'); process.exit(1); }
if (pw.length < 12) { console.error('Use at least 12 characters.'); process.exit(1); }

const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);

console.log('\nADMIN_PASSWORD_HASH (paste into Cloudflare, as a Secret):');
console.log(`pbkdf2$sha256$${ITER}$${b64(salt)}$${b64(new Uint8Array(bits))}`);
console.log('\nSESSION_SECRET (paste into Cloudflare, as a Secret):');
console.log(b64(crypto.getRandomValues(new Uint8Array(48))));
