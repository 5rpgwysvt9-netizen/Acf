import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { useApp } from '../app/runtime';
import { t } from '../i18n';
import { Banner, Body, Button, Card, H1, PasswordField, Screen } from '../ui/kit';
import { space } from '../ui/theme';
import { PullRefresh } from '../ui/PullRefresh';

/** First sign-in: the person chooses their own password. Online only; never queued. */
export function WelcomeScreen() {
  const app = useApp();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (pw !== again) { setError(t('pw_same')); return; }
    setBusy(true); setError('');
    try {
      await app.engine.write('POST', 'me/password', { current_password: cur, password: pw }, { online: true });
      await app.refreshMe();
    } catch (e: any) {
      const first = e?.errors && Object.values<string[]>(e.errors)[0]?.[0];
      setError(first || (e?.offline ? t('pw_conn') : e?.message || ''));
    } finally { setBusy(false); }
  }
  return (
    <Screen>
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
        <Card>
          <H1>{t('wel_title')}</H1>
          <Body muted style={{ marginBottom: space.lg }}>{t('wel_lead')}</Body>
          <PasswordField label={t('pw_cur')} value={cur} onChangeText={setCur} />
          <PasswordField label={t('pw_new')} value={pw} onChangeText={setPw} />
          <PasswordField label={t('pw_again')} value={again} onChangeText={setAgain} />
          <Body muted style={{ marginBottom: space.md }}>{t('pw_hint')}</Body>
          {error ? <Banner kind="bad" text={error} /> : null}
          <Button title={busy ? t('wel_saving') : t('wel_btn')} onPress={save} busy={busy} />
          <Button kind="ghost" title={t('signout')} onPress={() => void app.signOut()} />
        </Card>
      </ScrollView>
    </Screen>
  );
}
