// Rules that keep this personal app on a personal Apple team. Pure, so they can be tested.
const EXPECTED = { owner: 'brisnit', slug: 'fitbritt', bundleId: 'com.brisnit.fitbritt', projectId: '96086038-be5a-4645-9292-fbd4b94aa8f0' };

/** Each returns a reason to stop, or null when it's fine. */
function checkProject(expo, account) {
  if (account !== EXPECTED.owner) return `You're signed in to Expo as "${account}". Sign in as "${EXPECTED.owner}".`;
  const found = { owner: expo.owner, slug: expo.slug, bundleId: expo.ios?.bundleIdentifier, projectId: expo.extra?.eas?.projectId };
  const wrong = Object.keys(EXPECTED).find((k) => found[k] !== EXPECTED[k]);
  return wrong ? `app.json has ${wrong} "${found[wrong]}", but it should be "${EXPECTED[wrong]}".` : null;
}

function checkAppleId(typed, cached) {
  const id = typed.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) return 'Type your full personal Apple ID, like name@example.com.';
  if (cached && id === cached.trim().toLowerCase()) return 'That is the Apple ID saved on this Mac by another project. Use your personal one.';
  return null;
}

function checkTeam(team) {
  if (!team) return 'Apple didn’t return a team for this account.';
  return String(team.type).toLowerCase() === 'individual' ? null : `"${team.name}" is a ${team.type} team, not a personal (Individual) one.`;
}

/** Drops Apple and Expo credentials set elsewhere on this computer, then pins the ones just confirmed. */
function childEnv(env, appleId, teamId) {
  const clean = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(EXPO_APPLE_|EXPO_ASC_|EXPO_TOKEN$|FASTLANE_)/.test(k)));
  return { ...clean, ...(appleId && { EXPO_APPLE_ID: appleId }), ...(teamId && { EXPO_APPLE_TEAM_ID: teamId }) };
}

module.exports = { EXPECTED, checkProject, checkAppleId, checkTeam, childEnv };
