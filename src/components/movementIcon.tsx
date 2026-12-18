import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Movement } from '../domain/types';

/** Simple line figures for the seven movements, drawn for FitBritt on a 24-unit grid. */
const DRAW: Record<Movement, React.ReactNode> = {
  // Rising from a chair
  squat: <><Path d="M4 8v12M4 14h6v6" /><Circle cx={15} cy={5} r={2} /><Path d="M15 7.5l-2 6h5v6.5M14.5 9.5l4.5 1.5" /></>,
  // Bending from the hips to lift a box
  hinge: <><Circle cx={6} cy={7} r={2} /><Path d="M8 8.5l8 3M16 11.5l-1 8.5M16 11.5l2.5 8.5M10 9.5l-1 6" /><Rect x={6} y={15.5} width={6} height={4.5} rx={0.8} /></>,
  // Split stance, one step forward
  lunge: <><Circle cx={12} cy={4} r={2} /><Path d="M12 6.5v6M12 12.5l4.5 3v4.5M12 12.5l-4 4-3 3M12 8.5l-3 3M12 8.5l3 3" /></>,
  // Pressing away from a wall
  push: <><Path d="M20 3v18" /><Circle cx={7} cy={6} r={2} /><Path d="M8 8.5l3 7 1 5.5M9 10.5h10.5M9.5 12.5l9.5-1" /></>,
  // Drawing a handle toward the body
  pull: <><Path d="M2 10.5h7" /><Circle cx={15} cy={5} r={2} /><Path d="M15 7.5v8M15 15.5l-2 5M15 15.5l2.5 5M15 10l-5.5.5M15 11.5l-5 .5" /></>,
  // Turning the trunk with control
  rotation: <><Circle cx={12} cy={4} r={2} /><Path d="M12 6.5v8.5M12 15l-2.5 5.5M12 15l2.5 5.5M5 10.5c0 1.7 3.1 3 7 3s7-1.3 7-3M17 8.5l2 2-2.5 1.5" /></>,
  // Walking with a bag
  gait: <><Circle cx={12} cy={4} r={2} /><Path d="M12 6.5l-1 6.5M11 13l-3 7M11 13l3.5 7M12 8.5l3 4M12 8.5l-3 3.5" /><Rect x={14} y={12.5} width={3.5} height={4.5} rx={0.8} /></>,
};

export function MovementIcon({ movement, size = 24, color, strokeWidth = 1.8 }: { movement: Movement; size?: number; color: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {DRAW[movement]}
    </Svg>
  );
}
