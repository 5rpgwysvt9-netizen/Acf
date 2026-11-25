import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { partnerName } from '../../data/partners';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Banner, Body, Card, Chip, H1, Row } from '../../ui/kit';
import { BackBar, Empty } from '../../ui/extra';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { PartnerLogo } from '../partners/PartnerLogo';

/** Departments: the partners (tap one to open its departments) and the departments shared by all partners. */
export function DepartmentsScreen() {
  const app = useApp();
  const nav = useNav();
  const pres = app.can('partners.manage');
  const shared: { id: string; icon: string; title: string; sub: string }[] = [];
  if (app.can('attendance.clock') || app.can('attendance.manage')) shared.push({ id: 'attendance', icon: 'clock', title: 'dp_att', sub: 'dp_att_sub' });
  if (app.can('work.view')) shared.push({ id: 'work', icon: 'pulse', title: 'dp_work', sub: 'dp_work_sub' });
  const label = (s: string, usable: boolean, here: boolean) => (s === 'paused' ? t(usable ? 'pk_ro' : 'pt_s_paused') : here ? t('pt_here') : t(`pt_s_${s}`));
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
      <H1>{t('dp_title')}</H1>
      {app.partners.length ? (
        <View style={{ gap: space.sm }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{t('dp_partner')}</Text>
          <Body muted>{t('dp_partner_note2')}</Body>
          {app.partners.map((p) => {
            const look = p.status === 'paused' && pres;
            const usable = p.status === 'active' || look;
            const here = p.code === app.partner;
            return (
              <Card key={p.code} style={{ opacity: usable ? 1 : 0.6 }}>
                <Row left={<PartnerLogo code={p.code} name={partnerName(p, app.lang)} size={48} />} title={partnerName(p, app.lang)} onPress={usable ? () => { void app.selectPartner(p.code); nav.push({ name: 'partner', code: p.code }); } : undefined}
                  trailing={<Chip text={label(p.status, usable, here)} kind={p.status === 'active' ? 'ok' : 'default'} />} />
              </Card>
            );
          })}
        </View>
      ) : <Empty text={app.online ? t('loading') : t('offline_none')} />}
      {shared.length ? (
        <View style={{ gap: space.sm }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{t('dp_shared')}</Text>
          <Card>{shared.map((x) => <Row key={x.id} icon={x.icon} title={t(x.title)} subtitle={t(x.sub)} onPress={() => nav.openSection(x.id)} />)}</Card>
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
      <BackBar title={p ? partnerName(p, app.lang) : t('pp_back')} onBack={nav.pop} action={p ? <PartnerLogo code={p.code} name={partnerName(p, app.lang)} size={40} /> : undefined} />
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}>
        {!p ? <Banner text={t('pp_gone')} /> : p.status === 'not_setup' ? <Card><Text style={{ fontWeight: '700', color: color.ink }}>{t('pp_none')}</Text><Body muted>{t('pp_none_sub')}</Body></Card>
          : !usable ? <Banner text={t('pp_paused')} /> : (
            <>
              {look ? <Banner text={t('pp_look')} /> : null}
              <Text style={{ fontWeight: '700', color: color.ink }}>{t('pp_deps')}</Text>
              <Card>
                {app.can('children.view') ? <Row icon="users" title={t('dp_aytam')} subtitle={t('dp_aytam_sub')} onPress={() => nav.push({ name: 'people' })} /> : null}
                {app.can('education.view') ? <Row icon="book" title={t('dp_edu')} subtitle={t('dp_edu_sub')} onPress={() => nav.push({ name: 'education' })} /> : null}
              </Card>
            </>
          )}
      </ScrollView>
    </View>
  );
}
