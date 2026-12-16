import { addDays, daysBetween, formatDate, relativeDay, type DateKey } from './dates';
import { formatWeight } from './units';
import type { DayState, HealthRestrictions, Meal, MealLog, MoodEntry, Units, WorkoutSession, WorkoutTemplate } from './types';
import type { WeightSummary } from './weight';
import type { Gate } from './safety';

export interface CoachFacts {
  name: string; today: DateKey; units: Units; hideWeight: boolean;
  week: { visits: number; target: number }; sessions: readonly WorkoutSession[]; logs: readonly MealLog[];
  moods: readonly MoodEntry[]; days: readonly DayState[]; activeDates: DateKey[];
  weight: WeightSummary; gate: Gate; gymToday: boolean; nextGymDate: DateKey | null; template: WorkoutTemplate | null;
  nextMeal: { title: string; name: string | null } | null; health: HealthRestrictions; milestonesThisMonth: string[];
  mealById: (id: string) => Meal | undefined;
}
export type CoachLink = { label: string; url: string };
export interface CoachReply { topic: string; text: string; links: CoachLink[] }

const eat: CoachLink = { label: 'What should I eat?', url: '/what-to-eat' };
const workout: CoachLink = { label: 'Open workout', url: '/workout' };
const rough: CoachLink = { label: 'I’m having a rough day', url: '/rough-day' };
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** Observations that are true right now, most useful first. Each one needs real evidence to appear. */
export function insights(f: CoachFacts): CoachReply[] {
  const out: CoachReply[] = [];
  const since = (d: DateKey, n: number) => daysBetween(d, f.today) >= 0 && daysBetween(d, f.today) < n;
  const last = f.activeDates.filter((d) => d < f.today).at(-1);
  if (last && daysBetween(last, f.today) >= 3) {
    out.push({ topic: 'return', text: `It’s good to see you${f.name ? `, ${f.name}` : ''}. Nothing to catch up on. Let’s pick one thing for today.`, links: [eat] });
  }
  if (f.gate.mode === 'hold') out.push({ topic: 'hold', text: 'Exercise is on pause until you’ve been checked out. Food and rest are plenty for now.', links: [{ label: 'Health and safety', url: '/health' }] });
  if (f.week.target > 0 && f.week.visits >= f.week.target) {
    out.push({ topic: 'week-complete', text: `You’ve made it to the gym ${times(f.week.visits)} this week. That’s the consistency we’re building.`, links: [] });
  } else if (f.week.visits > 0) {
    out.push({ topic: 'week-progress', text: `${f.week.target > 0 ? `${f.week.visits} of ${f.week.target} gym visits` : `${f.week.visits} gym ${f.week.visits === 1 ? 'visit' : 'visits'}`} so far this week. You’re on your way.`, links: [] });
  }
  const evenings = f.moods.filter((m) => since(m.date, 14) && (m.mood === 'low' || m.mood === 'rough') && m.source === 'evening').length
    + f.days.filter((d) => d.rough && since(d.date, 14)).length;
  if (evenings >= 2) out.push({ topic: 'evenings', text: 'Evenings have been a little difficult lately. Want to plan something satisfying after dinner?', links: [{ label: 'Something sweet', url: '/sweet' }] });

  const eaten = f.logs.filter((l) => since(l.date, 21) && l.mealId && l.kind !== 'skipped').map((l) => f.mealById(l.mealId!)).filter((m) => !!m);
  const themes = ([['bowl', 'bowls'], ['taco', 'tacos'], ['sandwich', 'sandwiches'], ['pasta', 'pasta'], ['salad', 'salads'], ['burrito', 'burritos']] as const)
    .map(([word, label]) => ({ label, n: eaten.filter((m) => m.name.toLowerCase().includes(word)).length })).sort((a, b) => b.n - a.n)[0];
  if (themes.n >= 3) out.push({ topic: 'taste', text: `You seem to enjoy ${themes.label}. Want to add a few more to next week’s menu?`, links: [{ label: 'Plan my week', url: '/plan-week' }] });

  if (!f.hideWeight && f.weight.weekly !== null && Math.abs(f.weight.weekly) >= 0.2 && f.week.visits > 0 && f.weight.weekly > 0) {
    out.push({ topic: 'weight', text: 'Your weight has fluctuated this week, but you’ve kept showing up. Let’s look at the longer trend.', links: [{ label: 'See the trend', url: '/progress' }] });
  }
  const recent = f.sessions.filter((s) => s.mode === 'short' && since(s.date, 14) && s.status !== 'active').length;
  if (recent >= 2) out.push({ topic: 'short', text: 'Short workouts have been working for you. They count just as much.', links: [] });
  if (!out.length) out.push({ topic: 'start', text: 'I’ll learn what works for you as you go. For now, let’s just make the next decision a little easier.', links: [eat] });
  return out;
}

