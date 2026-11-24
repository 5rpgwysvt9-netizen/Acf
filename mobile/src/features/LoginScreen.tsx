import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../app/runtime';
import { t } from '../i18n';
import { Banner, Body, Button, Card, Field, H1, PasswordField, Screen } from '../ui/kit';
import { color, space } from '../ui/theme';
import { Icon } from '../ui/Icon';
import { PullRefresh } from '../ui/PullRefresh';

export function LoginScreen() {
  const app = useApp();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!login.trim() || !password) { setError(t('login_err')); return; }
    setBusy(true); setError('');
    try { await app.signIn(login.trim(), password, remember); }
    catch (e: any) { setError(e?.message || t('login_fail')); }
    finally { setBusy(false); }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginTop: space.xl }}>
            <Image source={require('../../assets/logo.jpg')} style={{ width: 84, height: 84, borderRadius: 22 }} accessibilityLabel={t('brand')} />
            <Text style={{ marginTop: space.md, fontSize: 18, fontWeight: '700', color: color.ink, textAlign: 'center' }}>{t('brand')}</Text>
            <Text style={{ color: color.muted }}>{t('staff')}</Text>
          </View>
          <Card>
            <H1>{t('signin')}</H1>
            <Body muted style={{ marginBottom: space.lg }}>{t('login_hint')}</Body>
            {app.sync.expired && app.sync.waiting > 0 ? <View style={{ marginBottom: space.md }}><Banner kind="bad" text={t('login_expired')} /></View> : null}
            {!app.online ? <View style={{ marginBottom: space.md }}><Banner text={t('login_offline')} /></View> : null}
            <Field testID="loginId" label={t('login_id')} value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" autoComplete="username" />
            <PasswordField testID="loginPassword" label={t('password')} value={password} onChangeText={setPassword} textContentType="password" autoComplete="password" onSubmitEditing={submit} returnKeyType="go" />
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: remember }} onPress={() => setRemember((v) => !v)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: space.lg }}>
              <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: color.ink, backgroundColor: remember ? color.lime : color.card, alignItems: 'center', justifyContent: 'center' }}>
                {remember ? <Icon name="check" size={16} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600', color: color.ink }}>{t('remember_me')}</Text>
                <Text style={{ color: color.muted, fontSize: 13 }}>{t('remember_hint')}</Text>
              </View>
            </Pressable>
            {error ? <View style={{ marginBottom: space.md }}><Banner kind="bad" text={error} /></View> : null}
            <Button testID="loginSubmit" title={busy ? t('login_busy') : t('signin')} onPress={submit} busy={busy} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
