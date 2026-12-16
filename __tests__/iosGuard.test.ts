import app from '../app.json';
import { checkAppleId, checkProject, checkTeam, childEnv } from '../scripts/iosGuard';

it('builds only the personal project, from the personal Expo account', () => {
  expect(checkProject(app.expo, 'brisnit')).toBeNull();
  expect(checkProject(app.expo, 'someone-else')).toContain('someone-else');
  expect(checkProject({ ...app.expo, owner: 'another-org' }, 'brisnit')).toContain('owner');
  expect(checkProject({ ...app.expo, ios: { bundleIdentifier: 'org.other.app' } }, 'brisnit')).toContain('bundleId');
});
it('never accepts a blank or previously saved Apple ID', () => {
  expect(checkAppleId('', 'old@work.example')).not.toBeNull();
  expect(checkAppleId(' Old@Work.example ', 'old@work.example')).not.toBeNull();
  expect(checkAppleId('me@home.example', 'old@work.example')).toBeNull();
});
it('accepts only an Individual Apple team', () => {
  expect(checkTeam({ name: 'Me', type: 'Individual' })).toBeNull();
  for (const type of ['Company/Organization', 'In-House', undefined]) expect(checkTeam({ name: 'Org', type })).not.toBeNull();
  expect(checkTeam(undefined)).not.toBeNull();
});
it('ignores credentials left in the environment and pins the confirmed team', () => {
  const env = childEnv({ PATH: '/bin', EXPO_APPLE_TEAM_ID: 'OTHER', EXPO_ASC_KEY_ID: 'x', EXPO_TOKEN: 't' }, 'me@home.example', 'MINE');
  expect(env).toEqual({ PATH: '/bin', EXPO_APPLE_ID: 'me@home.example', EXPO_APPLE_TEAM_ID: 'MINE' });
});
