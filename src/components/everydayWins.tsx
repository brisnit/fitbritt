import { useState } from 'react';
import { addDays, formatDate, relativeDay } from '../domain/dates';
import { useApp } from '../state/app';
import { Button, Choices, Field, LinkText, Section, Stepper, Txt } from './ui';

const ideas = [
  'Getting up from a chair felt easier',
  'I could bend my knees more comfortably',
  'I walked farther',
  'I felt less tired after a workout',
  'A new movement felt more natural',
  'I finished my first kettlebell workout',
].map(label => ({ id: label, label }));

export function EverydayWins() {
  const { s, actions, attempt } = useApp();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [date, setDate] = useState(actions.todayKey);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = actions.todayKey();
  const wins = s.milestones.filter(m => m.kind === 'personal' && m.achievedOn)
    .sort((a, b) => b.achievedOn!.localeCompare(a.achievedOn!));

  async function save() {
    setBusy(true);
    try {
      if (await attempt(() => actions.recordWin(text, date))) {
        setExpanded(true);
        setWriting(false);
      }
    } finally { setBusy(false); }
  }

  return <Section title="What I Can Do Now">
    {writing ? <>
      <Txt>What felt easier? Pick an idea or write your own.</Txt>
      <Choices options={ideas} value={text} onChange={setText} />
      <Field label="My win" value={text} onChangeText={setText} maxLength={140}
        placeholder="I walked to the corner and back" multiline />
      <Stepper label="Day" value={relativeDay(date, today)}
        onMinus={() => setDate(addDays(date, -1))}
        onPlus={() => date < today && setDate(addDays(date, 1))} />
      <Button title="Save win" disabled={busy || !text.trim()} onPress={save} />
      <LinkText title="Cancel" onPress={() => setWriting(false)} />
    </> : <>
      {!wins.length && <Txt color="muted">What feels easier than it used to? Even getting out of a chair more comfortably counts.</Txt>}
      <Button title="Add a win" kind="secondary" onPress={() => {
        setText(''); setDate(today); setWriting(true);
      }} />
      {(expanded ? wins : wins.slice(0, 3)).map(m =>
        <Txt key={m.id}><Txt color="muted" v="small">{formatDate(m.achievedOn!)} · </Txt>{m.title}</Txt>
      )}
      {wins.length > 3 && <LinkText title={expanded ? 'Show fewer' : 'See all wins'} onPress={() => setExpanded(!expanded)} />}
    </>}
  </Section>;
}
