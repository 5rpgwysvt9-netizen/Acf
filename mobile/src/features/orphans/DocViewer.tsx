import React, { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { isImageName, removeFile } from '../../data/download';
import { t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { Banner, Button } from '../../ui/kit';
import { Gallery } from '../../ui/Gallery';
import { color, space } from '../../ui/theme';

/**
 * Opens one of an orphan's papers. It is fetched with the sign-in token into the app's private temporary folder (never the gallery),
 * shown here when it is a picture, or handed to the "Open in" sheet when it is a PDF. The temporary copy is deleted when this closes.
 */
export function DocViewer({ childId, type, onClose }: { childId: number; type: string; onClose: () => void }) {
  const app = useApp();
  const [file, setFile] = useState<{ uri: string; name: string } | null>(null);
  const [err, setErr] = useState('');
  const { download, openFile } = app;
  useEffect(() => {
    let live = true; let got: string | null = null;
    (async () => {
      try {
        const d = await download(`children/${childId}/documents/${type}/download`, { where: 'tmp', fallbackName: type });
        got = d.uri;
        if (!live) return;
        if (isImageName(d.name)) setFile({ uri: d.uri, name: d.name });
        else { await openFile(d); onClose(); }
      } catch (e: any) { if (live) setErr(e?.offline ? t('need_conn') : e?.message ?? ''); }
    })();
    return () => { live = false; if (got) removeFile(got); };
  }, [childId, type, download, openFile, onClose]);
  if (file) return <Gallery items={[{ key: type, uri: file.uri, label: t(`d_${type}`) }]} title={t(`d_${type}`)} onClose={onClose} />;   // a picture opens in the gallery; a PDF goes to the system viewer
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: space.lg }}>
        {err ? <Banner kind="bad" text={err} /> : <Loading text={t('loading')} />}
        <Text style={{ color: color.white, marginVertical: space.sm }}>{t(`d_${type}`)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('wk_close')} onPress={onClose}><Button kind="ghost" title={t('wk_close')} onPress={onClose} /></Pressable>
      </View>
    </Modal>
  );
}
