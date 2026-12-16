// Registers an iPhone or builds the app, only after you confirm a personal Apple team.
// Run with `npm run ios:device` or `npm run ios:build`.
// It signs in and lists teams first. Nothing is created at Apple until you type the team's ID.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import guard from './iosGuard.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMANDS = { device: ['device:create'], build: ['build', '--platform', 'ios', '--profile', 'preview'] };
const command = COMMANDS[process.argv[2]];
const stop = (why) => { console.error(`\nStopped. ${why}\nNothing was signed or created.\n`); process.exit(1); };
const ask = async (q) => { const rl = createInterface({ input: process.stdin, output: process.stdout }); const a = await rl.question(q); rl.close(); return a.trim(); };

if (!command) stop('Use "device" or "build".');
if (!process.stdin.isTTY) stop('Run this in a normal terminal, because it asks questions.');
if (existsSync(join(root, 'credentials.json'))) stop('There is a credentials.json here. Remove it so only your own team can be used.');

const eas = realpathSync(execFileSync('/usr/bin/which', ['eas'], { encoding: 'utf8' }).trim());
const clean = guard.childEnv(process.env);
const account = execFileSync(eas, ['whoami'], { cwd: root, env: clean, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n')[0];
const { expo } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
const wrongProject = guard.checkProject(expo, account);
if (wrongProject) stop(wrongProject);
console.log(`\nExpo account:  ${account}\nProject:       @${expo.owner}/${expo.slug}\nBundle ID:     ${expo.ios.bundleIdentifier}\n`);

let cached = null;
try { cached = JSON.parse(readFileSync(join(homedir(), '.app-store/auth/username.json'), 'utf8')).username; } catch { /* none saved */ }
const appleId = await ask('Your PERSONAL Apple ID: ');
const wrongId = guard.checkAppleId(appleId, cached);
if (wrongId) stop(wrongId);

// Sign in with the same code EAS uses, so the password goes only to Apple.
for (const k of Object.keys(process.env)) if (!(k in clean)) delete process.env[k];
process.env.EXPO_APPLE_ID = appleId;
const load = createRequire(eas);
const { authenticateAsync } = load('../build/credentials/ios/appstore/authenticate.js');
const { Teams } = load('@expo/apple-utils');
let team;
try {
  const { team: chosen } = await authenticateAsync({});
  team = (await Teams.getTeamsAsync()).find((t) => t.teamId === chosen.id);
} catch (e) { stop(e instanceof Error ? e.message : String(e)); }
const wrongTeam = guard.checkTeam(team);
if (wrongTeam) stop(`${wrongTeam} You need your own Apple Developer membership.`);

console.log(`\nApple ID:   ${appleId}\nTeam:       ${team.name}\nTeam type:  ${team.type}\nTeam ID:    ${team.teamId}\n`);
if ((await ask(`Is this your own team? Type its ID (${team.teamId}) to continue: `)) !== team.teamId) stop('The team wasn’t confirmed.');

// The tool refuses to sign with any team other than this one.
const run = spawnSync(eas, command, { cwd: root, stdio: 'inherit', env: guard.childEnv(process.env, appleId, team.teamId) });
process.exit(run.status ?? 1);
