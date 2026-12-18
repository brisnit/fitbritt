import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Muscle } from '../domain/types';
import { useTheme } from '../theme';
import { Txt } from './ui';

/** Original front and back figures. They show where a movement works, and don't pretend to demonstrate form. */
const HALF = { // Left half of a 120-wide figure; mirrored for the right.
  torso: 'M58 34H46L34 40L29 50L33 74L36 100L34 122H58Z', arm: 'M28 46L20 54L14 82L10 112L13 120L19 118L26 88L31 62Z',
  leg: 'M34 124H58V140L55 176L53 206L52 240L40 242L38 208L33 172L31 144Z',
};
type Shape = [Muscle, string];
const FRONT: Shape[] = [
  ['shoulders', 'M45 37L34 41L29 50L33 54L42 46Z'], ['chest', 'M57 46H44L35 54L38 68L48 72L57 69Z'], ['biceps', 'M28 56L22 60L19 78L24 82L29 66Z'],
  ['core', 'M57 74L41 75L40 98L45 118L57 120Z'], ['quads', 'M36 130L48 128L52 140L51 176L45 186L38 182L34 150Z'],
  ['inner thighs', 'M50 128H57.5V140L55 164L53 160L53 140Z'], ['outer hips', 'M34 112L39 110L42 124L35 128Z'], ['calves', 'M40 196L50 196L51 216L47 230L42 226Z'],
  ['forearms', 'M19 84L24 86L21 104L16 114L12 112L15 96Z'],
];
const BACK: Shape[] = [
  ['shoulders', 'M45 37L34 41L29 50L33 54L42 46Z'], ['upper back', 'M57 40H47L42 50L46 66L57 78Z'], ['lats', 'M41 54L35 58L37 82L46 96L56 88V82L45 70Z'],
  ['triceps', 'M28 56L22 60L19 80L24 84L29 66Z'], ['glutes', 'M57 112H42L36 124L38 142L50 146L57 140Z'], ['hamstrings', 'M37 148L55 150L53 178L49 188L40 186L36 166Z'],
  ['calves', 'M40 194L51 194L52 212L47 226L42 222Z'], ['outer hips', 'M34 112L39 108L38 122L34 130Z'],
  ['lower back', 'M57 82L48 94L45 108H57Z'], ['forearms', 'M19 86L24 88L21 104L16 114L12 112L15 96Z'],
];

function Figure({ shapes, primary, secondary }: { shapes: Shape[]; primary: Muscle[]; secondary: Muscle[] }) {
  const { c, mode } = useTheme();
  const half = (
    <>
      {Object.values(HALF).map((d, i) => <Path key={i} d={d} fill={c.raised} stroke={c.raised} strokeWidth={2} strokeLinejoin="round" />)}
      {shapes.map(([m, d]) => {
        const on = primary.includes(m) ? 1 : secondary.includes(m) ? 0.4 : 0;
        return on > 0 && <Path key={m} d={d} fill={mode === 'dark' ? c.accent : c.accentText} stroke={c.bg} strokeWidth={1} opacity={on} strokeLinejoin="round" />;
      })}
    </>
  );
  return (
    <Svg width={132} height={264} viewBox="0 0 120 248">
      <Circle cx={60} cy={17} r={12.5} fill={c.raised} /><Path d="M54 28H66V38H54Z" fill={c.raised} />
      <G>{half}</G><G transform="translate(120 0) scale(-1 1)">{half}</G>
    </Svg>
  );
}

export function BodyMap({ primary, secondary }: { primary: Muscle[]; secondary: Muscle[] }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Works mainly ${primary.join(' and ')}${secondary.length ? `, with help from ${secondary.join(' and ')}` : ''}`}
      style={{ flexDirection: 'row', justifyContent: 'center', gap: 28 }}>
      {([['Front', FRONT], ['Back', BACK]] as const).map(([label, shapes]) => (
        <View key={label} style={{ alignItems: 'center', gap: 4 }}><Figure shapes={[...shapes]} primary={primary} secondary={secondary} /><Txt v="caption" color="muted">{label}</Txt></View>
      ))}
    </View>
  );
}
