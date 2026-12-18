// Gym Ratz phase 2: invitations. Pure helpers, not wired into any screen yet.
//
// The token rides in the link's #fragment. Browsers never send the fragment to a server, so it can't end up
// in hosting logs, analytics or a referrer. Only a hash of it is stored, and it works once, for 72 hours,
// and only for someone signed in. Every channel (text, email, share sheet, QR) carries the same link.

const TOKEN = /^[A-Za-z0-9_-]{24,64}$/;

export function inviteLink(origin: string, token: string): string {
  if (!TOKEN.test(token)) throw new Error('That invitation is damaged. Make a new one.');
  return `${origin.replace(/\/+$/, '')}/join#${token}`;
}

/** The token from an invitation link, or null if it isn't one. */
export function tokenFrom(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.pathname.replace(/\/+$/, '') !== '/join') return null;
    const token = u.hash.replace(/^#/, '');
    return TOKEN.test(token) ? token : null;
  } catch { return null; }
}

/** Only the sender's chosen display name. Never anything about health or weight. */
export function inviteMessage(name: string, link: string): string {
  const who = name.trim() || 'A friend';
  return `${who} wants you as their Gym Ratz workout partner on FitBritt. Tap to accept (it works once and expires in 3 days): ${link}`;
}
export const INVITE_SUBJECT = 'Be my Gym Ratz partner?';

/** Opens Messages with the text filled in. iOS wants "&body=", everyone else "?body=". */
export function smsHref(body: string, apple: boolean): string {
  return `sms:${apple ? '&' : '?'}body=${encodeURIComponent(body)}`;
}

export function mailtoHref(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** How long until the invitation stops working, in plain words. */
export function expiresIn(expiresAt: string, now = new Date()): string {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  if (ms <= 0) return 'Expired';
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 48) return `Expires in ${Math.floor(hours / 24)} days`;
  if (hours >= 1) return `Expires in ${hours} hour${hours === 1 ? '' : 's'}`;
  return 'Expires within the hour';
}
