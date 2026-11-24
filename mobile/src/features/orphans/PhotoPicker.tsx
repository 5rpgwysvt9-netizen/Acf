import { Image } from 'expo-image';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../../app/runtime';
import type { FileRef } from '../../data/types';
import { t } from '../../i18n';
import { Banner, Body, Button, Sheet } from '../../ui/kit';
import { color, radius, space } from '../../ui/theme';
import { cropTo34, pickPhoto, takePhoto } from './photo';

/**
 * Choose or take a picture, cut it to the upright 3:4 box of the report, show it ("Check that the face is in it"),
 * then hand back a private copy kept on the phone until it is sent.
 */
export function PhotoPicker({ visible, onClose, onUse }: { visible: boolean; onClose: () => void; onUse: (f: FileRef) => void | Promise<void> }) {
  const app = useApp();
  const [prev, setPrev] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function choose(camera: boolean) {
    setErr('');
    try {
      const picked = camera ? await takePhoto() : await pickPhoto();
      if (!picked) return;
      const c = await cropTo34(picked.uri, picked.width, picked.height);
      setPrev(c.uri);
    } catch { setErr(t('p_photo_bad')); }
  }
  async function use() {
    if (!prev) return;
    setBusy(true);
    try {
      const uri = await app.keepFile(prev, 'photo.jpg');
      await onUse({ field: 'photo', uri, name: 'photo.jpg', type: 'image/jpeg' });
      setPrev(null);
      onClose();
    } catch (e: any) { setErr(e?.message || t('p_photo_bad')); }
    finally { setBusy(false); }
  }
  const close = () => { setPrev(null); setErr(''); onClose(); };
  return (
    <Sheet visible={visible} title={t('p_add_photo')} onClose={close}>
      <Body muted>{t('p_photo_shape')}</Body>
      {prev ? (
        <View style={{ alignItems: 'center', marginVertical: space.md }}>
          <Image source={{ uri: prev }} style={{ width: 180, height: 240, borderRadius: radius.sm, backgroundColor: color.fill }} contentFit="cover" accessibilityLabel={t('p_add_photo')} />
        </View>
      ) : null}
      {err ? <Banner kind="bad" text={err} /> : null}
      <View style={{ gap: space.sm, marginTop: space.md }}>
        {prev ? <Button testID="usePhoto" title={t('p_photo_use')} onPress={use} busy={busy} /> : null}
        <Button kind={prev ? 'ghost' : 'main'} title={t('ws_choose')} onPress={() => void choose(false)} />
        <Button kind="ghost" title={t('at_cam_file')} onPress={() => void choose(true)} />
        <Button kind="ghost" title={t('cancel')} onPress={close} />
      </View>
    </Sheet>
  );
}
