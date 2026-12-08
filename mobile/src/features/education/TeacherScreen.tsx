import React, { useState } from 'react';
import { NameRequestBox } from '../settings/AccountSheets';
import { useWindowDimensions, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { StatusScreen } from '../../ui/StatusScreen';
import { IField, IGroup, IRow } from '../settings/IosList';
import { MonthNav } from '../attendance/parts';
import { monthNow } from '../attendance/time';
import { getLang, t, dateOnly } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Crumbs, Loading, UnderTabs } from '../../ui/extra';
import { partnerName } from '../../data/partners';
import { Avatar, Banner, Body, Button, Card, Chip, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { SCHEMA } from './fields';
import { ContractChip, FieldRows, useDyn } from './kit';
import { PullRefresh } from '../../ui/PullRefresh';
import { DateField } from '../../ui/DateField';
import { AppScroll } from '../../ui/AppScroll';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = (d: string, _lang: string) => dateOnly(d);
const monthLabel = (m: string, lang: string) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { month: 'long', year: 'numeric' }); };

/** A teacher: details (tap to edit), where and what, contract (renew), salaries (mark paid) and curriculum progress (tick units). Needs a connection. */
export function TeacherScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const lang = getLang();
  const dyn = useDyn();
  const r = useResource<any>(`edu/teachers/${id}`);
  const [renew, setRenew] = useState(false);
  const [tab, setTab] = useState('profile');
  const wide = useWindowDimensions().width >= 520;   // like the website: Information and Where and what side by side
  const d = r.data;
  const can = app.can('education.manage');
  if (!d) return <View style={{ flex: 1 }}><BackBar title={t('tp_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={app.online ? r.error ?? '' : t('edu_conn')} />}</View>;
  const name = lang === 'ar' && d.name_ar ? d.name_ar : d.name_en;
  const hidden = app.user?.preferences?.show_amounts === false;
  const php = (n: number) => (hidden ? '••••' : `PHP ${Number(n || 0).toLocaleString('en-US')}`);
  const c = d.contract;
  const fail = (e: any) => toast(e?.offline ? t('edu_conn') : e?.message ?? '');
  const put = async (path: string, body: unknown) => { try { await app.engine.write('PUT', path, body, { online: true }); r.reload(); } catch (e) { fail(e); } };

  // A sponsored teacher (as the website shows it): the type, the sponsoring partner, the name in its parts, the number and the reference come first, then only the details that are filled in.
  const PARTS = ['first_name_ar', 'middle_name_ar', 'last_name_ar', 'first_name_en', 'middle_name_en', 'last_name_en'] as const;
  const PART_KEY: Record<string, string> = { first_name_ar: 'f_fn_ar', middle_name_ar: 'f_mn_ar', last_name_ar: 'f_ln_ar', first_name_en: 'f_fn_en', middle_name_en: 'f_mn_en', last_name_en: 'f_ln_en' };
  const spons = d.type === 'sponsored';
  const hasParts = PARTS.some((k) => d[k]);
  const sponsor = app.partners.find((p) => (p as { id?: number }).id === d.sponsor_partner_id);
  const before: { label: string; value: string }[] = [];
  if (d.type) before.push({ label: t('f_type'), value: t(`tt_${d.type}`) });
  if (spons) before.push({ label: t('f_sponsor'), value: sponsor ? partnerName(sponsor, app.lang) : (d.sponsor_partner_name || '-') });
  if (spons || hasParts) for (const k of PARTS) before.push({ label: t(PART_KEY[k]), value: d[k] || '-' });
  if (d.number !== undefined) before.push({ label: t('f_number'), value: d.number || '-' });
  if (d.type && d.ref) before.push({ label: t('f_ref'), value: d.ref });
  const hide = (k: string) => (spons || hasParts) && (k === 'name_en' || k === 'name_ar') || (spons && !['status', 'notes'].includes(k) && !d[k]);
  return (
    <View style={{ flex: 1 }}>
      <Crumbs here={d.ref} trail={[{ label: partnerName(app.partners.find((p) => p.code === app.partner) ?? { code: app.partner, name_en: app.partner, status: 'active' }, app.lang), onPress: () => { nav.pop(); nav.pop(); } }, { label: t('edu_title'), onPress: nav.pop }]} onBack={nav.pop} onHome={() => nav.openSection('dashboard')} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, borderWidth: 1, borderColor: color.line, borderRadius: 28, padding: 18, backgroundColor: color.white }}>
          <Avatar name={name} size={72} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.4, color: color.ink }}>{name}</Text>
            {d.name_ar && lang !== 'ar' ? <Text style={{ fontSize: 18, color: color.muted, writingDirection: 'rtl', textAlign: 'left' }}>{d.name_ar}</Text> : null}
            <Text style={{ fontSize: 15, color: color.muted }}>{d.ref}</Text>
            {d.contract_state && d.contract_state !== 'none' ? <View style={{ flexDirection: 'row', marginTop: 6 }}><ContractChip state={d.contract_state} days={d.days_left} /></View> : null}
          </View>
        </View>

        <NameRequestBox query={`teacher_id=${id}`} onDone={r.reload} />

        <UnderTabs value={tab} onChange={setTab} items={[{ k: 'profile', label: t('tp_tab_profile'), icon: 'users' }, { k: 'contract', label: t('tp_tab_contract'), icon: 'wallet' }, { k: 'progress', label: t('tp_tab_progress'), icon: 'book' }].concat(d.type === 'sponsored' ? [{ k: 'report', label: t('tr_tab'), icon: 'file' }] : [])} />

        {tab === 'profile' ? (
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.lg, alignItems: 'flex-start' }}>
            <View style={{ flex: wide ? 1.15 : undefined, width: wide ? undefined : '100%' }}><FieldRows title={t('tp_info')} fields={SCHEMA.teacher} data={d} path={`edu/teachers/${id}`} canEdit={can} dyn={dyn} onSaved={r.reload} before={before} hide={hide} /></View>
            <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}><FieldRows title={t('tp_assign')} fields={SCHEMA.assign} data={d} path={`edu/teachers/${id}`} canEdit={can} dyn={dyn} onSaved={r.reload} /></View>
          </View>
        ) : null}

        {tab === 'contract' ? (<>
        <Card>
          <Text style={H}>{t('tp_contract')}</Text>
          {c ? (
            <>
              <Row title={t('tp_state')} trailing={<ContractChip state={d.contract_state} days={d.days_left} />} subtitle={d.contract_state === 'active' ? t('tp_left', { n: c.days_left }) : undefined} />
              <Row title={t('tp_start')} subtitle={day(c.start_date, lang)} />
              <Row title={t('tp_end')} subtitle={day(c.end_date, lang)} />
              {d.can_salary ? <Row title={t('tp_salary')} subtitle={php(c.monthly_salary)} /> : null}
            </>
          ) : null}
          {can ? <Button testID="renew" kind="ghost" title={t(c ? 'tp_renew' : 'tp_new')} onPress={() => setRenew(true)} /> : null}
          {d.contracts.length > 1 ? (
            <>
              <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.md }}>{t('tp_hist')}</Text>
              {d.contracts.slice(1).map((x: any) => <Row key={x.id ?? x.start_date} title={`${day(x.start_date, lang)} → ${day(x.end_date, lang)}`} subtitle={d.can_salary ? php(x.monthly_salary) : undefined} />)}
            </>
          ) : null}
        </Card>

        {d.can_salary ? (
          <Card>
            <Text style={H}>{t('tp_sal')}</Text>
            {(d.salaries ?? []).length === 0 ? <Body muted>{t('tp_sal_none')}</Body> : d.salaries.map((s: any) => {
              const paid = s.status === 'paid';
              return <Row key={s.month} title={monthLabel(s.month, lang)} subtitle={`${php(s.amount)} · ${t(s.method === 'bank' ? 'tp_bank' : 'tp_cash')}`}
                trailing={<Button kind={paid ? 'ghost' : 'main'} title={t(paid ? 'tp_undo' : 'tp_mark')} onPress={() => void put(`edu/teachers/${id}/salaries/${s.month}`, { status: paid ? 'pending' : 'paid' })} />} />;
            })}
            {can && c ? <Button kind="ghost" title={t('tp_add_month')} onPress={() => void put(`edu/teachers/${id}/salaries/${today().slice(0, 7)}`, { status: 'pending' })} /> : null}
          </Card>
        ) : null}

        </>) : null}

        {tab === 'report' && d.type === 'sponsored' ? <ReportTab id={id} php={php} /> : null}

        {tab === 'progress' ? (
        <Card>
          <Text style={H}>{t('tp_prog')}</Text>
          {!d.curriculum ? <Body muted>{t('tp_none')}</Body> : (
            <>
              <Body muted>{t('tp_prog_of', { d: d.curriculum.units.filter((u: any) => u.done).length, n: d.curriculum.units.length })}</Body>
              {d.curriculum.units.map((u: any) => (
                <Row key={u.id} title={lang === 'ar' && u.title_ar ? u.title_ar : u.title_en} trailing={<Chip text={u.done ? '✓' : '·'} kind={u.done ? 'ok' : 'default'} />}
                  onPress={can ? () => void put(`edu/teachers/${id}/progress/${u.id}`, { done: !u.done }) : undefined} />
              ))}
            </>
          )}
        </Card>
        ) : null}
      </AppScroll>
      {renew ? <RenewSheet id={id} current={c} canSalary={!!d.can_salary} onClose={() => setRenew(false)} onSaved={() => { setRenew(false); toast(t('tp_contract_saved')); r.reload(); }} /> : null}
    </View>
  );
}
/** The monthly report of a sponsored teacher for the sponsoring partner (read only; one month at a time). Needs a connection. */
function ReportTab({ id, php }: { id: number; php: (n: number) => string }) {
  const lang = getLang();
  const nav = useNav();
  const [month, setMonth] = useState(monthNow());
  const r = useResource<any>(`edu/teachers/${id}/report?month=${month}`, { cache: false });
  const d = r.data;
  const pick = (x: any, k: string) => (lang === 'ar' && x?.[`${k}_ar`] ? x[`${k}_ar`] : x?.[`${k}_en`]);
  return (
    <View style={{ gap: space.md }}>
      <Text accessibilityRole="header" style={H}>{t('pf_title')}</Text>
      <IGroup><IRow testID="pfOpen" label={t('pf_open')} icon="edit" value={t('pf_sub')} chevron onPress={() => nav.push({ name: 'perfReport', id, month })} /></IGroup>
      <Text accessibilityRole="header" style={H}>{t('tr_title')}</Text>
      <MonthNav month={month} onChange={(m) => { if (m <= monthNow()) setMonth(m); }} lang={lang} />
      {!d ? (r.loading ? <Body muted>{t('tr_loading')}</Body> : <StatusScreen text={r.error} onRetry={r.reload} />) : (
        <>
          <IGroup>
            <IField label={t('tr_teacher')} value={`${pick(d.teacher, 'name') ?? ''} ${d.teacher?.ref ?? ''}`.trim()} />
            <IField label={t('tr_sponsor')} value={d.sponsor ? pick(d.sponsor, 'name') : '-'} />
            <IField label={t('tr_salary')} value={d.salary ? `${t(d.salary.status === 'paid' ? 'tp_paid' : 'tp_pending')}${d.salary.amount !== undefined ? ` · ${php(d.salary.amount)}` : ''}` : t('tr_no_salary')} />
            {d.curriculum ? <IField label={t('tr_curr')} value={pick(d.curriculum, 'title') ?? '-'} /> : null}
            <IField label={t('tr_units')} value={String((d.units ?? []).length)} />
            <IField label={t('tr_contract')} value={d.contract ? `${day(d.contract.start_date, lang)} – ${day(d.contract.end_date, lang)}` : t('cs_none')} />
          </IGroup>
          {(d.units ?? []).length === 0 ? <Body muted>{t('tr_no_units')}</Body> : (
            <IGroup>{d.units.map((u: any, i: number) => <IField key={i} label={day(u.done_on, lang)} value={pick(u, 'title') ?? '-'} />)}</IGroup>
          )}
          {d.generated_on ? <Body muted style={{ fontSize: 14 }}>{t('tr_prepared', { d: day(d.generated_on, lang) })}</Body> : null}
        </>
      )}
    </View>
  );
}

