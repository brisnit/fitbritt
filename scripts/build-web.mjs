// Builds the web app into dist/, then writes the service worker with the list of files to keep offline.
// Run it with: npm run build:web
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--clear'], { cwd: root, stdio: 'inherit', env: { ...process.env, EXPO_NO_TELEMETRY: '1' } });

// Says which account server this build talks to: only its address, never the key. Production has none.
{
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const host = url ? new URL(url).host : '';
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
  if (key.startsWith('sb_secret_') || /service_role/.test(key)) throw new Error('EXPO_PUBLIC_SUPABASE_KEY is a secret key. Only the publishable key may go in the app.');
  const js = readdirSync(join(dist, '_expo/static/js/web')).map((f) => readFileSync(join(dist, '_expo/static/js/web', f), 'utf8')).join('');
  console.log(host
    ? `Account server: ${host} (in app: ${js.includes(host) ? 'yes' : 'NO'}; key: ${key.startsWith('sb_publishable_') ? 'publishable' : key.startsWith('eyJ') ? 'anon (legacy)' : key ? 'UNEXPECTED' : 'missing'}; env: ${process.env.EXPO_PUBLIC_FITBRITT_ENV || 'production'})`
    : 'Account server: none');
}

const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  .map((f) => '/' + relative(dist, join(f.parentPath, f.name)).split(sep).join('/')).sort();

const code = files.filter((f) => f.endsWith('.js') && f.startsWith('/_expo/'));
if (!code.length) throw new Error('The build has no app code.');
const strays = files.filter((f) => f.endsWith('.wasm') || f.endsWith('.map'));
if (strays.length) throw new Error(`These shouldn't be in the web build: ${strays.join(', ')}`);

// iPhones fetch launch pictures themselves when the app is installed, so they don't need a second copy.
// Exercise clips are saved as they're shown, or downloaded for a workout, never all at once.
const keep = files.filter((f) => !/^\/(index\.html|sw\.js|version\.json|metadata\.json)$/.test(f) && !f.startsWith('/icons/startup-') && !f.startsWith('/media/'));
const hash = createHash('sha256');
for (const f of files.filter((x) => !/^\/(sw\.js|version\.json)$/.test(x))) hash.update(f).update(readFileSync(join(dist, f)));
const worker = readFileSync(join(root, 'web/sw.js'), 'utf8');
const version = hash.update(worker).digest('hex').slice(0, 12);

writeFileSync(join(dist, 'sw.js'), worker.replace("'__VERSION__'", JSON.stringify(version)).replace('__FILES__', JSON.stringify(['/', ...keep])));
const built = new Date().toISOString().slice(0, 10);
writeFileSync(join(dist, 'version.json'), JSON.stringify({ version, built }));
// The page carries its own version, so an installed copy can tell whether it's behind. Added after hashing.
const page = readFileSync(join(dist, 'index.html'), 'utf8');
if (!page.includes('<meta charset="utf-8" />')) throw new Error('index.html changed shape; update build-web.mjs.');
writeFileSync(join(dist, 'index.html'), page.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta name="fitbritt-version" content="${version}" />\n    <meta name="fitbritt-built" content="${built}" />`));
console.log(`Version ${version}, with ${keep.length + 1} files kept offline.`);
