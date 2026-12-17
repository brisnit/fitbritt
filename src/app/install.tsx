import { useState } from 'react';
import { View } from 'react-native';
import { Button, Page, Panel, Txt } from '../components/ui';
import { installHelp, promptInstall } from '../services/platform';
import { radius, space, useTheme } from '../theme';

const STEPS = {
  iphone: ['Open this page in Safari.', 'Tap the Share button, the square with an arrow. If you don’t see it, tap the three dots first.', 'Scroll down and tap Add to Home Screen.', 'If you see Open as Web App, leave it on. Then tap Add.', 'From now on, open FitBritt from its icon.'],
  menu: ['Open your browser’s menu.', 'Tap Add to Home screen, or Install app.', 'From now on, open FitBritt from its icon.'],
};

export default function Install() {
  const { c } = useTheme();
  const [help, setHelp] = useState(installHelp);
  return (
    <Page title="Add to your Home Screen" subtitle="FitBritt then opens full screen, works without a signal and can keep your data for the long run.">
      {help === null ? <Txt style={{ marginTop: space.xl }}>You’re all set. FitBritt is installed here.</Txt>
        : help === 'prompt' ? <Button style={{ marginTop: space.xl }} title="Install FitBritt" onPress={() => { void promptInstall().then(() => setHelp(installHelp())); }} />
        : <View style={{ marginTop: space.xl, gap: space.l }}>
          {STEPS[help].map((text, i) => (
            <View key={text} style={{ flexDirection: 'row', gap: space.l }}>
              <View style={{ width: 36, height: 36, borderRadius: radius.s, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}><Txt v="strong" color="onAccent" maxFontSizeMultiplier={1.2}>{i + 1}</Txt></View>
              <Txt style={{ flex: 1, paddingTop: 5 }}>{text}</Txt>
            </View>
          ))}
        </View>}
      {help === 'iphone' && <Panel style={{ marginTop: space.xl }}>
        <Txt v="strong">Do this before you start</Txt>
        <Txt color="muted">Safari and the Home Screen app keep separate data. Anything you enter here in Safari won’t be there. If you already have some, export a backup here and restore it in the app.</Txt>
      </Panel>}
    </Page>
  );
}
