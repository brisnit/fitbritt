export type RoughChoice = 'eat' | 'ate-more' | 'no-workout' | 'overwhelmed' | 'simpler' | 'encourage';
export type RoughAction =
  | 'what-to-eat' | 'easy-meals' | 'move-workout' | 'short-workout' | 'rest-today' | 'simplify-day'
  | 'reduce-notifications' | 'pause-notifications' | 'another-line' | 'done' | 'focus-water' | 'focus-meal' | 'focus-walk' | 'focus-rest';

export interface RoughReply { title: string; body: string; actions: { id: RoughAction; label: string }[] }

export const ROUGH_OPENING = (name: string) => ({
  title: `Hey${name ? ` ${name}` : ''}. You’re still in this.`,
  body: 'You don’t have to fix everything today. Let’s make the next decision a little easier.',
});

export const ROUGH_CHOICES: { id: RoughChoice; label: string }[] = [
  { id: 'eat', label: 'Help me figure out what to eat' },
  { id: 'ate-more', label: 'I already ate more than I planned' },
  { id: 'no-workout', label: 'I don’t feel like working out' },
  { id: 'overwhelmed', label: 'I’m overwhelmed' },
  { id: 'simpler', label: 'I need a simpler day' },
  { id: 'encourage', label: 'I just need some encouragement' },
];

export const ENCOURAGEMENT = [
  'You opened this on a hard day. That’s the whole skill, and you already have it.',
  'Nothing you’ve built is gone. Every workout you’ve done still happened.',
  'A hard day is part of doing this for real. It isn’t the end of it.',
  'You don’t need motivation right now. You need one easy next step, or some rest.',
  'Talk to yourself the way you’d talk to a friend having this day.',
];

export function roughReply(choice: RoughChoice, ctx: { gymDay: boolean; line: number }): RoughReply {
  switch (choice) {
    case 'eat':
      return { title: 'Let’s make food easy.', body: 'Nothing fancy. Pick something quick that sounds good and call it a win.', actions: [{ id: 'easy-meals', label: 'Show me three easy options' }, { id: 'what-to-eat', label: 'Ask me a couple of questions' }] };
    case 'ate-more':
      return { title: 'That’s okay.', body: 'Your next meal is another opportunity. Let’s keep it simple. No skipping, no making up for it.', actions: [{ id: 'easy-meals', label: 'Pick a simple next meal' }, { id: 'done', label: 'Got it' }] };
    case 'no-workout':
      return {
        title: ctx.gymDay ? 'One missed workout doesn’t erase your progress.' : 'Nothing’s scheduled today. Rest counts.',
        body: ctx.gymDay ? 'Want to move it to another day?' : 'Enjoy the day off.',
        actions: ctx.gymDay
          ? [{ id: 'move-workout', label: 'Move it to another day' }, { id: 'short-workout', label: 'Do a short version' }, { id: 'rest-today', label: 'Rest today' }]
          : [{ id: 'done', label: 'Okay' }],
      };
    case 'overwhelmed':
      return {
        title: 'Let’s choose one manageable thing for today.', body: 'Just one. Everything else can wait.',
        actions: [{ id: 'focus-meal', label: 'Eat one good meal' }, { id: 'focus-walk', label: 'Step outside for 5 minutes' }, { id: 'focus-water', label: 'Have a glass of water' }, { id: 'focus-rest', label: 'Get to bed on time' }],
      };
    case 'simpler':
      return { title: 'Done. Today just got lighter.', body: 'Meals and one check-in tonight. The gym is optional, and tomorrow goes back to normal.', actions: [{ id: 'reduce-notifications', label: 'Send fewer reminders today' }, { id: 'pause-notifications', label: 'Pause reminders today' }, { id: 'done', label: 'Keep reminders on' }] };
    case 'encourage':
      return { title: 'You’re still here.', body: ENCOURAGEMENT[ctx.line % ENCOURAGEMENT.length], actions: [{ id: 'another-line', label: 'Tell me another' }, { id: 'done', label: 'Thanks' }] };
  }
}

export const FOCUS_LABEL: Partial<Record<RoughAction, string>> = {
  'focus-meal': 'Eat one good meal', 'focus-walk': 'Step outside for 5 minutes', 'focus-water': 'Have a glass of water', 'focus-rest': 'Get to bed on time',
};

/** Shown quietly under every reply. */
export const SUPPORT_NOTE = 'If it feels like more than a rough day, you deserve real support. In the US you can call or text 988 at any hour.';
