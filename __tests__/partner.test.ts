import { isPaused, mergeEvents, mine, nextSeq, togetherMilestones, whoseTurn, type LiveEvent } from '@/domain/partner';

const AVA = 'ava';
const BEN = 'ben';
let n = 0;
const ev = (userId: string, seq: number, kind: LiveEvent['kind'], extra: Partial<LiveEvent> = {}): LiveEvent => ({
  id: `${userId}-${seq}`,
  sessionId: 's1',
  userId,
  seq,
  kind,
  createdAt: `2026-12-18T11:00:${String(n++).padStart(2, '0')}Z`,
  ...extra,
});

describe('Gym Ratz partner rules', () => {
  test('a dropped connection never makes duplicates', () => {
    const local = [ev(AVA, 0, 'joined'), ev(AVA, 1, 'set', { exercise: 'Goblet squat' })];
    const server = [local[0], { ...local[1], id: 'resent-copy' }, ev(BEN, 0, 'joined')];
    const merged = mergeEvents(local, server);
    expect(merged).toHaveLength(3);
    expect(merged.filter((e) => e.userId === AVA)).toHaveLength(2);
  });

  test('sequence numbers continue per person', () => {
    const events = [ev(AVA, 0, 'joined'), ev(AVA, 1, 'set'), ev(BEN, 0, 'joined')];
    expect(nextSeq(events, AVA)).toBe(2);
    expect(nextSeq(events, BEN)).toBe(1);
    expect(nextSeq([], AVA)).toBe(0);
  });

  test("a partner's numbers never become yours", () => {
    const events = [ev(AVA, 0, 'set', { load: 20 }), ev(BEN, 0, 'set', { load: 40 })];
    expect(mine(events, AVA).map((e) => e.load)).toEqual([20]);
  });

  test('pause shows as paused, and only until they carry on', () => {
    const events = [ev(BEN, 0, 'pause')];
    expect(isPaused(events, BEN)).toBe(true);
    expect(isPaused(events, AVA)).toBe(false);
    expect(isPaused([...events, ev(BEN, 1, 'resume')], BEN)).toBe(false);
  });

  test('alternating sets take turns and skip someone paused or gone', () => {
    const people: [string, string] = [AVA, BEN];
    const ex = { exercise: 'Row' };
    expect(whoseTurn([], people, 'Row')).toBe(AVA);
    expect(whoseTurn([ev(AVA, 0, 'set', ex)], people, 'Row')).toBe(BEN);
    expect(whoseTurn([ev(AVA, 0, 'set', ex), ev(BEN, 0, 'set', ex)], people, 'Row')).toBe(AVA);
    expect(whoseTurn([ev(AVA, 0, 'set', ex), ev(BEN, 0, 'pause')], people, 'Row')).toBe(AVA);
    expect(whoseTurn([ev(AVA, 0, 'left'), ev(BEN, 0, 'pause')], people, 'Row')).toBeNull();
  });

  test('milestones count workouts together, and a month means four weeks in a row', () => {
    expect(togetherMilestones([])).toEqual([]);
    expect(togetherMilestones(['2026-12-01']).map((m) => m.id)).toEqual(['first']);
    const weekly = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-25'];
    expect(togetherMilestones(weekly).map((m) => m.id)).toEqual(['first', 'five', 'month']);
    const gap = ['2026-11-02', '2026-11-09', '2026-11-23', '2026-11-30'];
    expect(togetherMilestones(gap).map((m) => m.id)).toEqual(['first']);
  });
});
