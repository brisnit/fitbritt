import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Portion, PortionKind } from '../domain/types';
import { palettes, space, useTheme } from '../theme';
import { Txt } from './ui';

/** Food colors are muted and earthy on purpose, so the lime accent stays reserved for actions. */
export const FOOD: Record<PortionKind, { color: string; label: string; share: number }> = {
  veg: { color: '#6F9455', label: 'Vegetables', share: 5 }, protein: { color: '#C4704C', label: 'Protein', share: 3 },
  starch: { color: '#DDBF85', label: 'Starch', share: 2.6 }, fruit: { color: '#A9485C', label: 'Fruit', share: 3 },
  fat: { color: '#B3A24A', label: 'Healthy fat', share: 1 }, treat: { color: '#7A5547', label: 'Treat', share: 4 },
};
const point = (r: number, a: number) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)];

/** The meal as a plate: each wedge is roughly how much room that food takes up. */
export function Plate({ portions, size = 160 }: { portions: Portion[]; size?: number }) {
  const { c } = useTheme();
  const total = portions.reduce((n, p) => n + FOOD[p.kind].share, 0);
  const r = 72;
  const gap = portions.length > 1 ? 0.07 : 0;
  const wedges = portions.map((p, i) => {
    const before = portions.slice(0, i).reduce((n, x) => n + FOOD[x.kind].share, 0);
    const start = -Math.PI / 2 + (before / total) * Math.PI * 2 + gap / 2;
    const end = -Math.PI / 2 + ((before + FOOD[p.kind].share) / total) * Math.PI * 2 - gap / 2;
    const [cx, cy] = point(4, (start + end) / 2);
    const [x1, y1] = point(r, start); const [x2, y2] = point(r, end);
    return { color: FOOD[p.kind].color, d: `M${cx} ${cy}L${x1} ${y1}A${r} ${r} 0 ${end - start > Math.PI ? 1 : 0} 1 ${x2} ${y2}Z`, mid: (start + end) / 2 };
  });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Plate: ${portions.map((p) => p.label).join('. ')}`}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
      <Circle cx={100} cy={100} r={98} fill={c.raised} />
      <Circle cx={100} cy={100} r={82} fill={c.surface} />
      <G>
        {portions.length === 1
          ? <Circle cx={100} cy={100} r={r * 0.72} fill={FOOD[portions[0].kind].color} />
          : wedges.map((w, i) => <Path key={i} d={w.d} fill={w.color} stroke={w.color} strokeWidth={5} strokeLinejoin="round" />)}
        {portions.length > 1 && wedges.map((w, i) => {
          const [x, y] = point(r * 0.6, w.mid);
          return <Circle key={i} cx={x} cy={y} r={3.5} fill={palettes.light.bg} opacity={0.55} />;
        })}
      </G>
    </Svg>
    </View>
  );
}

export function PortionList({ portions }: { portions: Portion[] }) {
  return (
    <View style={{ gap: space.m }}>
      {portions.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.m }} accessible accessibilityLabel={`${FOOD[p.kind].label}: ${p.label}`}>
          <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: FOOD[p.kind].color, marginTop: 5 }} />
          <View style={{ flex: 1 }}><Txt v="strong">{p.label}</Txt><Txt v="small" color="muted">{FOOD[p.kind].label}</Txt></View>
        </View>
      ))}
    </View>
  );
}
