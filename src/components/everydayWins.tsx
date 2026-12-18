import { useState } from 'react';
import { View } from 'react-native';
import { space } from '../theme';
import { addDays, formatDate, relativeDay, weekStart } from '../domain/dates';
import { reflectionFor } from '../domain/wins';
import { MOVEMENTS, movementDef } from '../domain/movement';
import type { Movement } from '../domain/types';
import { useApp } from '../state/app';
import { Button, Choices, Field, LinkText, Section, Stepper, Txt } from './ui';

/** Everyday wins, each linked to the movement it reflects where there is one. */
const IDEAS: { label: string; movement: Movement | null }[] = [
  ...MOVEMENTS.map(m => ({ label: m.winPrompt, movement: m.id })),
  { label: 'I could bend my knees more comfortably', movement: null },
  { label: 'I felt less tired after a workout', movement: null },
  { label: 'A new movement felt more natural', movement: null },
  { label: 'I finished my first kettlebell workout', movement: null },
];
const ideas = IDEAS.map(x => ({ id: x.label, label: x.label }));
const MOVEMENT_CHOICES: { id: Movement | 'none'; label: string }[] = [...MOVEMENTS.map(m => ({ id: m.id, label: m.label })), { id: 'none', label: 'None' }];


export function EverydayWins() {
  const { s, actions, attempt } = useApp();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [date, setDate] = useState(actions.todayKey);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reflecting, setReflecting] = useState(false);
  const [movement, setMovement] = useState<Movement | null>(null);
  const today = actions.todayKey();
  const wins = s.milestones.filter(m => m.kind === 'personal' && m.achievedOn)
    .sort((a, b) => b.achievedOn!.localeCompare(a.achievedOn!));
  const week = weekStart(today);
  const reflection = reflectionFor(week);
  const thisWeek = wins.some(m => m.achievedOn! >= week);
  const earliest = addDays(today, -365);

  async function save() {
    setBusy(true);
    try {
      if (await attempt(() => actions.recordWin(text, date, movement))) {
        setExpanded(true);
        setWriting(false);
        setReflecting(false);
      }
    } finally { setBusy(false); }
  }

  return <Section title="What I Can Do Now">
    {writing ? <>
      <Txt>{reflecting ? reflection : 'What felt easier? Pick an idea or write your own.'}</Txt>
      <Choices options={ideas} value={text} onChange={(t) => { setText(t); setMovement(IDEAS.find(x => x.label === t)?.movement ?? null); }} />
      <Field label="My win" value={text} onChangeText={setText} maxLength={140}
        placeholder="I walked to the corner and back" multiline />
      <Txt v="small" color="muted">Which movement does it relate to? Optional.</Txt>
      <Choices options={MOVEMENT_CHOICES} value={movement ?? 'none'} onChange={(m) => setMovement(m === 'none' ? null : m)} />
      <Stepper label="Day" value={relativeDay(date, today)}
        onMinus={() => date > earliest && setDate(addDays(date, -1))}
        onPlus={() => date < today && setDate(addDays(date, 1))} />
      <Button title="Save win" disabled={busy || !text.trim()} onPress={save} />
      <LinkText title="Cancel" onPress={() => { setWriting(false); setReflecting(false); }} />
    </> : <>
      {!thisWeek && <View style={{ gap: space.s }}>
        <Txt v="caption" color="muted">THIS WEEK’S REFLECTION</Txt>
        <Txt>{reflection}</Txt>
        <LinkText title="Answer it" onPress={() => { setText(''); setMovement(null); setDate(today); setReflecting(true); setWriting(true); }} />
      </View>}
      {!wins.length && <Txt color="muted">What feels easier than it used to? Even getting out of a chair more comfortably counts.</Txt>}
      <Button title="Add a win" kind="secondary" onPress={() => {
        setText(''); setMovement(null); setDate(today); setWriting(true);
      }} />
      {(expanded ? wins : wins.slice(0, 3)).map(m =>
        <Txt key={m.id}><Txt color="muted" v="small">{formatDate(m.achievedOn!)} · </Txt>{m.title}{m.movement ? <Txt color="accentText" v="small"> · {movementDef(m.movement).label}</Txt> : null}</Txt>
      )}
      {wins.length > 3 && <LinkText title={expanded ? 'Show fewer' : 'See all wins'} onPress={() => setExpanded(!expanded)} />}
    </>}
  </Section>;
}
