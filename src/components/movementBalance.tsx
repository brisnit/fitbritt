import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { movementDef, PERIODS, STATUS, type MovementStatus, type Period } from '../domain/movement';
import type { Movement } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space, useTheme } from '../theme';
import { CHARCOAL } from './demo';
import { MovementIcon } from './movementIcon';
import { Press, Section, Segments, Txt } from './ui';

const LIME = '#C5F467';
const SIZE = 248;
const R_OUT = 118;
const R_IN = 70;
const GAP = 0.045;

/** One segment of the ring, as a closed path. Angles are in radians, 0 at 12 o'clock, clockwise. */
function arc(a0: number, a1: number) {
  const c = SIZE / 2;
  const p = (r: number, a: number) => `${(c + r * Math.sin(a)).toFixed(2)} ${(c - r * Math.cos(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p(R_OUT, a0)} A ${R_OUT} ${R_OUT} 0 ${large} 1 ${p(R_OUT, a1)} L ${p(R_IN, a1)} A ${R_IN} ${R_IN} 0 ${large} 0 ${p(R_IN, a0)} Z`;
}

/** How each status looks. Shape and weight differ as well as colour, so it reads without colour too. */
const LOOK: Record<MovementStatus, { fill: string; stroke: string; dash?: string; icon: string; opacity?: number }> = {
  practiced: { fill: LIME, stroke: LIME, icon: '#101210' },
  planned: { fill: 'transparent', stroke: LIME, icon: LIME },
  developing: { fill: LIME, stroke: LIME, icon: '#101210', opacity: 0.45 },
  available: { fill: '#2E352E', stroke: '#2E352E', icon: '#D5DBD2' },
  deferred: { fill: 'transparent', stroke: '#5E675C', dash: '5 5', icon: '#8C968A' },
  restricted: { fill: 'transparent', stroke: '#3B433A', icon: '#6F786D' },
};

/**
 * Movement Balance: the seven movements as a ring, from completed exercises only. There's no score and no
 * percentage. Deferred and restricted movements are shown plainly and never counted against anyone.
 */
export function MovementBalance({ compact = false }: { compact?: boolean }) {
  const { c } = useTheme();
  const { s, actions } = useApp();
  const router = useRouter();
  const [period, setPeriod] = useState<Period>('week');
  const rows = sel.movementBalance(s, period, actions.todayKey());
  const practised = rows.filter((r) => r.status === 'practiced').length;
  const label = PERIODS.find((p) => p.id === period)!.label.toLowerCase();
  const step = (2 * Math.PI) / rows.length;
  const open = (m: Movement) => router.push(`/movement/${m}`);

  return (
    <Section title="Movement Balance">
      <Segments options={PERIODS} value={period} onChange={setPeriod} />
      <View style={{ backgroundColor: CHARCOAL, borderRadius: radius.l, padding: space.l, alignItems: 'center', gap: space.m }}>
        <View style={{ width: SIZE, height: SIZE }} accessible accessibilityRole="image"
          accessibilityLabel={`Movement Balance, ${label}. ${rows.map((r) => `${movementDef(r.id).label}: ${STATUS[r.status].label}`).join('. ')}.`}>
          <Svg width={SIZE} height={SIZE}>
            {rows.map((r, i) => {
              const look = LOOK[r.status];
              const a0 = i * step - step / 2 + GAP;
              const a1 = (i + 1) * step - step / 2 - GAP;
              return (
                <G key={r.id} onPress={() => open(r.id)}>
                  <Path d={arc(a0, a1)} fill={look.fill} fillOpacity={look.opacity ?? 1} stroke={look.stroke} strokeWidth={2} strokeDasharray={look.dash} />
                </G>
              );
            })}
          </Svg>
          {rows.map((r, i) => {
            const a = i * step;
            const mid = (R_OUT + R_IN) / 2;
            return (
              <View key={r.id} pointerEvents="none" style={{ position: 'absolute', left: SIZE / 2 + mid * Math.sin(a) - 14, top: SIZE / 2 - mid * Math.cos(a) - 14 }}>
                <MovementIcon movement={r.id} size={28} color={LOOK[r.status].icon} />
              </View>
            );
          })}
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="display" style={{ color: '#F7F8F4' }}>{practised}</Txt>
            <Txt v="caption" style={{ color: '#A4ADA2', textAlign: 'center' }}>{practised === 1 ? 'movement' : 'movements'}{'\n'}practised</Txt>
          </View>
        </View>
        <Legend />
      </View>
      <View>
        {rows.map((r, i) => {
          const d = movementDef(r.id);
          const days = r.practice?.days.length ?? 0;
          return (
            <Press key={r.id} onPress={() => open(r.id)} label={`${d.label}. ${STATUS[r.status].label}${days ? `, ${days} ${days === 1 ? 'day' : 'days'} ${label}` : ''}. Opens details.`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: compact ? 52 : 60, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
              <View style={{ width: 36, height: 36, borderRadius: radius.full, backgroundColor: CHARCOAL, alignItems: 'center', justifyContent: 'center' }}>
                <MovementIcon movement={r.id} size={24} color={r.status === 'practiced' ? LIME : '#D5DBD2'} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="strong">{d.label}</Txt>
                {!compact && <Txt v="small" color="muted" numberOfLines={2}>{d.why}</Txt>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt v="small" color={r.status === 'practiced' || r.status === 'planned' ? 'accentText' : 'muted'}>{STATUS[r.status].label}</Txt>
                {days > 0 && <Txt v="caption" color="muted">{days} {days === 1 ? 'day' : 'days'}</Txt>}
              </View>
              <ChevronRight size={18} color={c.muted} />
            </Press>
          );
        })}
      </View>
      <Txt v="caption" color="muted">Counts only exercises you completed, not workouts that were planned. Supporting exercises, like curls, help these movements but aren’t counted as them.</Txt>
    </Section>
  );
}

function Legend() {
  const items: MovementStatus[] = ['practiced', 'planned', 'developing', 'available', 'deferred', 'restricted'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.m }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Svg width={14} height={14}><Path d="M1 1 H13 V13 H1 Z" fill={LOOK[k].fill} fillOpacity={LOOK[k].opacity ?? 1} stroke={LOOK[k].stroke} strokeWidth={1.5} strokeDasharray={LOOK[k].dash ? '3 2' : undefined} /></Svg>
          <Txt v="caption" style={{ color: '#A4ADA2' }}>{STATUS[k].label}</Txt>
        </View>
      ))}
    </View>
  );
}
