import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { getLang, t } from '../../i18n';
import { Loading, PillRow } from '../../ui/extra';
import { Banner, Body, H1 } from '../../ui/kit';
import { space } from '../../ui/theme';
import { PayrollTab } from './PayrollTab';
import { PeopleTab } from './PeopleTab';
import { RecordsTab } from './RecordsTab';
import { SetupTab } from './SetupTab';
import { TodayTab } from './TodayTab';
import { monthNow } from './time';
import { PullRefresh } from '../../ui/PullRefresh';
import { onRefresh } from '../../data/refresh';
import { AppScroll } from '../../ui/AppScroll';

type Tab = 'today' | 'records' | 'people' | 'payroll' | 'setup';
const TABS: Tab[] = ['today', 'records', 'people', 'payroll', 'setup'];

/** Attendance (HR). Everything here needs a connection: the date and time come from the server so they cannot be changed on the phone. */
export function AttendanceScreen() {
  const app = useApp();
  const lang = getLang();
  const allowed = (k: Tab) => (k === 'today' || k === 'records' ? app.can('attendance.clock') || app.can('attendance.manage') : k === 'payroll' ? app.can('attendance.salary') : app.can('attendance.manage'));
  const tabs = TABS.filter(allowed);
  const [tab, setTab] = useState<Tab>(tabs[0] ?? 'today');
  const [month, setMonth] = useState(monthNow());
  const [empId, setEmpId] = useState<number | null>(null);
  const [data, setData] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const manage = app.can('attendance.manage');

  const { engine } = app;
  const canClock = app.can('attendance.clock');
  useEffect(() => {
    let live = true;
    const get = (p: string) => engine.get<any>(p, { cache: false }).then((r) => r.data);
    (async () => {
      try {
        const out: any = {};
        if (tab === 'today') {
          if (canClock) { out.me = await get('attendance/me'); out.reqs = await get('attendance/requests?mine=1').catch(() => []); }
          if (manage) { out.board = await get('attendance/board'); out.emps = await get('attendance/employees'); out.open = await get('attendance/requests').catch(() => []); }
        } else if (tab === 'records') {
          if (manage) {
            out.emps = await get('attendance/employees');
            const active = out.emps.employees.filter((x: any) => x.status === 'active');
            const hit = active.find((x: any) => x.id === empId) ?? active[0];
            out.rec = hit ? await get(`attendance/records?employee_id=${hit.id}&month=${month}`) : null;
          } else out.rec = await get(`attendance/records?month=${month}`).catch((e) => { if (e?.status === 404) return null; throw e; });   // 404: this account is not linked to an employee yet
        } else if (tab === 'people') out.emps = await get('attendance/employees');
        else if (tab === 'payroll') out.pay = await get(`attendance/payroll?month=${month}`);
        else { out.emps = await get('attendance/employees'); out.leaves = await get(`attendance/leaves?month=${month}`); out.holidays = await get('attendance/holidays'); }
        if (live) { setData(out); setState('ok'); }
      } catch (e: any) { if (live) { setState('error'); setErr(e?.offline ? t('at_conn') : e?.message ?? ''); } }
    })();
    return () => { live = false; };
  }, [engine, canClock, manage, tab, month, empId, tick, app.online]);
  const reload = () => setTick((x) => x + 1);
  useEffect(() => onRefresh(() => setTick((x) => x + 1)), []);   // pull down to refresh

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
      <View><H1>{t('at_title')}</H1><Body muted>{t('at_lead')}</Body></View>
      <PillRow items={tabs.map((k) => ({ k, label: t(`tb_${k}`) }))} value={tab} onChange={(k) => { setData(null); setState('loading'); setTab(k as Tab); }} />
      {state === 'loading' && !data ? <Loading /> : state === 'error' && !data ? <Banner kind="bad" text={err} /> : data ? (
        <>
          {tab === 'today' ? <TodayTab data={data} reload={reload} lang={lang} /> : null}
          {tab === 'records' ? <RecordsTab data={data} month={month} setMonth={setMonth} setEmp={setEmpId} reload={reload} lang={lang} /> : null}
          {tab === 'people' ? <PeopleTab data={data} reload={reload} lang={lang} /> : null}
          {tab === 'payroll' ? <PayrollTab data={data} month={month} setMonth={setMonth} lang={lang} /> : null}
          {tab === 'setup' ? <SetupTab data={data} reload={reload} lang={lang} /> : null}
        </>
      ) : null}
      <Text style={{ height: 1 }}>{''}</Text>
    </AppScroll>
  );
}
