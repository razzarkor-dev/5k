// Copies the server variables from .env.local (gitignored) into the Vercel project (Production).
//   node scripts/vercel-env.mjs
// Needs the Vercel CLI logged in and the folder linked (vercel link). Values go through stdin, never the command line.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const NAMES = [
  'QSTASH_TOKEN', 'QSTASH_CURRENT_SIGNING_KEY', 'QSTASH_NEXT_SIGNING_KEY',
  'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT', 'APP_URL',
];

const env = Object.fromEntries(
  fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
);

const missing = NAMES.filter((n) => !env[n]);
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(', ')}`);
  process.exit(1);
}

const run = (args, input) => spawnSync('vercel', args, { input, encoding: 'utf8', shell: process.platform === 'win32' });

for (const name of NAMES) {
  run(['env', 'rm', name, 'production', '--yes']); // ignore "not found"
  const r = run(['env', 'add', name, 'production'], env[name]);
  console.log(`${r.status === 0 ? '✓' : '✗'} ${name}${r.status === 0 ? '' : `: ${(r.stderr || r.stdout).trim().split('\n').pop()}`}`);
}
console.log('\nDone. Redeploy so the functions see them:  vercel --prod   (or push a commit)');
