import { View } from 'react-native';
import type { Allergen, Clearance, DietNeed, HealthRestrictions, Joint } from '../domain/types';
import { space } from '../theme';
import { Choices, MultiChoices, SavedField, ToggleRow, Txt } from './ui';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const ALLERGENS: Allergen[] = ['dairy', 'egg', 'fish', 'shellfish', 'peanut', 'tree nut', 'soy', 'wheat', 'sesame'];
const NEEDS: DietNeed[] = ['lower-sodium', 'lower-sugar', 'vegetarian', 'pescatarian', 'no pork', 'gluten-free', 'dairy-free'];
const JOINTS: Joint[] = ['knee', 'hip', 'back', 'shoulder', 'elbow', 'wrist', 'ankle'];
const CLEARANCE: { id: Clearance; label: string }[] = [
  { id: 'cleared', label: 'Yes, cleared' }, { id: 'cleared_with_limits', label: 'Yes, with limits' }, { id: 'not_yet', label: 'Not yet' }, { id: 'unsure', label: 'Not sure' },
];
export const splitList = (t: string) => t.split(',').map((x) => x.trim()).filter(Boolean);

type Props = { h: HealthRestrictions; set: (p: Partial<HealthRestrictions>) => void };
export function HealthQuestions({ h, set }: Props) {
  return (
    <View>
      <ToggleRow title="Heart or blood pressure condition" value={h.heartCondition} onChange={(heartCondition) => set({ heartCondition })} />
      <ToggleRow title="Recent surgery, hospital stay or major health event" value={h.recentEvent} onChange={(recentEvent) => set({ recentEvent })} />
      <ToggleRow title="Dizziness or fainting" value={h.dizziness} onChange={(dizziness) => set({ dizziness })} />
      <ToggleRow title="Medication that limits exercise" value={h.medicationLimits} onChange={(medicationLimits) => set({ medicationLimits })} last />
      <View style={{ gap: space.m, marginTop: space.xl }}>
        <Txt v="strong">Any joints to be careful with?</Txt>
        <MultiChoices options={JOINTS.map((id) => ({ id, label: cap(id) }))} value={h.joints} onChange={(joints) => set({ joints })} />
      </View>
      <View style={{ gap: space.m, marginTop: space.xl }}>
        <Txt v="strong">Has a clinician cleared you to exercise?</Txt>
        <Choices options={CLEARANCE} value={h.clearance} onChange={(clearance) => set({ clearance })} />
        <Txt v="small" color="muted">FitBritt can’t clear you for exercise. If you turned on anything above, workout suggestions wait until a clinician has. Logging gym visits always works.</Txt>
      </View>
    </View>
  );
}

export function DietQuestions({ h, set }: Props) {
  return (
    <View style={{ gap: space.xl }}>
      <View style={{ gap: space.m }}>
        <Txt v="strong">Allergies</Txt>
        <MultiChoices options={ALLERGENS.map((id) => ({ id, label: cap(id) }))} value={h.allergens} onChange={(allergens) => set({ allergens })} />
        <ListField label="Other allergies" value={h.customAllergies} onChange={(customAllergies) => set({ customAllergies })} placeholder="Strawberries, mustard" />
        <Txt v="small" color="muted">Meals with these never appear. Brands vary, so still check labels, and ask when you eat out.</Txt>
      </View>
      <View style={{ gap: space.m }}>
        <Txt v="strong">Dietary needs</Txt>
        <MultiChoices options={NEEDS.map((id) => ({ id, label: cap(id) }))} value={h.dietNeeds} onChange={(dietNeeds) => set({ dietNeeds })} />
      </View>
    </View>
  );
}

export function ListField({ label, value, onChange, placeholder, hint }: { label: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; hint?: string }) {
  return <SavedField label={label} initial={value.join(', ')} onSave={(t) => onChange(splitList(t))} placeholder={placeholder} hint={hint ?? 'Separate with commas'} />;
}
