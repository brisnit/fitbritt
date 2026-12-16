import { scaleLinear } from 'd3-scale';
import { curveMonotoneX, line } from 'd3-shape';
import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { daysBetween, formatDate, type DateKey } from '../domain/dates';
import type { Units } from '../domain/types';
import { formatNumber, formatWeight, toDisplayWeight, weightUnit } from '../domain/units';
import { rollingAverage, type DayPoint } from '../domain/weight';
import { fonts, space, useTheme } from '../theme';
import { haptic } from '../services/haptics';
import { Txt } from './ui';

/**
 * Dots are weigh-ins. The line is the 7-day average of those weigh-ins.
 * The line breaks across long gaps, so it never suggests data that doesn't exist.
 */
export function WeightChart({ points, all, units, from, to }: { points: DayPoint[]; all: DayPoint[]; units: Units; from: DateKey; to: DateKey }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const H = 220; const pad = { l: 4, r: 40, t: 14, b: 26 };
  const shown = active !== null && points[active] ? active : points.length - 1;
  const averages = rollingAverage(all).filter((p) => points.some((q) => q.date === p.date));
  const value = (p: DayPoint) => toDisplayWeight(p.kg, units);
  const values = [...points, ...averages].map(value);
  const min = Math.min(...values); const max = Math.max(...values);
  const room = Math.max((max - min) * 0.15, 1);
  const y = scaleLinear().domain([min - room, max + room]).range([H - pad.b, pad.t]);
  const x = scaleLinear().domain([0, Math.max(1, daysBetween(from, to))]).range([pad.l + 8, Math.max(pad.l + 9, width - pad.r - 8)]);
  const px = (p: DayPoint) => x(daysBetween(from, p.date));
  const segments = averages.reduce<DayPoint[][]>((out, p) => {
    const last = out.at(-1)?.at(-1);
    if (last && daysBetween(last.date, p.date) <= 14) out.at(-1)!.push(p); else out.push([p]);
    return out;
  }, []);
  const path = line<DayPoint>().x(px).y((p) => y(value(p))).curve(curveMonotoneX);
  const xs = points.map(px);
  const select = (touch: number) => {
    const next = xs.reduce((best, v, i) => (Math.abs(v - touch) < Math.abs(xs[best] - touch) ? i : best), 0);
    if (next !== active) { setActive(next); haptic('select'); }
  };
  const drag = Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-12, 12]).runOnJS(true).onUpdate((e) => select(e.x));
  const tap = Gesture.Tap().runOnJS(true).onEnd((e) => select(e.x));
  const p = points[shown];
  const avg = averages.find((a) => a.date === p.date);

  return (
    <View style={{ gap: space.s }}>
      <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View><Txt v="small" color="muted">{formatDate(p.date, 'medium')}</Txt><Txt v="heading">{formatWeight(p.kg, units)}</Txt></View>
        {avg && <View style={{ alignItems: 'flex-end' }}><Txt v="small" color="muted">7-day average</Txt><Txt v="heading" color="accentText">{formatWeight(avg.kg, units)}</Txt></View>}
      </View>
      <GestureDetector gesture={Gesture.Race(drag, tap)}>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H }} collapsable={false} accessible accessibilityRole="image"
          accessibilityLabel={`Weight chart, ${points.length} weigh-ins from ${formatDate(points[0].date, 'short')} to ${formatDate(points.at(-1)!.date, 'short')}. Lowest ${formatNumber(min)}, highest ${formatNumber(max)} ${weightUnit(units)}.`}>
          {width > 0 && (
            <Svg width={width} height={H}>
              {y.ticks(4).map((t) => (
                <Line key={t} x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={c.line} strokeWidth={1} />
              ))}
              {y.ticks(4).map((t) => <SvgText key={t} x={width} y={y(t) + 4} textAnchor="end" fontFamily={fonts.bodyMedium} fontSize={12} fill={c.muted}>{formatNumber(t)}</SvgText>)}
              <SvgText x={pad.l} y={H - 4} fontFamily={fonts.bodyMedium} fontSize={12} fill={c.muted}>{formatDate(from, 'short')}</SvgText>
              <SvgText x={width - pad.r} y={H - 4} textAnchor="end" fontFamily={fonts.bodyMedium} fontSize={12} fill={c.muted}>{formatDate(to, 'short')}</SvgText>
              {segments.map((s, i) => <Path key={i} d={path(s) ?? ''} stroke={c.accentText} strokeWidth={3} fill="none" strokeLinecap="round" />)}
              <Line x1={px(p)} x2={px(p)} y1={pad.t} y2={H - pad.b} stroke={c.muted} strokeWidth={1} strokeDasharray="3 4" />
              {points.map((q, i) => <Circle key={q.date} cx={px(q)} cy={y(value(q))} r={i === shown ? 6 : points.length > 60 ? 2 : 3.5} fill={i === shown ? c.text : c.muted} stroke={c.bg} strokeWidth={i === shown ? 3 : 0} />)}
            </Svg>
          )}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', gap: space.l }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.muted }} /><Txt v="caption" color="muted">Your weigh-ins</Txt></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: c.accentText }} /><Txt v="caption" color="muted">7-day average</Txt></View>
      </View>
    </View>
  );
}
