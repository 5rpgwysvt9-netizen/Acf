import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../ui/AppText';
import { useApp } from '../app/runtime';
import type { SavedFile } from '../data/saved';
import { locale, t } from '../i18n';
import { Body, Button, Card, Row } from '../ui/kit';
import { color, space } from '../ui/theme';
import { fileSize } from './files/format';

/** Reports, ZIP files and backups saved on this phone: open (share sheet) or delete. They are removed on sign-out. */
export function SavedFiles() {
  const app = useApp();
  const [list, setList] = useState<SavedFile[]>([]);
  const { savedFiles } = app;
  const load = useCallback(() => { void savedFiles().then(setList); }, [savedFiles]);
  useEffect(() => { let live = true; void savedFiles().then((l) => { if (live) setList(l); }); return () => { live = false; }; }, [savedFiles]);
  return (
    <Card>
      <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('sf_title')}</Text>
      <Body muted>{t('sf_note')}</Body>
      {list.length === 0 ? <Body muted>{t('sf_none')}</Body> : list.map((f) => (
        <View key={f.uri} style={{ gap: 4 }}>
          <Row title={f.name} subtitle={`${fileSize(f.size)} · ${new Date(f.at).toLocaleString(locale())}`} onPress={() => void app.openFile(f)} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}><Button kind="ghost" title={t('fm_open')} onPress={() => void app.openFile(f)} /></View>
            <View style={{ flex: 1 }}><Button testID={`del-${f.name}`} kind="ghost" title={t('discard')} onPress={() => { void app.deleteSaved(f.uri).then(load); }} /></View>
          </View>
        </View>
      ))}
    </Card>
  );
}
