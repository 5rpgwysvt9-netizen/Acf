import React from 'react';
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { partnerName } from '../../data/partners';
import { isRTL, t } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { StatusScreen } from '../../ui/StatusScreen';
import { useNav } from '../../nav/stack';
import { Banner, Body, Card, H1 } from '../../ui/kit';
import { BackBar } from '../../ui/extra';
import { color, shadow, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { PartnerLogo } from '../partners/PartnerLogo';

/** A department card (the web's): a small accent tab on top, an icon and an arrow, a bold title and a grey line. */
function DeptCard({ icon, title, sub, onPress, testID }: { icon: string; title: string; sub: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, paddingTop: 12, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ position: 'absolute', top: 0, start: 16, width: 56, height: 22, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: color.lime }} />
      <View style={{ backgroundColor: color.card, borderRadius: 22, padding: 18, gap: 10, minHeight: 150, borderWidth: 1, borderColor: color.cardLine, ...shadow }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Icon name={icon} size={32} />
          <View style={{ transform: [{ scaleX: isRTL() ? -1 : 1 }] }}><Icon name="chev" size={18} tint={color.muted} /></View>
        </View>
        <Text style={{ fontSize: 20, fontWeight: '700', color: color.ink }}>{title}</Text>
        <Text style={{ fontSize: 15, lineHeight: 21, color: color.muted }}>{sub}</Text>
      </View>
    </Pressable>
  );
}

