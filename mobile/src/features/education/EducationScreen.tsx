import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../../ui/AppText';
import { useApp } from '../../app/runtime';

import { useResource } from '../../data/useResource';
import { getLang, t } from '../../i18n';
import { PartnerBar } from '../../nav/partnerBar';
import { useNav } from '../../nav/stack';
import { SORTS, sortRows } from '../../ui/sorting';
import { SortButton, useSortChoice } from '../../ui/SortSheet';
import { Crumbs, Empty, Loading, Pager, PillRow } from '../../ui/extra';
import { Avatar, Banner, Body, Button, Card, Row, Sheet } from '../../ui/kit';
import { IGroup, IRow } from '../settings/IosList';
import { NumbersSheet } from '../orphans/NumbersSheet';
import { Icon } from '../../ui/Icon';
import { partnerName } from '../../data/partners';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { MonthNav, Figures } from '../attendance/parts';
import { monthNow } from '../attendance/time';
import { ContractChip } from './kit';
import { ImportSheet, TeacherAccountsSheet } from './EduTools';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

const TABS = ['teachers', 'salaries', 'institutions', 'curricula'] as const;
/** A small white pill with an optional green dot (the web's Sponsored / Active). */
function Pill({ text, dot }: { text: string; dot?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: color.line, borderRadius: 999, paddingHorizontal: 10, minHeight: 28, backgroundColor: color.white }}>
      {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#3fb27f' }} /> : null}
      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: color.ink }}>{text}</Text>
    </View>
  );
}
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
  const [q, setQ] = useState('');
  const [sortK, setSortK] = useSortChoice('teachers');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [edSet, setEdSet] = useState(false);       // the Education settings sheet
  const [numbers, setNumbers] = useState(false);
  const [tool, setTool] = useState<'' | 'import' | 'accounts'>('');
  const sum = useResource<any>('edu/summary');
  const teachers = useResource<any[]>('edu/teachers');
  const insts = useResource<any[]>('edu/institutions');
  const curr = useResource<any[]>('edu/curricula');
  const sal = useResource<any>(canSalary && tab === 'salaries' ? `edu/salaries?month=${month}` : null, { cache: false });
  const hidden = app.user?.preferences?.show_amounts === false;
  const php = (n: number) => (hidden ? '••••' : `PHP ${Number(n || 0).toLocaleString('en-US')}`);
  const hasNumbers = (teachers.data ?? []).some((x: any) => 'number' in x);   // an older server sends no numbers: then the tool is not offered
  const blankN = hasNumbers ? (teachers.data ?? []).filter((x: any) => !x.number && x.status === 'active').length : 0;   // active teachers with no number yet (as the website counts)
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
      <Crumbs here={t('edu_title')} trail={[{ label: partnerName(app.partners.find((p) => p.code === app.partner) ?? { code: app.partner, name_en: app.partner, status: 'active' }, app.lang), onPress: nav.pop }]} onBack={nav.pop} onHome={() => nav.openSection('dashboard')} />
      <PartnerBar />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }}>
        <Body muted>{t('edu_lead')}</Body>
        {attn.length ? (
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{t('edu_attn')}</Text>
            {attn.map((a) => <Row key={a.id} title={nm(a, lang)} trailing={<ContractChip state={a.state} days={a.days_left} />} onPress={() => nav.push({ name: 'teacher', id: a.id })} />)}
          </Card>
        ) : null}
        <PillRow items={tabs.map((k) => ({ k, label: t(`tb_${k}`) }))} value={tab} onChange={(k) => setTab(k as (typeof TABS)[number])} />
        {loading && !teachers.data ? <Loading /> : err && !teachers.data ? <Banner kind="bad" text={app.online ? err : t('edu_conn')} /> : null}

        {tab === 'teachers' && teachers.data ? (() => {
          const needle = q.trim().toLowerCase();
          const found = teachers.data.filter((x) => !needle || [x.name_en, x.name_ar, x.ref].some((v) => String(v ?? '').toLowerCase().includes(needle)));
          const all = sortRows(found, sortK, (x) => ({ id: x.id, name_en: x.name_en, name_ar: x.name_ar, number: x.number ?? x.ref, status: x.status, sponsor: x.sponsor_name ?? x.sponsor }), ['active', 'inactive']);
          const pages = Math.max(1, Math.ceil(all.length / size));
          const cur = Math.min(page, pages - 1);
          const shown = all.slice(cur * size, cur * size + size);
          return (
            <View style={{ gap: space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text testID="teacherCount" style={{ fontSize: 22, fontWeight: '700', color: color.muted }}>{t('teachers_n', { n: teachers.data.length })}</Text>
                {app.can('education.view') || app.can('education.manage') ? <Pressable testID="eduGear" accessibilityRole="button" accessibilityLabel={t('es_title')} onPress={() => setEdSet(true)} hitSlop={8} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}><Icon name="gear" size={20} /></Pressable> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: color.line, borderRadius: 16, paddingHorizontal: 14, minHeight: 48 }}>
                <Icon name="search" size={18} tint={color.muted} />
                <TextInput testID="teacherSearch" value={q} onChangeText={(v) => { setQ(v); setPage(0); }} placeholder={t('edu_search')} placeholderTextColor={color.muted} accessibilityLabel={t('edu_search')} autoCorrect={false} autoCapitalize="none"
                  style={{ flex: 1, minHeight: 46, fontSize: 17, color: color.ink }} />
              </View>
              <SortButton choices={SORTS.teachers} value={sortK} onChange={(k) => { setSortK(k); setPage(0); }} />
              {all.length === 0 ? <Empty text={teachers.data.length === 0 ? t('edu_none_t') : t('edu_no_match')} /> : (
                <View style={{ borderWidth: 1, borderColor: color.line, borderRadius: 22, overflow: 'hidden', backgroundColor: color.white }}>
                  {shown.map((x, i) => (
                    <Pressable key={x.id} testID={`teacher-${x.id}`} accessibilityRole="button" onPress={() => nav.push({ name: 'teacher', id: x.id })}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, backgroundColor: pressed ? color.fill : color.white })}>
                      <Avatar name={nm(x, lang)} size={48} neutral />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: '700', color: color.ink }}>{nm(x, lang)}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 14, color: color.muted }}>{x.ref}{x.institution ? ` · ${x.institution}` : ''}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                          {x.type === 'sponsored' ? <Pill text={t('tg_sponsored')} dot /> : null}
                          <Pill text={t(x.status === 'active' ? 's_active' : 's_inactive')} dot={x.status === 'active'} />
                          {x.contract_state && x.contract_state !== 'none' ? <ContractChip state={x.contract_state} days={x.days_left} /> : null}
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
              <Pager page={cur} pages={pages} size={size} total={all.length} onPage={setPage} onSize={(n) => { setSize(n); setPage(0); }} />
            </View>
          );
        })() : null}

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
      </AppScroll>
      <Sheet visible={edSet} title={t('es_title')} onClose={() => setEdSet(false)}>
        <Body muted>{t('es_sub')}</Body>
        {app.can('education.view') || app.can('education.manage') ? (
          <IGroup>
            {app.can('education.view') ? <IRow testID="es-reports" label={t('rs_btn')} icon="file" chevron onPress={() => { setEdSet(false); nav.push({ name: 'eduReports' }); }} /> : null}
            {app.can('education.manage') ? <IRow testID="es-import" label={t('ti_btn')} icon="download" chevron onPress={() => { setEdSet(false); setTool('import'); }} /> : null}
            {app.can('education.manage') ? <IRow testID="es-accounts" label={t('tb_btn')} icon="users" chevron onPress={() => { setEdSet(false); setTool('accounts'); }} /> : null}
            {app.can('education.manage') && blankN > 0 ? <IRow testID="es-numbers" label={t('tn_btn', { n: blankN })} icon="file" chevron onPress={() => { setEdSet(false); setNumbers(true); }} /> : null}
          </IGroup>
        ) : <Body muted style={{ fontSize: 13, marginTop: space.md }}>{t('es_none')}</Body>}
      </Sheet>
      {tool === 'import' ? <ImportSheet onClose={() => setTool('')} onDone={teachers.reload} /> : null}
      {tool === 'accounts' ? <TeacherAccountsSheet onClose={() => setTool('')} onDone={teachers.reload} /> : null}
      {numbers ? <NumbersSheet kind="teachers" onClose={() => setNumbers(false)} onSaved={teachers.reload} /> : null}
      {app.can('education.manage') && tab !== 'salaries' ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: 24, alignItems: 'center' }}>
          <Button testID="eduAdd" title={`+ ${t(tab === 'teachers' ? 'edu_add_t' : tab === 'institutions' ? 'edu_add_i' : 'edu_add_c')}`} onPress={() => nav.push({ name: 'eduNew', kind: tab === 'teachers' ? 'teacher' : tab === 'institutions' ? 'institution' : 'curriculum' })} />
        </View>
      ) : null}
    </View>
  );
}
