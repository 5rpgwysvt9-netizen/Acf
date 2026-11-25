import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../ui/AppText';
import { useApp } from '../app/runtime';
import { t } from '../i18n';
import { Banner, Body, Button, Sheet } from '../ui/kit';
import { color, space } from '../ui/theme';

/** Shown once after signing in on a device the server does not trust yet: details + Trust / Not now. */
export function NewDeviceSheet() {
  const app = useApp();
  const d = app.newDevice;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!d) return null;
  const rows: [string, unknown][] = [['nd_system', d.system], ['nd_browser', d.browser], ['nd_ip', d.ip], ['nd_time', d.time]];
  async function trust() {
    setBusy(true); setError('');
    try { await app.trustThisDevice(); } catch (e: any) { setError(e?.offline ? t('need_conn') : e?.message || ''); } finally { setBusy(false); }
  }
  return (
    <Sheet visible title={t('nd_title')} onClose={app.dismissNewDevice}>
      <Body>{t('nd_intro')}</Body>
      <View style={{ marginVertical: space.md, gap: 6 }}>
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: color.muted }}>{t(k)}</Text>
            <Text style={{ color: color.ink, fontWeight: '600', flexShrink: 1 }}>{String(v)}</Text>
          </View>
        ))}
      </View>
      <Body muted style={{ marginBottom: space.md }}>{t('nd_note')}</Body>
      {error ? <Banner kind="bad" text={error} /> : null}
      <View style={{ gap: space.sm }}>
        <Button title={t('nd_yes')} onPress={trust} busy={busy} />
        <Button kind="ghost" title={t('nd_no')} onPress={app.dismissNewDevice} />
      </View>
    </Sheet>
  );
}
