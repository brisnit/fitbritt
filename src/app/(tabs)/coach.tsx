import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Linking, View } from 'react-native';
import { TabScreen } from '../../components/tabScreen';
import { Button, Chip, Field, LinkText, Panel, Rise, Section, Txt, Wrap } from '../../components/ui';
import { insights, QUESTIONS, type CoachLink, type CoachReply } from '../../domain/coach';
import { useApp, useNow } from '../../state/app';
import * as sel from '../../state/selectors';
import { space } from '../../theme';

export default function Coach() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const now = useNow();
  const [text, setText] = useState('');
  const [reply, setReply] = useState<{ q: string; a: CoachReply; n: number } | null>(null);
  const notes = insights(sel.coachFacts(s, now)).slice(0, 3);
  const open = (l: CoachLink) => { if (l.url.startsWith('tel:')) void Linking.openURL(l.url); else router.push(l.url as Href); };
  const ask = (q: string) => { if (q.trim()) void attempt(async () => { const a = await actions.askCoach(q); Keyboard.dismiss(); setReply({ q, a, n: Date.now() }); setText(''); }); };
  const earlier = [...s.messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, reply ? -2 : undefined).slice(-8);
  return (
    <TabScreen title="Coach" topKey={reply ? String(reply.n) : undefined}>
      {reply ? (
        <Rise key={reply.n} style={{ marginTop: space.l, gap: space.m }}>
          <Txt color="muted">{reply.q}</Txt><Txt v="title" accessibilityLiveRegion="polite">{reply.a.text}</Txt>
          {reply.a.links.map((l, i) => <Button key={l.url} kind={i === 0 ? 'primary' : 'secondary'} title={l.label} onPress={() => open(l)} />)}
          <LinkText title="Ask something else" onPress={() => setReply(null)} />
        </Rise>
      ) : (
        <View style={{ marginTop: space.l, gap: space.xl }}>
          {notes.map((n, i) => <Rise key={n.topic} delay={i * 60}><Txt v={i === 0 ? 'display' : 'heading'} color={i === 0 ? 'text' : 'muted'}>{n.text}</Txt>{n.links.map((l) => <LinkText key={l.url} title={l.label} onPress={() => open(l)} />)}</Rise>)}
        </View>
      )}
      <Section title="Ask me"><Wrap>{QUESTIONS.map((q) => <Chip key={q.id} label={q.label} onPress={() => ask(q.label)} />)}</Wrap>
        <Field label="Or in your own words" value={text} onChangeText={setText} onSubmitEditing={() => ask(text)} returnKeyType="send" placeholder="I’m tired and don’t want to cook" />
        {!!text.trim() && <Button title="Ask" onPress={() => ask(text)} />}
      </Section>
      {earlier.length > 0 && <Section title="Earlier" action={<LinkText title="Clear" onPress={() => attempt(() => actions.clearChat())} />}><Panel>{earlier.map((m) => <Txt key={m.id} v={m.role === 'me' ? 'strong' : 'body'} color={m.role === 'me' ? 'text' : 'muted'}>{m.text}</Txt>)}</Panel></Section>}
      <Txt v="caption" color="muted" style={{ marginTop: space.xl }}>Your coach is a set of simple rules that runs on this phone. Nothing you type leaves it. It isn’t medical advice.</Txt>
    </TabScreen>
  );
}