const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };

function RenewSheet({ id, current, canSalary, onClose, onSaved }: { id: number; current: any; canSalary: boolean; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [start, setStart] = useState(current && current.end_date >= today() ? '' : today());
  const [months, setMonths] = useState('6');
  const [salary, setSalary] = useState(current ? String(current.monthly_salary) : '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setMsg(''); setBusy(true);
    const body: Record<string, unknown> = {};
    if (start) body.start_date = start;
    if (parseInt(months, 10)) body.months = parseInt(months, 10);
    if (canSalary && salary !== '') body.monthly_salary = Number(salary);
    try { await app.engine.write('POST', `edu/teachers/${id}/contracts`, body, { online: true }); onSaved(); }
    catch (e: any) { setBusy(false); setMsg(e?.offline ? t('edu_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t(current ? 'tp_renew' : 'tp_new')} onClose={onClose}>
      <Body muted>{t('tp_renew_note')}</Body>
      <DateField label={t('f_start')} value={start} onChange={setStart} required />
      <Field label={t('f_months')} value={months} onChangeText={(v) => setMonths(v.replace(/\D/g, ''))} keyboardType="number-pad" />
      {canSalary ? <Field label={t('f_salary')} value={salary} onChangeText={(v) => setSalary(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" /> : null}
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('tp_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="createContract" title={t('tp_create')} onPress={go} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
