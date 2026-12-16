import { DietQuestions, ListField } from '../components/healthForm';
import { Page, Section } from '../components/ui';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';

export default function FoodPreferences() {
  const { s, actions, attempt } = useApp();
  const p = sel.prefs(s);
  return (
    <Page title="Food preferences" subtitle="Suggestions also learn from what you eat, save and swap.">
      <Section>
        <ListField label="Foods you love" value={p.foodLikes} onChange={(foodLikes) => attempt(() => actions.updatePrefs({ foodLikes }))} />
        <ListField label="Foods you don’t" value={p.foodDislikes} onChange={(foodDislikes) => attempt(() => actions.updatePrefs({ foodDislikes }))} />
      </Section>
      <Section><DietQuestions h={sel.health(s)} set={(x) => attempt(() => actions.updateHealth(x))} /></Section>
    </Page>
  );
}
