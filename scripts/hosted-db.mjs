// Applies supabase/migrations to FitBritt's own hosted project, and nothing else.
//   node scripts/hosted-db.mjs status   which migrations the hosted project has
//   node scripts/hosted-db.mjs plan     what a push would apply (changes nothing)
//   node scripts/hosted-db.mjs push     applies them
//   node scripts/hosted-db.mjs schema <file> [schemas]  saves the structure (no data) of public, or the named schemas, to <file>
// The password comes from supabase/.env.hosted.local (git-ignored) and never appears in output.
// No `supabase login` or `link`: that would sign the CLI in to every organization on the account.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REF = 'hhpbvhtvctqvoiiifoih'; // FitBritt's project, in the FitBritt organization
const POOLER = 'aws-0-us-east-2.pooler.supabase.com:5432'; // session pooler: works on IPv4
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'supabase/.env.hosted.local');
const settings = `https://supabase.com/dashboard/project/${REF}/database/settings`;

const mode = process.argv[2];
const args = {
  status: ['migration', 'list'],
  plan: ['db', 'push', '--dry-run'],
  push: ['db', 'push', '--yes'],
  schema: process.argv[3] && ['db', 'dump', '--schema', process.argv[4] ?? 'public', '-f', process.argv[3]],
}[mode];
if (!args) {
  console.error('Use: node scripts/hosted-db.mjs status | plan | push | schema <file> [schemas]');
  process.exit(2);
}

const line = existsSync(file) ? /^SUPABASE_DB_PASSWORD=(.*)$/m.exec(readFileSync(file, 'utf8')) : null;
const password = line ? line[1].trim() : '';
if (!password) {
  console.error(`No database password yet. Put it in supabase/.env.hosted.local after SUPABASE_DB_PASSWORD=\nGet or reset it at ${settings}`);
  process.exit(1);
}

const encoded = encodeURIComponent(password);
const url = `postgresql://postgres.${REF}:${encoded}@${POOLER}/postgres`;
const hide = (text) => [url, encoded, password].reduce((t, s) => t.split(s).join('•••'), text);

console.log(`FitBritt hosted project ${REF}: ${mode}`);
const run = spawn('supabase', [...args, '--db-url', url], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
run.stdout.on('data', (d) => process.stdout.write(hide(d.toString())));
run.stderr.on('data', (d) => process.stderr.write(hide(d.toString())));
run.on('close', (code) => process.exit(code ?? 1));