export type Question = 'eat' | 'workout' | 'how' | 'back' | 'simpler' | 'month';
export const QUESTIONS: { id: Question; label: string }[] = [
  { id: 'eat', label: 'What should I eat?' }, { id: 'workout', label: 'What’s my workout today?' }, { id: 'how', label: 'How am I doing?' },
  { id: 'back', label: 'Help me get back on track.' }, { id: 'simpler', label: 'Give me a simpler option.' }, { id: 'month', label: 'What have I accomplished this month?' },
];

const URGENT = /\b(chest (pain|discomfort|tight\w*|pressure)|can'?t breathe|trouble breathing|short(ness)? of breath|faint(ed|ing)?|passed out|dizz\w+|stroke|heart attack)\b/i;
const CRISIS = /\b(suicid\w*|kill myself|end (it all|my life)|don'?t want to (live|be here)|self.?harm|hurt myself)\b/i;
const MEDICAL = /\b(medication|medicine|dose|dosage|insulin|blood pressure|heart rate|ozempic|wegovy|zepbound|metformin|fasting|fast for|calories?|diagnos\w*)\b/i;
const MATCH: [Question, RegExp][] = [
  ['month', /\b(month|accomplish|achieved?|so far)\b/i], ['back', /\b(back on track|fell off|slipp?ed|start over|missed|gave up|quit|messed up|blew it|binge\w*|overate)\b/i],
  ['simpler', /\b(simpl\w+|easier|too much|overwhelm\w*|tired|exhausted|no energy|busy|stress\w*)\b/i], ['workout', /\b(work ?out|gym|exercise|lift|training|sets?|machine)\b/i],
  ['eat', /\b(eat|food|hungry|breakfast|lunch|dinner|snack|dessert|sweet|craving|meal|cook)\b/i], ['how', /\b(how am i|doing|progress|weight|trend|working)\b/i],
];

export function answer(q: Question, f: CoachFacts): CoachReply {
  switch (q) {
    case 'eat':
      return f.nextMeal?.name
        ? { topic: q, text: `${f.nextMeal.title} is ${f.nextMeal.name.toLowerCase()}. If that doesn’t sound right, answer three quick questions and I’ll find three options.`, links: [{ label: 'See today', url: '/' }, eat] }
        : { topic: q, text: 'Nothing’s planned for your next meal. Answer three quick questions and I’ll find three options.', links: [eat] };
    case 'workout': {
      if (f.gate.mode !== 'open') return { topic: q, text: f.gate.body, links: [{ label: 'Health and safety', url: '/health' }] };
      if (f.gymToday && f.template) return { topic: q, text: `${f.template.name}: ${f.template.focus.toLowerCase()}, ${f.template.items.length} exercises. Short on time? There’s a short version too.`, links: [workout] };
      return { topic: q, text: f.nextGymDate ? `Today’s a rest day, and rest is part of it. Your next workout is ${relativeDay(f.nextGymDate, f.today).toLowerCase() === 'tomorrow' ? 'tomorrow' : `on ${relativeDay(f.nextGymDate, f.today)}`}.` : 'You don’t have workout days set. You can pick some whenever you like.', links: [workout] };
    }
    case 'how': {
      const active = f.activeDates.filter((d) => daysBetween(d, f.today) < 14 && d <= f.today).length;
      const parts = [f.week.target > 0 ? `You’ve been to the gym ${f.week.visits} of ${f.week.target} times this week.` : `You’ve been to the gym ${times(f.week.visits)} this week.`.replace('0 times', 'no times'), `You checked in on ${active} of the last 14 days.`];
      const { monthly } = f.weight;
      if (!f.hideWeight && monthly !== null) {
        parts.push(Math.abs(monthly) < 0.25 ? 'Your monthly weight average is steady.' : `Your weekly average is ${monthly < 0 ? 'down' : 'up'} ${formatWeight(Math.abs(monthly), f.units)} from a month ago.`);
      }
      parts.push(active > 0 ? 'Coming back is what counts, and you keep doing it.' : 'Today’s a good day to begin.');
      return { topic: q, text: parts.join(' '), links: [{ label: 'See progress', url: '/progress' }] };
    }
    case 'back':
      return { topic: q, text: 'You’re not off track. You’re on a normal, uneven path like everyone else. There’s nothing to make up for. Let’s start with your next meal, and the rest of the day can stay as it is.', links: [eat, rough] };
    case 'simpler':
      return { topic: q, text: f.gymToday && f.gate.mode === 'open' ? 'Two ways to lighten today: do the short workout, with three exercises and two sets each, or move it to another day. For food, pick something that takes five minutes.' : 'Let’s shrink today to one easy meal and an early night. That’s enough.', links: [{ label: 'Make today simpler', url: '/rough-day?choice=simpler' }, eat] };
    case 'month': {
      const month = f.today.slice(0, 7);
      const visits = new Set(f.sessions.filter((s) => s.status !== 'active' && s.date.startsWith(month)).map((s) => s.date)).size;
      const meals = f.logs.filter((l) => l.date.startsWith(month) && l.kind !== 'skipped').length;
      const days = f.activeDates.filter((d) => d.startsWith(month)).length;
      if (!days) return { topic: q, text: 'This month is still wide open. One small thing today puts something on the board.', links: [] };
      return { topic: q, text: [`Since ${formatDate(`${month}-01`, 'short')}: ${visits} gym ${visits === 1 ? 'visit' : 'visits'}, ${meals} ${meals === 1 ? 'meal' : 'meals'} checked in, and you showed up on ${days} ${days === 1 ? 'day' : 'days'}.`, ...(f.milestonesThisMonth.length ? [`You also reached: ${f.milestonesThisMonth.join(', ')}.`] : [])].join(' '), links: [{ label: 'See progress', url: '/progress' }] };
    }
  }
}

/** Understands typed messages with simple patterns. Safety always wins over everything else. */
export function respond(text: string, f: CoachFacts): CoachReply {
  const t = text.replace(/’/g, '\'');
  if (CRISIS.test(t)) return { topic: 'crisis', text: 'I’m really glad you told me. This is bigger than an app, and you deserve a real person right now. In the US, call or text 988 any time, day or night. If you’re in danger, call 911 or your local emergency number.', links: [{ label: 'Call 988', url: 'tel:988' }, { label: 'Call 911', url: 'tel:911' }] };
  if (URGENT.test(t)) return { topic: 'urgent', text: 'Please stop what you’re doing and sit down somewhere safe. If this is happening now, or it’s severe or not settling, call 911 or your local emergency number. Don’t drive yourself.', links: [{ label: 'Call 911', url: 'tel:911' }, { label: 'Pause my workouts', url: '/stop-workout' }] };
  if (MEDICAL.test(t)) return { topic: 'medical', text: 'That’s one for your clinician. I can’t advise on medication, heart rate, fasting or calorie targets. I can help with meals, workouts and keeping the day simple.', links: [eat] };
  const q = MATCH.find(([, re]) => re.test(t))?.[0];
  return q ? answer(q, f) : { topic: 'fallback', text: 'I’m a simple coach, so I may have missed that. I’m best with food, today’s workout, how you’re doing, or making today easier.', links: [eat, rough] };
}

/**
 * The seam for a future AI coach. A remote provider must live behind your own server (no keys in the app)
 * and may only be used when the user has explicitly agreed to share data.
 */
export interface CoachProvider {
  readonly id: string;
  readonly sendsDataOffDevice: boolean;
  reply(text: string, facts: CoachFacts): Promise<CoachReply>;
}
export const localCoach: CoachProvider = { id: 'local', sendsDataOffDevice: false, reply: async (text, facts) => respond(text, facts) };

export function selectCoach(remote: CoachProvider | null, consent: boolean): CoachProvider {
  return remote && (consent || !remote.sendsDataOffDevice) ? remote : localCoach;
}

export const nextGymDay = (today: DateKey, isGym: (d: DateKey) => boolean): DateKey | null =>
  Array.from({ length: 14 }, (_, i) => addDays(today, i + 1)).find(isGym) ?? null;
