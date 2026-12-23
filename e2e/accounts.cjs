// node accounts.cjs <chrome|webkit> : accounts, encrypted backup, two-device sync, isolation, deletion.
// Fictional people and data only, against the LOCAL Supabase copy. Run it through run.cjs, which builds and serves the app.
const { start } = require('./lib.cjs');
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const kind = process.argv[2] || 'chrome';
const URL = 'http://127.0.0.1:4200';
const MAIL = 'http://127.0.0.1:55324';
const PASS = 'fictional test phrase 42';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const sql = (q) => cp.execFileSync('docker', ['exec', '-i', 'supabase_db_fitbritt-local', 'psql', '-U', 'postgres', '-tAc', q]).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function code(email, after) {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/messages`)).json();
    const m = (list.messages || []).find((x) => x.To.some((t) => t.Address === email) && new Date(x.Created).getTime() > after);
    if (m) { const full = await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json(); return /(\d{6})/.exec(full.Text)[1]; }
    await sleep(500);
  }
  throw new Error('no code for ' + email);
}
const dialogOk = async (t, label = 'OK') => { await t.tap(label, { exact: true }); };
async function signIn(t, email, name) {
  const at = Date.now() - 1000;
  await t.fill('Email', email); await t.tap('Email me a code');
  await t.fill('Code', await code(email, at)); await t.tap('Sign in', { exact: true });
  await t.wait(2500);
  if (name && (await t.text()).includes('What should we call you?')) { await t.fill('Display name', name); await t.tap('Continue'); await t.wait(2000); }
}
const rows = (t, table) => t.page.evaluate((table) => new Promise((res, rej) => {
  const r = indexedDB.open('fitbritt'); r.onerror = rej;
  r.onsuccess = () => { const q = r.result.transaction('rows').objectStore('rows').getAll(); q.onsuccess = () => res(q.result.filter((x) => x.table === table).map((x) => x.row)); };
}), table);

(async () => {
  for (const u of ['ava', 'cal']) sql(`delete from auth.users where email = '${u}@example.test'`);
  // A plain, made-up profile photo.
  const AVATAR = path.join(__dirname, '.tmp', 'fictional-avatar.png');
  if (!fs.existsSync(AVATAR)) {
    fs.mkdirSync(path.dirname(AVATAR), { recursive: true });
    const P = await start(kind, { name: 'avatar' });
    await P.page.setContent('<div style="width:256px;height:256px;background:#c6f432;display:flex;align-items:center;justify-content:center;font:bold 120px sans-serif">A</div>');
    await P.page.locator('div').screenshot({ path: AVATAR }); await P.ctx.close();
  }
  await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE' }).catch(() => {});

  // ── Device C: guest mode makes no account calls at all ──
  const C = await start(kind, { name: 'acctC' });
  const calls = []; C.page.on('request', (r) => { if (r.url().includes(':55321')) calls.push(r.url()); });
  await C.page.goto(URL); await C.ready();
  await C.tap('Start with sample data (preview)'); await C.wait(2500);
  await C.page.goto(URL + '/profile'); await C.ready();
  ok((await C.text()).includes('Optional. Backup, sync and Gym Ratz'), 'guest: Profile offers an optional account');
  await C.page.goto(URL + '/'); await C.ready(); await C.wait(1500);
  ok(calls.length === 0, `guest: no requests to the account server (${calls.length})`);
  await C.ctx.close();

  // ── Device A: sample data, sign up, photo, encrypted backup ──
  const A = await start(kind, { name: 'acctA' });
  await A.page.goto(URL); await A.ready();
  ok((await A.text()).includes('I already have a FitBritt account'), 'onboarding offers signing in');
  await A.tap('Start with sample data (preview)'); await A.wait(3000);
  const weightsA = (await rows(A, 'weights')).length;
  ok(weightsA > 0, `A has fictional sample weigh-ins (${weightsA})`);
  await A.page.goto(URL + '/account'); await A.ready();
  ok((await A.text()).includes('Preview version'), 'preview note is shown');
  await A.tap('Sign in or create an account'); await A.wait(800);
  await signIn(A, 'ava@example.test', 'Ava');
  let tx = await A.text();
  ok(tx.includes('Ava') && tx.includes('ava@example.test'), 'A signed in with display name');
  ok(tx.includes('Nothing from this device has been uploaded'), 'nothing uploaded just by signing in');
  ok(sql("select count(*) from private_backups b join auth.users u on u.id = b.user_id where u.email = 'ava@example.test'") === '0', 'server has no backup before consent');
  const [chooser] = await Promise.all([A.page.waitForEvent('filechooser'), A.tap('Add a photo')]);
  await chooser.setFiles(AVATAR); await A.wait(3000);
  ok((await A.page.getByLabel('Profile photo of Ava').count()) > 0, 'profile photo uploaded and shown');
  ok(sql("select count(*) from storage.objects o join auth.users u on (storage.foldername(o.name))[1] = u.id::text where o.bucket_id = 'avatars' and u.email = 'ava@example.test'") === '1', 'one private photo stored');

  await A.tap('Set up encrypted backup'); await A.wait(800);
  await A.fill('Choose a passphrase', PASS); await A.fill('Type it again', PASS);
  const before = sql("select count(*) from private_backups");
  const off = await A.page.getByRole('button', { name: 'Encrypt and back up' }).last().getAttribute('aria-disabled');
  ok(off === 'true' && sql('select count(*) from private_backups') === before, 'backup button stays off until the consent switch is on');
  await A.tap('Back up my FitBritt data'); await A.tap('Encrypt and back up'); await A.wait(5000);
  ok((await A.text()).includes('Backup is on'), 'backup confirmed'); await dialogOk(A);
  const cipher = sql("select ciphertext from private_backups b join auth.users u on u.id = b.user_id where u.email = 'ava@example.test'");
  ok(cipher.startsWith('g1.') && !cipher.includes('Alex') && !/weigh|workout|"tables"|example\.test/i.test(Buffer.from(cipher.slice(3), 'base64').toString('latin1')), 'server holds only ciphertext');
  ok(!sql("select wrapped_key || salt from private_backups limit 1").includes(PASS), 'passphrase never reaches the server');
  await A.page.goto(URL + '/data'); await A.ready();
  ok((await A.text()).includes('Before your account backup'), 'a local copy was kept before the first upload');
  await A.page.goto(URL + '/account'); await A.ready(); await A.wait(1500);
  ok((await A.text()).includes('Encrypted backup is on'), 'A: backup on');

  // ── Device B: same account, unlock, receives A's data ──
  const B = await start(kind, { name: 'acctB' });
  await B.page.goto(URL); await B.ready();
  await B.tap('I already have a FitBritt account'); await B.wait(800);
  await signIn(B, 'ava@example.test');
  ok((await B.text()).includes('Enter its passphrase'), 'B is asked for the passphrase');
  await B.tap('Unlock and sync'); await B.wait(600);
  await B.fill('Passphrase', 'not the right phrase'); await B.tap('Unlock and sync', { exact: true }); await B.wait(3000);
  ok((await B.text()).includes('doesn’t open this backup'), 'wrong passphrase refused');
  await B.fill('Passphrase', PASS); await B.tap('Unlock and sync', { exact: true }); await B.wait(5000);
  ok((await B.text()).includes('Synced'), 'B unlocked'); await dialogOk(B);
  ok((await rows(B, 'weights')).length === weightsA, `B received A's weigh-ins (${(await rows(B, 'weights')).length})`);
  ok((await rows(B, 'profile'))[0]?.onboardedAt, 'B is set up from the backup, no onboarding needed');

  // B adds a weigh-in; A picks it up when it comes back.
  await B.page.goto(URL + '/log-weight'); await B.ready();
  await B.page.getByLabel(/Weight in/).fill('287.4'); await B.tap('Save', { exact: true }); await B.wait(7000);
  ok((await rows(B, 'weights')).length === weightsA + 1, 'B logged a weigh-in');
  await A.page.goto(URL + '/account'); await A.ready(); await A.tap('Sync now'); await A.wait(4000);
  const aw = await rows(A, 'weights');
  ok(aw.length === weightsA + 1 && aw.some((w) => Math.abs(w.kg - 287.4 * 0.45359237) < 0.01), 'A received B’s weigh-in');
  // A deletes it, B follows.
  const added = aw.find((w) => Math.abs(w.kg - 287.4 * 0.45359237) < 0.01);
  await A.page.goto(URL + `/log-weight?id=${added.id}`); await A.ready();
  await A.tap('Delete this weigh-in'); await A.tap('Delete', { exact: true }); await A.wait(7000);
  await B.page.goto(URL + '/account'); await B.ready(); await B.tap('Sync now'); await B.wait(4000);
  ok((await rows(B, 'weights')).length === weightsA, 'a deletion on A reaches B');

  // Persistent sign-in.
  await A.ctx.close();
  const A2 = await start(kind, { name: 'acctA', fresh: false });
  await A2.page.goto(URL + '/account'); await A2.ready(); await A2.wait(2500);
  tx = await A2.text();
  ok(tx.includes('ava@example.test') && tx.includes('Encrypted backup is on'), 'still signed in and unlocked after closing the browser');

  // ── Isolation: a different account on A2 can't touch Ava's data ──
  await A2.tap('Sign out'); await A2.tap('Sign out', { exact: true }); await A2.wait(1500);
  await A2.page.goto(URL + '/account'); await A2.ready();
  await A2.tap('Sign in or create an account'); await A2.wait(800);
  await signIn(A2, 'cal@example.test', 'Cal');
  await A2.wait(1500);
  ok((await A2.text()).includes('This device belongs to another account'), 'another account sees the device is not its own');
  ok(sql("select count(*) from private_backups b join auth.users u on u.id = b.user_id where u.email = 'cal@example.test'") === '0', 'nothing of Ava’s was uploaded to Cal');

  // Delete Cal's account.
  await A2.tap('Delete my account'); await A2.tap('Continue', { exact: true }); await A2.tap('Delete my account', { exact: true }); await A2.wait(3000);
  ok((await A2.text()).includes('Account deleted'), 'account deleted'); await dialogOk(A2);
  ok(sql("select count(*) from auth.users where email = 'cal@example.test'") === '0', 'Cal is gone from the server');
  ok((await rows(A2, 'weights')).length === weightsA, 'the device kept all its data');

  // ── Erasing B never wipes the backup ──
  const rev = sql("select rev from private_backups b join auth.users u on u.id = b.user_id where u.email = 'ava@example.test'");
  await B.page.goto(URL + '/data'); await B.ready();
  await B.tap('Erase all my data'); await B.tap('Continue', { exact: true }); await B.tap('Erase everything', { exact: true }); await B.wait(6000);
  ok(sql("select rev from private_backups b join auth.users u on u.id = b.user_id where u.email = 'ava@example.test'") === rev, 'backup untouched after erasing a device');
  ok(await B.page.evaluate(() => !localStorage.getItem('fitbritt.account') && !localStorage.getItem('fitbritt.account-link')), 'erased device is signed out and unlinked');

  // 320 px.
  await A2.page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/account', '/sign-in', '/backup-setup']) {
    await A2.page.goto(URL + path); await A2.ready();
    const wide = await A2.page.evaluate(() => document.documentElement.scrollWidth);
    ok(wide <= 320, `${path} fits 320 px (${wide})`);
    await A2.shot('acct' + path.replace('/', '-'));
  }

  const errs = [...A2.errors, ...B.errors].filter((e) => !/favicon|Failed to load resource/.test(e));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  await A2.ctx.close(); await B.ctx.close();
  process.exit(fails ? 1 : 0);
})().catch(async (e) => {
  console.error('CRASH', e);
  for (const d of require('./lib.cjs').open) {
    try { await d.shot('crash-' + d.name); console.error(`── ${d.name} screen ──\n` + (await d.text()).slice(0, 300) + '\nerrors: ' + d.errors.slice(0, 8).join(' | ')); } catch {}
  }
  process.exit(2);
});