/** A partner as a folder (the web's "fd"): stacked papers behind a card with the logo, the name, its status in capitals, the Arabic name and a short about text. */
function Folder({ wide, usable, onPress, logo, name, status, on, nameAr, about, testID }: { wide: boolean; usable: boolean; onPress?: () => void; logo: React.ReactNode; name: string; status: string; on: boolean; nameAr?: string | null; about: string; testID?: string }) {
  const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });
  return (
    <Pressable testID={testID} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={`${name}. ${status}`} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => ({ width: wide ? '47.5%' : '100%', flexGrow: 1, paddingTop: 26, opacity: pressed ? 0.9 : 1 })}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, start: 20, width: '40%', height: 44, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: '#eeeef0' }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 10, start: 14, end: 14, height: 52, borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#fafafb', borderWidth: 1, borderColor: color.cardLine }} />
      <View style={{ backgroundColor: color.card, borderRadius: 28, padding: 20, gap: 12, borderWidth: 1, borderColor: color.cardLine, ...shadow }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: color.white, borderWidth: 1, borderColor: color.cardLine, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{logo}</View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, lineHeight: 25, fontWeight: '700', color: color.ink }}>{name}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: on ? '#3fb27f' : '#9a9a9a' }} />
              <Text numberOfLines={1} style={{ fontSize: 12, letterSpacing: 1.6, color: color.text, textTransform: 'uppercase', fontFamily: mono }}>{status}</Text>
            </View>
          </View>
        </View>
        <View style={{ minHeight: 64 }}>
          {nameAr ? <Text style={{ fontSize: 16, fontWeight: '700', color: color.ink, textAlign: 'left', writingDirection: 'rtl' }}>{nameAr}</Text> : null}
          <Text style={{ fontSize: 15, lineHeight: 22, color: color.muted, marginEnd: 60 }}>{about}</Text>
        </View>
        {onPress ? <View style={{ position: 'absolute', end: 18, bottom: 18, width: 50, height: 44, borderRadius: 16, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center', ...shadow }}><Icon name="dots" size={22} /></View> : null}
      </View>
    </Pressable>
  );
}

/** Departments: the partners (tap one to open its departments) and the departments shared by all partners. */
export function DepartmentsScreen() {
  const app = useApp();
  const nav = useNav();
  const pres = app.can('partners.manage');
  const wide = useWindowDimensions().width >= 520;
  const shared: { id: string; icon: string; title: string; sub: string }[] = [];
  if (app.can('attendance.clock') || app.can('attendance.manage')) shared.push({ id: 'attendance', icon: 'clock', title: 'dp_att', sub: 'dp_att_sub' });
  if (app.can('work.view')) shared.push({ id: 'work', icon: 'pulse', title: 'dp_work', sub: 'dp_work_sub' });
  const label = (s: string, usable: boolean, here: boolean) => (s === 'paused' ? t(usable ? 'pk_ro' : 'pt_s_paused') : here ? t('pt_here') : t(`pt_s_${s}`));
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
      <H1>{t('dp_title')}</H1>
      {app.partners.length ? (
        <View style={{ gap: space.sm }}>
          <Text accessibilityRole="header" style={{ fontSize: 14, fontWeight: '600', letterSpacing: 1, color: color.muted, textTransform: 'uppercase' }}>{t('dp_partner')}</Text>
          <Body muted style={{ marginBottom: space.sm }}>{t('dp_partner_note2')}</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
            {app.partners.map((p) => {
              const look = p.status === 'paused' && pres;
              const usable = p.status === 'active' || look;
              const here = p.code === app.partner;
              return (
                <Folder key={p.code} wide={wide} usable={usable} testID={`folder-${p.code}`} onPress={usable ? () => { void app.selectPartner(p.code); nav.push({ name: 'partner', code: p.code }); } : undefined}
                  logo={<PartnerLogo code={p.code} name={partnerName(p, app.lang)} size={52} />} name={partnerName(p, app.lang)} status={label(p.status, usable, here)} on={p.status === 'active'}
                  nameAr={app.lang !== 'ar' ? p.name_ar : null} about={t(`dp_about_${p.code}`) === `dp_about_${p.code}` ? t('dp_about_default') : t(`dp_about_${p.code}`)} />
              );
            })}
          </View>
        </View>
      ) : <StatusScreen kind={app.online ? 'error' : 'saved'} text={app.online ? t('loading') : undefined} />}
      {shared.length ? (
        <View style={{ gap: space.md }}>
          <Text accessibilityRole="header" style={{ fontSize: 14, fontWeight: '600', letterSpacing: 1, color: color.muted, textTransform: 'uppercase' }}>{t('dp_shared')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {shared.map((x) => (
              <DeptCard key={x.id} testID={`shared-${x.id}`} icon={x.icon} title={t(x.title)} sub={t(x.sub)} onPress={() => nav.openSection(x.id)} />
            ))}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

/** One partner's own page: its departments (Orphans and Education). */
export function PartnerScreen({ code }: { code: string }) {
  const app = useApp();
  const nav = useNav();
  const p = app.partners.find((x) => x.code === code);
  const look = p?.status === 'paused' && app.can('partners.manage');
  const usable = p && (p.status === 'active' || look);
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={p ? partnerName(p, app.lang) : t('pp_back')} onBack={nav.pop} />
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}>
        {!p ? <Banner text={t('pp_gone')} /> : p.status === 'not_setup' ? <Card><Text style={{ fontWeight: '700', color: color.ink }}>{t('pp_none')}</Text><Body muted>{t('pp_none_sub')}</Body></Card>
          : !usable ? <Banner text={t('pp_paused')} /> : (
            <>
              {look ? <Banner text={t('pp_look')} /> : null}
              <Text accessibilityRole="header" style={{ fontSize: 14, fontWeight: '600', letterSpacing: 1, color: color.muted, textTransform: 'uppercase' }}>{t('pp_deps')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
                {app.can('children.view') ? <DeptCard testID="dept-orphans" icon="users" title={t('dp_aytam')} sub={t('dp_aytam_sub')} onPress={() => nav.push({ name: 'people' })} /> : null}
                {app.can('education.view') ? <DeptCard testID="dept-edu" icon="book" title={t('dp_edu')} sub={t('dp_edu_sub')} onPress={() => nav.push({ name: 'education' })} /> : null}
              </View>
            </>
          )}
      </ScrollView>
    </View>
  );
}
