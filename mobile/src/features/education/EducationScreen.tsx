import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';

import { useResource } from '../../data/useResource';
import { getLang, t } from '../../i18n';
import { PartnerBar } from '../../nav/partnerBar';
import { useNav } from '../../nav/stack';
import { BackBar, Empty, Loading, PillRow } from '../../ui/extra';
import { Banner, Body, Button, Card, Row } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { MonthNav, Figures } from '../attendance/parts';
import { monthNow } from '../attendance/time';
import { ContractChip } from './kit';
import { PullRefresh } from '../../ui/PullRefresh';

const TABS = ['teachers', 'salaries', 'institutions', 'curricula'] as const;
const nm = (x: { name_ar?: string | null; name_en: string }, lang: string) => (lang === 'ar' && x.name_ar ? x.name_ar : x.name_en);

/** Education: teachers (with contract state), salaries, institutions (madrasa, markaz), curricula. Needs a connection. */
export function EducationScreen() {
  const app = useApp();
  const nav = useNav();
  const lang = getLang();
  const canSalary = app.can('education.salary');
  const tabs = TABS.filter((k) => k !== 'salaries' || canSalary);
  const [tab, setTab] = useState<(typeof TABS)[number]>('teachers');
  const [month, setMonth] = useState(monthNow());
  const sum = useResource<any>('edu/summary', { cache: false });
  const teachers = useResource<any[]>('edu/teachers', { cache: false });
  const insts = useResource<any[]>('edu/institutions', { cache: false });
  const curr = useResource<any[]>('edu/curricula', { cache: false });
  const sal = useResource<any>(canSalary && tab === 'salaries' ? `edu/salaries?month=${month}` : null, { cache: false });
  const hidden = app.user?.preferences?.show_amounts === false;
  const php = (n: number) => (hidden ? '••••' : `PHP ${Number(n || 0).toLocaleString('en-US')}`);
  const loading = sum.loading || teachers.loading;
  const err = sum.error ?? teachers.error;

  async function generate() {
    try { const r = await app.engine.write('POST', 'edu/salaries/generate', { month }, { online: true }); toast(t('sal_made', { n: (r.data ?? r).created })); sal.reload(); }
    catch (e: any) { toast(e?.offline ? t('edu_conn') : e?.message ?? ''); }
  }
  async function pay(teacherId: number, to: 'paid' | 'pending') {
    try { await app.engine.write('PUT', `edu/teachers/${teacherId}/salaries/${month}`, { status: to }, { online: true }); sal.reload(); }
    catch (e: any) { toast(e?.offline ? t('edu_conn') : e?.message ?? ''); }
  }
  const attn: any[] = sum.data?.attention ?? [];

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('edu_title')} onBack={nav.pop} />
      <PartnerBar />
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }}>
        <Body muted>{t('edu_lead')}</Body>
        {attn.length ? (
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{t('edu_attn')}</Text>
            {attn.map((a) => <Row key={a.id} title={nm(a, lang)} trailing={<ContractChip state={a.state} days={a.days_left} />} onPress={() => nav.push({ name: 'teacher', id: a.id })} />)}
          </Card>
        ) : null}
        <PillRow items={tabs.map((k) => ({ k, label: t(`tb_${k}`) }))} value={tab} onChange={(k) => setTab(k as (typeof TABS)[number])} />
        {loading && !teachers.data ? <Loading /> : err && !teachers.data ? <Banner kind="bad" text={app.online ? err : t('edu_conn')} /> : null}

        {tab === 'teachers' && teachers.data ? (teachers.data.length === 0 ? <Empty text={t('edu_none_t')} /> : teachers.data.map((x) => (
          <Row key={x.id} title={nm(x, lang)} subtitle={`${x.ref}${x.institution ? ` · ${x.institution}` : ''}${x.status !== 'active' ? ` · ${t('s_inactive')}` : ''}`} trailing={<ContractChip state={x.contract_state} days={x.days_left} />} onPress={() => nav.push({ name: 'teacher', id: x.id })} />
        ))) : null}

        {tab === 'institutions' && insts.data ? (insts.data.length === 0 ? <Empty text={t('edu_none_i')} /> : insts.data.map((x) => (
          <Row key={x.id} title={nm(x, lang)} subtitle={`${t(x.kind === 'madrasa' ? 'madrasa_tag' : 'markaz_tag')}${x.partnership === 'partner' ? ` · ${t('partner_tag')}` : ''} · ${t('teachers_n', { n: x.teachers_count })}${x.status === 'ended' ? ` · ${t('s_ended')}` : ''}`} onPress={() => nav.push({ name: 'place', id: x.id })} />
        ))) : null}

        {tab === 'curricula' && curr.data ? (curr.data.length === 0 ? <Empty text={t('edu_none_c')} /> : curr.data.map((x) => {
          const title = lang === 'ar' && x.title_ar ? x.title_ar : x.title_en;
          return <Row key={x.id} title={title} subtitle={`${x.source || ''} · ${t('units_n', { n: x.units_count })} · ${t('teachers_n', { n: x.teachers_count })}`} onPress={() => nav.push({ name: 'curriculum', id: x.id })} />;
        })) : null}

        {tab === 'salaries' ? (
          <View style={{ gap: space.md }}>
            <MonthNav month={month} onChange={setMonth} lang={lang} />
            {!sal.data ? (sal.loading ? <Loading /> : <Banner kind="bad" text={sal.error ?? ''} />) : sal.data.rows.length === 0 ? (
              <><Body muted>{t('sal_none')}</Body>{app.can('education.manage') ? <Button testID="genSalaries" title={t('sal_make')} onPress={() => void generate()} /> : null}</>
            ) : (
              <>
                <Figures items={[[t('sal_total_paid'), php(sal.data.totals.paid_total)], [t('sal_total_due'), php(sal.data.totals.due_total)]]} />
                {sal.data.rows.map((r: any) => {
                  const paid = r.status === 'paid';
                  return <Row key={r.teacher_id} title={nm(r, lang)} subtitle={`${php(r.amount)} · ${t(r.method === 'bank' ? 'sal_bank' : 'sal_cash')}`} trailing={<Button kind={paid ? 'ghost' : 'main'} title={paid ? t('sal_paid') : t('sal_mark')} onPress={() => void pay(r.teacher_id, paid ? 'pending' : 'paid')} />} />;
                })}
                {app.can('education.manage') ? <Button kind="ghost" title={t('sal_make')} onPress={() => void generate()} /> : null}
              </>
            )}
          </View>
        ) : null}
        <Text style={{ height: 1 }}>{''}</Text>
      </ScrollView>
      {app.can('education.manage') && tab !== 'salaries' ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: 24, alignItems: 'center' }}>
          <Button testID="eduAdd" title={`+ ${t(tab === 'teachers' ? 'edu_add_t' : tab === 'institutions' ? 'edu_add_i' : 'edu_add_c')}`} onPress={() => nav.push({ name: 'eduNew', kind: tab === 'teachers' ? 'teacher' : tab === 'institutions' ? 'institution' : 'curriculum' })} />
        </View>
      ) : null}
    </View>
  );
}
