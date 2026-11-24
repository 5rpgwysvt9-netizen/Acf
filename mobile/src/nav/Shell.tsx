import React, { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../app/runtime';
import { splitMenu, type MenuItem } from '../auth/menu';
import { HomeScreen } from '../features/HomeScreen';
import { SettingsScreen } from '../features/SettingsScreen';
import { t } from '../i18n';
import { PartnerBar, PARTNER_SECTIONS } from './partnerBar';
import { Banner, Avatar, CircleButton, CountBadge, Sheet, Row } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { SyncChip } from '../ui/SyncChip';
import { color, radius, shadow, space } from '../ui/theme';

/** Top bar + role-filtered pill menu + floating tab bar + More sheet. Sections not built yet show their name (later phases). */
export function Shell() {
  const app = useApp();
  const [current, setCurrent] = useState('dashboard');
  const [more, setMore] = useState(false);
  const insets = useSafeAreaInsets();
  const perms = app.user?.permissions ?? [];
  const { core, more: rest } = splitMenu(perms);
  const go = (m: MenuItem) => { setCurrent(m.id); setMore(false); };
  const label = (m: MenuItem) => t(m.label);
  const inMore = rest.some((m) => m.id === current);

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <SafeAreaView edges={['top']} style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <View style={{ width: 43, height: 43, borderRadius: 14, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center', ...shadow }}>
            <Image source={require('../../assets/logo.jpg')} style={{ width: 34, height: 34, borderRadius: 9 }} accessibilityLabel={t('brand')} />
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontWeight: '700', color: color.ink }}>{t('brand')}</Text>
          </View>
          <SyncChip state={app.sync} onPress={() => setCurrent('settings')} />
          <CircleButton icon="bell" label={t('notif_title')} onPress={() => undefined} badge={app.notices} dot={app.sync.failed > 0 || app.sync.expired} />
          <CircleButton icon="globe" label={t('lang_btn')} onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')} testID="langToggle" />
          <Pressable accessibilityRole="button" accessibilityLabel={t('n_set')} onPress={() => setCurrent('settings')}><Avatar name={app.user?.name} size={42} /></Pressable>
        </View>
      </SafeAreaView>

      {!app.online ? <View style={{ paddingHorizontal: space.lg }}><Banner text={t('stale')} /></View> : null}
      {app.sync.expired && app.sync.waiting > 0 ? <View style={{ paddingHorizontal: space.lg, marginTop: space.sm }}><Banner kind="bad" text={t('expired_bar')} /></View> : null}

      {PARTNER_SECTIONS.includes(current) ? <PartnerBar /> : null}

      <View style={{ flex: 1 }}>
        {current === 'settings' ? <SettingsScreen /> : <HomeScreen section={current} onOpen={setCurrent} />}
      </View>

      {/* floating tab bar: Home first, then the role's places, More last */}
      <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 6, backgroundColor: color.card, borderRadius: radius.pill, padding: 6, borderWidth: 1, borderColor: color.line, ...shadow }}>
          {core.map((m) => {
            const on = current === m.id;
            return (
              <Pressable key={m.id} testID={`tab-${m.id}`} accessibilityRole="tab" accessibilityLabel={label(m)} accessibilityState={{ selected: on }} onPress={() => go(m)}
                style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.ink : 'transparent' }}>
                <Icon name={m.icon} size={22} tint={on ? color.white : color.ink} />
                {m.id === 'chat' ? <CountBadge n={app.unread} /> : null}
              </Pressable>
            );
          })}
          <Pressable testID="tab-more" accessibilityRole="button" accessibilityLabel={t('n_more')} onPress={() => setMore(true)}
            style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: inMore ? color.ink : 'transparent' }}>
            <Icon name="dots" size={22} tint={inMore ? color.white : color.ink} />
          </Pressable>
        </View>
      </View>

      <Sheet visible={more} title={t('n_more')} onClose={() => setMore(false)}>
        <ScrollView>
          {rest.map((m) => <Row key={m.id} icon={m.icon} title={label(m)} onPress={() => go(m)} />)}
          <Row icon="gear" title={t('n_set')} onPress={() => { setCurrent('settings'); setMore(false); }} />
        </ScrollView>
      </Sheet>
    </View>
  );
}
