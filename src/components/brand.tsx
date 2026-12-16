import { View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme';

/**
 * Three ascending steps made of equal bits. The last bit is lit: it's the next small one.
 * Also exported as data so the app icon is drawn from the same shape.
 */
export const BIT = 28;
export const GAP = 6;
export const SYMBOL_BITS = [[0, 2], [1, 2], [1, 1], [2, 2], [2, 1], [2, 0]] as const;

export function BrandMark({ size = 32, color }: { size?: number; color?: string }) {
  const { c } = useTheme();
  const full = BIT * 3 + GAP * 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${full} ${full}`}>
      {SYMBOL_BITS.map(([x, y], i) => (
        <Rect key={i} x={x * (BIT + GAP)} y={y * (BIT + GAP)} width={BIT} height={BIT} rx={3} fill={i === 5 ? c.accent : color ?? c.text} />
      ))}
    </Svg>
  );
}

// Block letters on a 100-unit cap height with 45° chamfers. Both I's are stacks of three bits.
const F = 'M0 0H58V22H24V40H52V61H24V100H0Z';
const T = 'M0 0H66V22H45V100H21V22H0Z';
const B = 'M0 0H48L62 14V38L52 49L64 61V86L50 100H0ZM24 20V40H36L40 36V24L36 20ZM24 59V80H38L41 77V62L38 59Z';
const R = 'M0 0H48L62 14V46L52 58L65 100H40L29 62H24V100H0ZM24 21V42H35L39 38V25L35 21Z';
const GLYPHS: [string | null, number][] = [[F, 58], [null, 24], [T, 66], [B, 64], [R, 65], [null, 24], [T, 66], [T, 66]];

export function Wordmark({ height = 22 }: { height?: number }) {
  const { c, mode } = useTheme();
  const lit = mode === 'dark' ? c.accent : c.accentText;
  const gap = 9;
  const starts = GLYPHS.map((_, i) => GLYPHS.slice(0, i).reduce((x, [, w]) => x + w + gap, 0));
  const width = starts[starts.length - 1] + 66;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="FitBritt">
      <Svg height={height} width={(height * width) / 100} viewBox={`0 0 ${width} 100`}>
        {GLYPHS.map(([d, w], i) => (d
          ? <G key={i} transform={`translate(${starts[i]} 0)`}><Path d={d} fill={c.text} fillRule="evenodd" /></G>
          : [0, 38, 76].map((y) => <Rect key={`${i}${y}`} x={starts[i]} y={y} width={w} height={24} fill={y === 0 && i === 5 ? lit : c.text} />)
        ))}
      </Svg>
    </View>
  );
}

/** Weekly progress as bits: filled for done, outlined for still open. Never red, never crossed out. */
export function Bits({ done, total, size = 22, label }: { done: number; total: number; size?: number; label: string }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: Math.max(total, done) }, (_, i) => (
        <View key={i} style={{ width: size, height: size, borderRadius: size / 7, backgroundColor: i < done ? c.accent : 'transparent', borderWidth: i < done ? 0 : 2, borderColor: c.muted }} />
      ))}
    </View>
  );
}
