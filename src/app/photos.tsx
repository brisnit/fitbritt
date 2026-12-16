import { Image } from 'expo-image';
import { Camera, Image as ImageIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, Empty, Page, Press, Txt } from '../components/ui';
import { formatDate } from '../domain/dates';
import { deletePhotoFile, photoUri, pickPhoto } from '../services/photos';
import { confirm, useApp } from '../state/app';
import { radius, space } from '../theme';

export default function Photos() {
  const { s, actions, attempt } = useApp();
  const rows = [...s.photos].sort((a, b) => b.date.localeCompare(a.date));
  const add = (from: 'camera' | 'library') => attempt(async () => { const file = await pickPhoto(from); if (file) await actions.addPhoto(file); });
  return (
    <Page title="Progress photos" subtitle="Kept inside FitBritt on this phone. They aren’t added to your camera roll or sent anywhere." footer={<View style={{ flexDirection: 'row', gap: space.s }}><Button style={{ flex: 1 }} icon={Camera} title="Take one" onPress={() => add('camera')} /><Button style={{ flex: 1 }} kind="secondary" icon={ImageIcon} title="Choose" onPress={() => add('library')} /></View>}>
      {!rows.length && <Empty title="No photos yet" body="Entirely up to you. Some people like having one from the beginning." />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.l, gap: '4%' }}>
        {rows.map((p) => (
          <Press key={p.id} label={`Photo from ${formatDate(p.date)}. Delete`} onPress={async () => { if (await confirm('Delete this photo?', 'It can’t be recovered.', 'Delete', true)) void attempt(async () => { await actions.deletePhoto(p.id); deletePhotoFile(p.file); }); }} style={{ width: '48%', marginBottom: space.l }}>
            <Image source={photoUri(p.file)} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.m }} contentFit="cover" /><Txt v="small" color="muted" style={{ marginTop: space.xs }}>{formatDate(p.date, 'medium')}</Txt>
          </Press>
        ))}
      </View>
    </Page>
  );
}
