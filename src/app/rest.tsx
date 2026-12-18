import { useState } from 'react';
import { Button, Choices, Field, Page, Panel, Section, Segments, Stepper, TimeRow, ToggleRow, Txt } from '../components/ui';
import { toKey, weekday, WEEKDAYS, addDays } from '../domain/dates';
import { describeTime, periodFrom, restWords, roundPlace, validPlace } from '../domain/rest';
import type { RestSettings } from '../domain/types';
import { WEB } from '../services/platform';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';

/**
 * Shabbat Mode, or a general weekly rest. The start and end are the user's own: clock times, or minutes around a
 * sunset worked out on the device. FitBritt never assumes a particular calculation.
 */
export default function Rest() {
  const { s, actions, attempt } = useApp();
  const r = sel.restSettings(s);
  const words = restWords(r);
  const set = (patch: Partial<RestSettings>) => { void attempt(() => actions.updateRest(patch)); };
  const [label, setLabel] = useState(r.place?.label ?? '');
  const [lat, setLat] = useState(r.place ? String(r.place.lat) : '');
  const [lon, setLon] = useState(r.place ? String(r.place.lon) : '');
  const [locating, setLocating] = useState(false);
  const usesSun = r.startMode === 'sunset' || r.endMode !== 'custom';
  const today = toKey(new Date());
  const preview = periodFrom(r, addDays(today, (r.startDay - weekday(today) + 7) % 7));
  const dayOptions = WEEKDAYS.map((d, i) => ({ id: i, label: d.slice(0, 3) }));

  const savePlace = () => attempt(async () => {
    const a = Number(lat.replace(',', '.')); const b = Number(lon.replace(',', '.'));
    if (!validPlace(a, b)) throw new Error('Enter a latitude between -90 and 90 and a longitude between -180 and 180.');
    await actions.updateRest({ place: { label: label.trim() || 'My location', ...roundPlace(a, b) } });
  });
  const locate = () => {
    if (!WEB || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition((p) => {
      const x = roundPlace(p.coords.latitude, p.coords.longitude);
      setLat(String(x.lat)); setLon(String(x.lon)); setLocating(false);
      void attempt(() => actions.updateRest({ place: { label: label.trim() || 'My location', ...x } }));
    }, () => { setLocating(false); void attempt(async () => { throw new Error('Couldn’t get your location. You can type the coordinates instead.'); }); }, { maximumAge: 3_600_000, timeout: 15000 });
  };

  return (
    <Page title={r.wording === 'shabbat' ? 'Shabbat Mode' : 'Weekly rest'} subtitle="Rest is part of the rhythm.">
      <Section gap={0}>
        <ToggleRow title={r.wording === 'shabbat' ? 'Shabbat Mode' : 'Weekly rest'} detail="A weekly rest from workouts and exercise reminders." value={r.enabled} onChange={(enabled) => set({ enabled })} last />
      </Section>
      <Section title="Language">
        <Segments options={[{ id: 'shabbat', label: 'Shabbat' }, { id: 'rest', label: 'General weekly rest' }]} value={r.wording} onChange={(wording) => set({ wording })} />
      </Section>

      <Section title="Begins">
        <Segments options={[{ id: 'custom', label: 'At a set time' }, { id: 'sunset', label: 'Before sunset' }]} value={r.startMode} onChange={(startMode) => set({ startMode })} />
        <Choices options={dayOptions} value={r.startDay} onChange={(startDay) => set({ startDay })} />
        {r.startMode === 'custom'
          ? <TimeRow label="Time" value={r.startTime} onChange={(startTime) => set({ startTime })} />
          : <Stepper label="Minutes before sunset" value={String(r.startOffset)} onMinus={() => set({ startOffset: Math.max(0, r.startOffset - 1) })} onPlus={() => set({ startOffset: Math.min(120, r.startOffset + 1) })} />}
      </Section>

      <Section title="Ends">
        <Segments options={[{ id: 'custom', label: 'Set time' }, { id: 'sunset', label: 'Sunset' }, { id: 'nightfall', label: 'Nightfall' }]} value={r.endMode} onChange={(endMode) => set({ endMode })} />
        <Choices options={dayOptions} value={r.endDay} onChange={(endDay) => set({ endDay })} />
        {r.endMode === 'custom' && <TimeRow label="Time" value={r.endTime} onChange={(endTime) => set({ endTime })} />}
        {r.endMode === 'nightfall' && <>
          <Stepper label="Minutes after sunset" value={String(r.nightfallMinutes)} onMinus={() => set({ nightfallMinutes: Math.max(0, r.nightfallMinutes - 1) })} onPlus={() => set({ nightfallMinutes: Math.min(120, r.nightfallMinutes + 1) })} />
          <Txt v="small" color="muted">Choose the number that matches your practice. FitBritt doesn’t assume one.</Txt>
        </>}
      </Section>

      {usesSun && (
        <Section title="Location for sunset">
          <Txt v="small" color="muted">Sunset is worked out on this device. Your location stays here, rounded to about a kilometre, and is never sent anywhere.</Txt>
          <Field label="Name (optional)" value={label} onChangeText={setLabel} maxLength={60} placeholder="Home" />
          <Field label="Latitude" value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" maxLength={10} placeholder="40.71" />
          <Field label="Longitude" value={lon} onChangeText={setLon} keyboardType="numbers-and-punctuation" maxLength={11} placeholder="-74.01" />
          <Button kind="secondary" title="Save location" onPress={savePlace} />
          {WEB && typeof navigator !== 'undefined' && !!navigator.geolocation && <Button kind="quiet" title={locating ? 'Finding you…' : 'Use my current location'} disabled={locating} onPress={locate} />}
          {!r.place && <Txt v="small" color="warmText">Until there’s a location, the set times are used instead.</Txt>}
        </Section>
      )}

      <Panel>
        <Txt v="caption" color="muted">THIS WEEK</Txt>
        <Txt v="strong">{words.name} begins {describeTime(preview.start)} and ends {describeTime(preview.end)}.</Txt>
        <Txt v="small" color="muted">Times follow your phone’s time zone, including daylight saving.</Txt>
      </Panel>

      <Section title={`During ${words.name}`} gap={0}>
        <ToggleRow title="Keep food and meal reminders" value={r.keepFood} onChange={(keepFood) => set({ keepFood })} />
        <ToggleRow title="Keep other reminders" detail="Check-ins, bedtime and weigh-ins" value={r.keepOther} onChange={(keepOther) => set({ keepOther })} />
        <ToggleRow title="Quieter Today screen" detail="Fewer things, more room. Everything stays one tap away." value={r.calmToday} onChange={(calmToday) => set({ calmToday })} last />
      </Section>
      <Txt v="small" color="muted">During {words.name}, workout and movement reminders stay quiet, nothing is scheduled, and nothing needs making up afterwards. Rest never counts against your week. A workout already under way is never interrupted.</Txt>
    </Page>
  );
}
