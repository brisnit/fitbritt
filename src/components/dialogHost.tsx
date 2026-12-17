import { useSyncExternalStore } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { currentDialog, subscribeDialog } from '../state/dialog';
import { radius, space, useTheme } from '../theme';
import { Button, Txt } from './ui';

/** The web app's alerts and confirmations. Phones use the system's own. */
export function DialogHost() {
  const { c } = useTheme();
  const d = useSyncExternalStore(subscribeDialog, currentDialog, currentDialog);
  if (!d) return null;
  return (
    <Modal key={d.id} visible transparent animationType="fade" onRequestClose={() => d.answer(false)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: space.xl }}>
        <View accessibilityRole="alert" style={{ width: '100%', maxWidth: 380, maxHeight: '90%', backgroundColor: c.raised, borderRadius: radius.l, padding: space.xl, gap: space.l }}>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.s }}>
            <Txt v="title">{d.title}</Txt>
            {!!d.message && <Txt color="muted">{d.message}</Txt>}
          </ScrollView>
          <View style={{ gap: space.s }}>
            <Button kind={d.destructive ? 'warm' : 'primary'} title={d.action ?? 'OK'} onPress={() => d.answer(true)} />
            {d.action && <Button kind="quiet" title={d.cancel ?? 'Cancel'} onPress={() => d.answer(false)} />}
          </View>
        </View>
      </View>
    </Modal>
  );
}
