import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../app/runtime';
import { isRTL, t } from '../i18n';
import { Banner } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { BrandLogo } from '../ui/BrandLogo';
import { brandLanguages } from '../ui/brand';
import { PullRefresh } from '../ui/PullRefresh';
import { color, space, onAccentWeight } from '../ui/theme';
import { Tap } from '../ui/Tap';

const LINE = '#6b6b6b';        // the underline of the fields
const LABEL = '#8a8d86';        // grey labels and hints, as on the website's sign-in page

/** An underlined field (no box), the label above it, as on the website's sign-in page. */
function LineField({ label, value, onChangeText, testID, secure, ...rest }: { label: string; value: string; onChangeText: (v: string) => void; testID?: string; secure?: boolean } & Record<string, unknown>) {
  const [show, setShow] = useState(false);
  const rtl = isRTL();
  return (
    <View style={{ marginTop: space.xl }}>
      <Text style={{ fontSize: 17, color: LABEL, textAlign: rtl ? 'right' : 'left' }}>{label}</Text>
      <View style={{ borderBottomWidth: 2, borderBottomColor: LINE, flexDirection: 'row', alignItems: 'center' }}>
        <TextInput
          testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} secureTextEntry={secure && !show} autoCorrect={false} autoCapitalize="none"
          style={{ flex: 1, minHeight: 56, fontSize: 20, color: color.ink, paddingVertical: 10, paddingHorizontal: 4, textAlign: rtl ? 'right' : 'left' }} {...rest}
        />
        {secure ? (
          <Pressable accessibilityRole="button" accessibilityLabel={show ? t('pw_hide') : t('pw_show')} onPress={() => setShow((v) => !v)} hitSlop={10} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={show ? 'eye-off' : 'eye'} size={26} tint={LABEL} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Sign in. The look follows the website's sign-in page: white page, logo and name on top, underlined fields, the language link and the Sign in button on one line. */
export function LoginScreen() {
  const app = useApp();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pw = useRef<{ focus: () => void } | null>(null);
  const rtl = isRTL();

  async function submit() {
    if (!login.trim() || !password) { setError(t('login_err')); return; }
    setBusy(true); setError('');
    try { await app.signIn(login.trim(), password, remember); }
    catch (e: any) { setError(e?.message || t('login_fail')); }
    finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.white }} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.xl, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
            <BrandLogo size={52} />
            <Text style={{ flex: 1, fontSize: 21, fontWeight: '700', color: '#555', textAlign: rtl ? 'right' : 'left' }}>{t('brand')}</Text>
          </View>

          <Text accessibilityRole="header" style={{ marginTop: 44, fontSize: 38, fontWeight: '800', color: color.ink, letterSpacing: -1, textAlign: rtl ? 'right' : 'left' }}>{t('signin')}</Text>

          {app.sync.expired && app.sync.waiting > 0 ? <View style={{ marginTop: space.md }}><Banner kind="bad" text={t('login_expired')} /></View> : null}
          {!app.online ? <View style={{ marginTop: space.md }}><Banner text={t('login_offline')} /></View> : null}

          <LineField testID="loginId" label={t('login_id')} value={login} onChangeText={setLogin} keyboardType="email-address" textContentType="username" autoComplete="username" returnKeyType="next" onSubmitEditing={() => pw.current?.focus()} />
          <LineField testID="loginPassword" label={t('password')} value={password} onChangeText={setPassword} secure textContentType="password" autoComplete="password" returnKeyType="go" onSubmitEditing={submit} ref={pw} />

          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: remember }} accessibilityLabel={t('remember_me')} onPress={() => setRemember((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 36 }}>
            <View style={{ width: 28, height: 28, borderRadius: 7, borderWidth: 2.5, borderColor: color.brand, backgroundColor: remember ? color.lime : color.white, alignItems: 'center', justifyContent: 'center' }}>
              {remember ? <Icon name="check" size={20} tint={color.onAccent} /> : null}
            </View>
            <Text style={{ fontSize: 19, color: LABEL }}>{t('remember_me')}</Text>
          </Pressable>
          <Text style={{ marginTop: 22, fontSize: 17, lineHeight: 26, color: LABEL, textAlign: rtl ? 'right' : 'left' }}>{t('remember_hint')}</Text>
          <Text style={{ marginTop: 22, fontSize: 17, lineHeight: 26, color: LABEL, textAlign: rtl ? 'right' : 'left' }}>{t('login_hint')}</Text>

          {error ? <View style={{ marginTop: space.lg, gap: space.sm }}><Banner kind="bad" text={error} />{error === t('login_fail') && login && !login.includes('@') ? <Text testID="askCode" style={{ fontSize: 16, lineHeight: 24, color: color.muted, textAlign: rtl ? 'right' : 'left' }}>{t('login_ask_code')}</Text> : null}</View> : null}

          <View style={{ marginTop: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {brandLanguages().length > 1 ? (
              <Pressable testID="loginLang" accessibilityRole="button" accessibilityLabel={t('lang_btn')} hitSlop={12} onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: color.brand }}>{t('lang_btn')}</Text>
              </Pressable>
            ) : <View />}
            <Tap testID="loginSubmit" accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} onPress={submit} disabled={busy}
              style={({ pressed }) => ({ minWidth: 150, minHeight: 56, borderRadius: 8, backgroundColor: color.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, opacity: busy ? 0.6 : pressed ? 0.85 : 1 })}>
              <Text numberOfLines={1} style={{ fontSize: 21, fontWeight: onAccentWeight, color: color.onAccent }}>{busy ? t('login_busy') : t('signin')}</Text>
            </Tap>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
