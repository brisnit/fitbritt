// Checks FitBritt's hosted project from the outside, as a signed-out visitor, with the publishable key only.
// Changes nothing and creates nothing.
//   FITBRITT_PUBLISHABLE_KEY=sb_publishable_… node scripts/hosted-check.mjs
// FITBRITT_URL points it at the local copy instead, for testing the check itself.
const URL = process.env.FITBRITT_URL ?? 'https://hhpbvhtvctqvoiiifoih.supabase.co';
const KEY = process.env.FITBRITT_PUBLISHABLE_KEY;
if (!KEY?.startsWith('sb_publishable_') && !process.env.FITBRITT_URL) {
  console.error('Set FITBRITT_PUBLISHABLE_KEY to the publishable key (sb_publishable_…). Never a secret key.');
  process.exit(2);
}

let fails = 0;
const ok = (pass, what, got) => {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${what}${pass ? '' : ` (got ${got})`}`);
  if (!pass) fails++;
};
const refused = (r) => (r.status === 401 || r.status === 403) && r.body.includes('42501');
const call = async (path, init = {}) => {
  const res = await fetch(URL + path, { ...init, headers: { apikey: KEY, 'content-type': 'application/json', ...init.headers } });
  return { status: res.status, body: await res.text() };
};

const health = await call('/auth/v1/health');
ok(health.status === 200, 'sign-in service answers', health.status);

// Tables exist, but RLS shows a signed-out visitor nothing.
for (const table of ['profiles', 'private_backups', 'invitations', 'partnerships', 'shared_workouts']) {
  const r = await call(`/rest/v1/${table}?select=*&limit=1`);
  ok(r.status === 200 && r.body === '[]', `${table} exists and shows a visitor nothing`, `${r.status} ${r.body.slice(0, 80)}`);
}

const save = await call('/rest/v1/rpc/save_backup', {
  method: 'POST',
  body: JSON.stringify({ expected: 0, salt: 'x', iv: 'x', wrapped_key: 'x', key_iv: 'x', ciphertext: 'x' }),
});
ok(refused(save), 'a visitor cannot save a backup', `${save.status} ${save.body.slice(0, 80)}`);

const invite = await call('/rest/v1/rpc/create_invitation', { method: 'POST', body: '{}' });
ok(refused(invite), 'a visitor cannot create an invitation', `${invite.status} ${invite.body.slice(0, 80)}`);

const photo = await call('/storage/v1/object/public/avatars/anything.jpg');
ok(photo.status !== 200, 'profile photos have no public address', photo.status);

const todos = await call('/rest/v1/todos?select=*&limit=1');
ok(todos.status === 404, 'no sample todos table', todos.status);

console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
