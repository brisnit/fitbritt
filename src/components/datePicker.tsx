import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, formatDate, monthGrid, MONTHS, shiftMonth, type DateKey } from '../domain/dates';
import { radius, space, useTheme } from '../theme';
import { Chip, IconButton, Press, Txt } from './ui';

/** Today and yesterday are one tap. Anything earlier opens a month, with `marked` days dotted. Future days can't be picked. */
export function DatePicker({ value, today, marked, onChange }: { value: DateKey; today: DateKey; marked: ReadonlySet<DateKey>; onChange: (d: DateKey) => void }) {
  const { c } = useTheme();
  const yesterday = addDays(today, -1);
  const earlier = value !== today && value !== yesterday;
  const [open, setOpen] = useState(earlier);
  const [month, setMonth] = useState(value.slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const quick = (d: DateKey) => { onChange(d); setOpen(false); setMonth(d.slice(0, 7)); };
  const atEnd = month >= today.slice(0, 7);
  return (
    <View style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {([['Today', value === today && !open, () => quick(today)], ['Yesterday', value === yesterday && !open, () => quick(yesterday)], [earlier ? formatDate(value, 'medium') : 'Pick a date', open || earlier, () => setOpen(!open)]] as const)
          .map(([label, on, press]) => <View key={label} style={{ flexGrow: 1 }}><Chip label={label} selected={on} onPress={press} /></View>)}
      </View>
      {open && (
        <View style={{ backgroundColor: c.surface, borderRadius: radius.l, padding: space.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton icon={ChevronLeft} label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} />
            <Txt v="heading" accessibilityLiveRegion="polite">{MONTHS[m - 1]} {y}</Txt>
            <View style={{ opacity: atEnd ? 0.3 : 1 }}><IconButton icon={ChevronRight} label="Next month" onPress={() => { if (!atEnd) setMonth(shiftMonth(month, 1)); }} /></View>
          </View>
          <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <Txt key={i} v="caption" color="muted" center style={{ flex: 1 }} maxFontSizeMultiplier={1.2}>{x}</Txt>)}</View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {monthGrid(month).map((d) => {
              const on = d === value;
              if (!d.startsWith(month)) return <View key={d} style={{ width: `${100 / 7}%`, height: 46 }} />;
              return (
                <Press key={d} feel="select" selected={on} disabled={d > today} onPress={() => onChange(d)} label={`${formatDate(d)}${marked.has(d) ? ', workout logged' : ''}${on ? ', selected' : ''}`} style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 42, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : 'transparent', borderWidth: d === today && !on ? 1.5 : 0, borderColor: c.muted }}>
                    <Txt v="strong" maxFontSizeMultiplier={1.2} color={on ? 'onAccent' : 'text'}>{Number(d.slice(8))}</Txt>
                    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: marked.has(d) ? (on ? c.onAccent : c.accentText) : 'transparent' }} />
                  </View>
                </Press>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}
