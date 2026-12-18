import type { DateKey } from './dates';

/** One gentle question a week, in turn. Answers are saved as wins, so they never depend on the scale. */
export const REFLECTIONS = [
  'What felt a little easier this week than last?',
  'Which movement felt more natural this week?',
  'What did you do this week that you couldn’t do a month ago?',
  'When did you feel steadier or stronger this week?',
  'What are you proud of from this week, however small?',
];
export const reflectionFor = (week: DateKey) => REFLECTIONS[Math.floor(Date.parse(`${week}T12:00:00Z`) / (7 * 86_400_000)) % REFLECTIONS.length];
