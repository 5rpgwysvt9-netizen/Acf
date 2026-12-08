import React from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading } from '../../ui/extra';
import { Banner, Body, Card, Row } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { SCHEMA } from './fields';
import { ContractChip, FieldRows, useDyn } from './kit';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

/** An institution (madrasa or markaz): its details (tap to edit) and the teachers working there. Needs a connection. */
export function PlaceScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const lang = getLang();
  const dyn = useDyn();
  const r = useResource<any>(`edu/institutions/${id}`);
  const d = r.data;
  if (!d) return <View style={{ flex: 1 }}><BackBar title={t('pl_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={app.online ? r.error ?? '' : t('edu_conn')} />}</View>;
  const name = lang === 'ar' && d.name_ar ? d.name_ar : d.name_en;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={name} onBack={nav.pop} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <Card>
          <Text style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{name}</Text>
          <Text style={{ color: color.muted }}>{t(d.kind === 'madrasa' ? 'f_madrasa' : 'f_markaz')}{d.partnership === 'partner' ? ` · ${t('f_partner')}` : ''}</Text>
        </Card>
        <Card><Text style={H}>{t('pl_title')}</Text><FieldRows fields={SCHEMA.institution} data={d} path={`edu/institutions/${id}`} canEdit={app.can('education.manage')} dyn={dyn} onSaved={r.reload} /></Card>
        <Card>
          <Text style={H}>{t('pl_teachers')} · {d.teachers.length}</Text>
          {d.teachers.length === 0 ? <Body muted>{t('pl_none')}</Body> : d.teachers.map((x: any) => <Row key={x.id} title={lang === 'ar' && x.name_ar ? x.name_ar : x.name_en} trailing={<ContractChip state={x.contract_state} />} onPress={() => nav.push({ name: 'teacher', id: x.id })} />)}
        </Card>
      </AppScroll>
    </View>
  );
}
const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };
