import { expiresIn, inviteLink, inviteMessage, mailtoHref, smsHref, tokenFrom } from '@/domain/invite';

const TOKEN = 'abcdefghijklmnopqrstuvwxyzAB-_12';

describe('Gym Ratz invitations', () => {
  test('the token travels in the fragment, which never reaches a server', () => {
    const link = inviteLink('https://fitbritt-preview.example/', TOKEN);
    expect(link).toBe(`https://fitbritt-preview.example/join#${TOKEN}`);
    expect(new URL(link).search).toBe('');
    expect(tokenFrom(link)).toBe(TOKEN);
  });

  test('anything else is not an invitation', () => {
    expect(tokenFrom('https://x.example/join')).toBeNull();
    expect(tokenFrom('https://x.example/other#' + TOKEN)).toBeNull();
    expect(tokenFrom('https://x.example/join#short')).toBeNull();
    expect(tokenFrom('https://x.example/join#' + TOKEN + '<script>')).toBeNull();
    expect(tokenFrom('not a url')).toBeNull();
    expect(() => inviteLink('https://x.example', 'bad token!')).toThrow();
  });

  test('the message carries only a name and the link', () => {
    const text = inviteMessage('  Ava ', 'https://x.example/join#' + TOKEN);
    expect(text.startsWith('Ava wants you')).toBe(true);
    expect(text).toContain('expires in 3 days');
    expect(inviteMessage('', 'L').startsWith('A friend')).toBe(true);
  });

  test('text and email links are encoded for each phone', () => {
    expect(smsHref('Hi & bye', true)).toBe('sms:&body=Hi%20%26%20bye');
    expect(smsHref('Hi', false)).toBe('sms:?body=Hi');
    expect(mailtoHref('Be my partner?', 'Tap: L')).toBe('mailto:?subject=Be%20my%20partner%3F&body=Tap%3A%20L');
  });

  test('expiry reads plainly', () => {
    const now = new Date('2026-12-18T12:00:00Z');
    expect(expiresIn('2026-12-21T12:00:00Z', now)).toBe('Expires in 3 days');
    expect(expiresIn('2026-12-18T13:30:00Z', now)).toBe('Expires in 1 hour');
    expect(expiresIn('2026-12-18T12:20:00Z', now)).toBe('Expires within the hour');
    expect(expiresIn('2026-12-18T11:00:00Z', now)).toBe('Expired');
  });
});
