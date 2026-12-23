// node run.cjs [chrome|webkit ...] : builds the preview app against the LOCAL Supabase copy, serves it,
// runs the account test in each browser, then stops the server and rebuilds the plain app.
// Needs `supabase start` first. Never points at the hosted project.
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const R = path.join(__dirname, '..');
const browsers = process.argv.slice(2).length ? process.argv.slice(2) : ['chrome', 'webkit'];

const env = Object.fromEntries(cp.execFileSync('supabase', ['status', '-o', 'env'], { cwd: R }).toString()
  .split('\n').map((l) => /^([A-Z_]+)="?(.*?)"?$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]));
if (env.API_URL !== 'http://127.0.0.1:55321') throw new Error('Local Supabase is not running on 55321: run `supabase start`.');

const build = (extra) => cp.execFileSync('npm', ['run', 'build:web'], { cwd: R, stdio: 'ignore', env: { ...process.env, ...extra } });
console.log('Building the preview app against the local copy…');
build({ EXPO_PUBLIC_SUPABASE_URL: env.API_URL, EXPO_PUBLIC_SUPABASE_KEY: env.ANON_KEY, EXPO_PUBLIC_FITBRITT_ENV: 'preview' });
const out = path.join(__dirname, '.build');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(R, 'dist'), out, { recursive: true });

const server = cp.spawn(process.execPath, [path.join(__dirname, 'serve.cjs'), '4200', out], { stdio: 'ignore' });
let failed = false;
try {
  cp.execSync('sleep 1');
  for (const b of browsers) {
    console.log(`\n── ${b} ──`);
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'accounts.cjs'), b], { stdio: 'inherit' });
    if (r.status !== 0) failed = true;
  }
} finally {
  server.kill();
  console.log('\nRebuilding the plain app (no account server)…');
  build({});
}
process.exit(failed ? 1 : 0);
