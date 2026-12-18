import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { demoLabel } from '../components/demo';
import { demoKind } from '../content/media';
import { Button, Chip, Field, LinkText, Page, Press, Row, Section, ToggleRow, Txt, goBack } from '../components/ui';
import { KINDS, LEVELS, NO_FILTER, activeFilters, matches, onGymList, usesWeight, type LibraryFilter } from '../domain/library';
import { MOVEMENTS, isSupporting, relatedTo } from '../domain/movement';
import { MovementIcon } from '../components/movementIcon';
import type { Exercise, Muscle } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space, useTheme } from '../theme';

const MUSCLES: Muscle[] = ['chest', 'upper back', 'lats', 'shoulders', 'biceps', 'triceps', 'forearms', 'core', 'lower back', 'glutes', 'quads', 'hamstrings', 'outer hips', 'inner thighs', 'calves'];
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

/**
 * The exercise library. Browsing opens an exercise. With pick=1 it chooses what a new setup is for,
 * and with to=<workout id> it adds the chosen exercise to that workout.
 */
export default function Exercises() {
  const { pick, to } = useLocalSearchParams<{ pick?: string; to?: string }>();
  const { s, actions, attempt } = useApp();
  const { c } = useTheme();
  const router = useRouter();
  const [f, setF] = useState<LibraryFilter>(NO_FILTER);
  const [open, setOpen] = useState(false);
  const set = (p: Partial<LibraryFilter>) => setF({ ...f, ...p });
  const equipment = sel.prefs(s).equipment;
  const favorites = sel.favoriteExercises(s);
  const ctx = {
    favorites,
    hasEquipment: (e: Exercise) => (onGymList(e) ? !equipment.length || equipment.includes(e.equipment) : e.equipment === 'Kettlebell' ? sel.prefs(s).kettlebells.length > 0 : true),
    outside: (e: Exercise) => { const c = sel.check(s, e); return c.range ? c.reasons : []; },
    relates: (e: Exercise) => ({ movements: relatedTo(e), supporting: isSupporting(e) }),
  };
  const pool = sel.library(s).filter((e) => !pick || usesWeight(e));
  const shown = pool.filter((e) => matches(e, f, ctx));
  const hidden = f.range ? pool.filter((e) => matches(e, { ...f, range: false }, ctx)).length - shown.length : 0;
  const template = to ? s.templates.find((t) => t.id === to) : null;
  const count = activeFilters(f);

  const choose = (e: Exercise) => {
    if (pick) { router.replace(`/machine?exerciseId=${e.id}`); return; }
    if (template) {
      void attempt(async () => {
        const per = e.measure === 'minutes' ? 10 : e.measure === 'seconds' ? 30 : 10;
        await actions.addToTemplate(template.id, [{ exerciseId: e.id, sets: e.measure === 'minutes' ? 1 : 3, reps: per, restSec: 90 }]);
        goBack();
      });
      return;
    }
    router.push(`/exercise/${e.id}`);
  };
  const detail = (e: Exercise) => {
    const c = sel.check(s, e);
    const bits = [c.level === 'ok' ? `Works your ${e.primary.join(' and ')}` : c.reasons[0], e.equipment !== 'None' ? e.equipment : null, demoLabel(e.id)];
    return bits.filter(Boolean).join(' · ');
  };

  return (
    <Page title={pick ? 'What’s it for?' : template ? `Add to ${template.name}` : 'Exercise library'}
      subtitle={pick ? 'Choose the exercise this setup is for.' : template ? `${template.items.length} of 10 exercises so far.` : `${pool.length} exercises. Bit by bit.`}>
      <Field label="Search" value={f.q} onChangeText={(q) => set({ q })} placeholder="Name, muscle or equipment" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingVertical: space.s }}>
        {MOVEMENTS.map((m) => (
          <Press key={m.id} role="radio" feel="select" selected={f.movement === m.id} label={`${m.label} movements`} onPress={() => set({ movement: f.movement === m.id ? null : m.id })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: space.m, borderRadius: radius.full, backgroundColor: f.movement === m.id ? c.accent : c.raised }}>
            <MovementIcon movement={m.id} size={20} color={f.movement === m.id ? c.onAccent : c.text} />
            <Txt v="small" style={{ color: f.movement === m.id ? c.onAccent : c.text }}>{m.label}</Txt>
          </Press>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingVertical: space.s }}>
        <Chip label="All" selected={!f.kind && !f.favorites} onPress={() => set({ kind: null, favorites: false })} />
        <Chip label="Favourites" selected={f.favorites} onPress={() => set({ favorites: !f.favorites })} />
        {KINDS.map((k) => <Chip key={k.id} label={k.label} selected={f.kind === k.id} onPress={() => set({ kind: f.kind === k.id ? null : k.id })} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <LinkText title={open ? 'Hide filters' : count ? `Filters (${count})` : 'More filters'} onPress={() => setOpen(!open)} />
        {(count > 0 || f.q || !f.range) && <LinkText title="Clear" onPress={() => setF(NO_FILTER)} />}
      </View>

      {open && <>
        <Section title="Muscle"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {MUSCLES.map((m) => <Chip key={m} label={cap(m)} selected={f.muscle === m} onPress={() => set({ muscle: f.muscle === m ? null : m })} />)}
        </View></Section>
        <Section title="Supporting exercises"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Chip label="Supporting only" selected={f.movement === 'supporting'} onPress={() => set({ movement: f.movement === 'supporting' ? null : 'supporting' })} />
        </View><Txt v="small" color="muted">Curls, leg extensions, hip abduction and others that strengthen muscles the seven movements rely on.</Txt></Section>
        <Section title="Experience and position"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {LEVELS.map((l) => <Chip key={l.id} label={l.label} selected={f.level === l.id} onPress={() => set({ level: f.level === l.id ? null : l.id })} />)}
          <Chip label="Seated" selected={f.position === 'seated'} onPress={() => set({ position: f.position === 'seated' ? null : 'seated' })} />
          <Chip label="Standing" selected={f.position === 'standing'} onPress={() => set({ position: f.position === 'standing' ? null : 'standing' })} />
        </View></Section>
        <Section gap={0}>
          <ToggleRow title="Equipment I have" detail="Machines at your gym, and the kettlebells you own." value={f.mine} onChange={(mine) => set({ mine })} />
          <ToggleRow title="Gentle on knees, hips, back and balance" detail="Low demands only, nothing on the floor or ballistic." value={f.gentle} onChange={(gentle) => set({ gentle })} />
          <ToggleRow title="Within my range" detail="Hides movements outside your Train within my range settings." value={f.range} onChange={(range) => set({ range })} last />
        </Section>
      </>}

      {hidden > 0 && <Txt v="small" color="muted" style={{ marginTop: space.m }}>{hidden} {hidden === 1 ? 'exercise is' : 'exercises are'} hidden because {hidden === 1 ? 'it’s' : 'they’re'} outside your range. <Txt v="small" color="accentText" onPress={() => router.push('/range')}>Train within my range</Txt></Txt>}

      <Section title={f.q || count ? `${shown.length} ${shown.length === 1 ? 'match' : 'matches'}` : 'All exercises'} gap={0}>
        {shown.length ? shown.map((e, i) => (
          <Row key={e.id} title={e.name} detail={detail(e)} value={favorites.includes(e.id) ? '♥' : undefined} last={i === shown.length - 1} onPress={() => choose(e)} />
        )) : <View style={{ gap: space.s }}>
          <Txt color="muted">Nothing matches that.</Txt>
          <Button kind="secondary" title="Clear search and filters" onPress={() => setF(NO_FILTER)} />
        </View>}
      </Section>
      {!pick && !template && <Txt v="small" color="muted" style={{ marginTop: space.l }}>{pool.filter((e) => demoKind(e.id) === 'video').length} of {pool.length} have a video demonstration and {pool.filter((e) => demoKind(e.id) === 'stills').length} have start and finish drawings. The rest show the muscles worked and form tips.</Txt>}
    </Page>
  );
}
