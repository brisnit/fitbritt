import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bookmark, BookmarkCheck, Play } from 'lucide-react-native';
import { View } from 'react-native';
import { demoLabel } from '../components/demo';
import { Label, demandWord, statusLabel } from '../components/exerciseBits';
import { IconButton, Page, Panel, Press, Txt } from '../components/ui';
import { HINGE_STEPS, SQUAT_STEPS, demandsOf, levelOf } from '../domain/library';
import type { Exercise } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space, useTheme } from '../theme';

const KNEE = ['Straight legs', 'Slight knee bend', 'Knees to about a right angle', 'Deep knee bend'];
const COPY = {
  hinge: {
    title: 'Deadlifts and hip hinges',
    intro: 'Every deadlift is a hip hinge: hips go back, back stays long, then you stand tall. They differ in where the weight sits, how far it travels and how much they ask of your knees, hips, back and balance.',
    note: 'No variation is safe for everyone. Pick the one that suits your body and equipment, and stop if anything hurts.',
  },
  squat: {
    title: 'Building toward squats',
    intro: 'Options to choose from, from standing up out of a chair to a loaded squat. Save any you’d like to try and mark how each one is going. There’s no program and no order you have to follow.',
    note: 'Go only as deep as feels comfortable. Nothing here unlocks with weight loss or time, and nothing is forced.',
  },
};

/** The variations of one movement family, side by side. Options, never a prescribed program. */
export default function Movements() {
  const { family } = useLocalSearchParams<{ family?: string }>();
  const kind = family === 'squat' ? 'squat' : 'hinge';
  const { s } = useApp();
  const ids = kind === 'squat' ? SQUAT_STEPS : HINGE_STEPS;
  const list = ids.map((id) => sel.exerciseById(s, id)).filter((e): e is Exercise => !!e);
  return (
    <Page title={COPY[kind].title} subtitle={COPY[kind].intro}>
      <View style={{ gap: space.m, marginTop: space.l }}>
        {list.map((e) => <Card key={e.id} ex={e} />)}
      </View>
      <Txt v="small" color="muted" style={{ marginTop: space.xl }}>{COPY[kind].note} These descriptions are educational and haven’t been reviewed by a clinician.</Txt>
    </Page>
  );
}

function Card({ ex }: { ex: Exercise }) {
  const { c } = useTheme();
  const router = useRouter();
  const { s, actions, attempt } = useApp();
  const note = sel.noteFor(s, ex.id);
  const check = sel.check(s, ex);
  const d = demandsOf(ex);
  const facts = [KNEE[d.knee], `Back ${demandWord(d.back).toLowerCase()}`, `Hips ${demandWord(d.hip).toLowerCase()}`, `Balance ${ex.supported ? 'supported' : demandWord(d.balance).toLowerCase()}`, d.floor ? 'From the floor' : null, ex.equipment];
  const status = statusLabel(note.status);
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}>
        <Press onPress={() => router.push(`/exercise/${ex.id}`)} label={`${ex.name}. Open details`} style={{ flex: 1, gap: 4 }}>
          <Txt v="heading">{ex.name}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, alignItems: 'center' }}>
            <Txt v="caption" color="muted">{levelOf(ex)}</Txt>
            {demoLabel(ex.id) && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><Play size={12} color={c.accentText} /><Txt v="caption" color="accentText">{demoLabel(ex.id)}</Txt></View>}
            {status && <Txt v="caption" color="accentText">{status}</Txt>}
          </View>
        </Press>
        <IconButton icon={note.saved ? BookmarkCheck : Bookmark} filled={note.saved} label={note.saved ? `Saved ${ex.name} for later. Tap to unsave` : `Save ${ex.name} for later`} onPress={() => attempt(() => actions.updateNote(ex.id, { saved: !note.saved }))} />
      </View>
      {!!ex.differs && <Txt v="small">{ex.differs}</Txt>}
      <Txt v="small" color="muted">{facts.filter(Boolean).join(' · ')}</Txt>
      {!!ex.height && <Txt v="small" color="muted">Height: {ex.height}</Txt>}
      {check.level !== 'ok' && (
        <View style={{ borderRadius: radius.s, backgroundColor: c.bg, padding: space.s, gap: 2 }}>
          <Label>{check.range ? 'Not suggested for your settings' : 'Worth knowing'}</Label>
          <Txt v="small" color="warmText">{check.reasons[0]}</Txt>
        </View>
      )}
    </Panel>
  );
}
