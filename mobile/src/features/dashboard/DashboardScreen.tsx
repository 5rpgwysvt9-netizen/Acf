import React, { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { ChartCard, type ChartSet } from '../../ui/ChartCard';
import { useResource } from '../../data/useResource';
import { dateOnly, getLang, money, personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Body, Card, H1, Row } from '../../ui/kit';
import { Loading, StaleNote } from '../../ui/extra';
import { Hero, Mini, MiniGrid } from '../../ui/Bento';
import { LineCard, StatRow } from '../../ui/LineCard';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

interface Dash {
  kind: 'office' | 'family' | string;
  children?: {
    total: number; bank_accounts: number; bank_verified: number;
    by_age: Record<string, number>; by_city: Record<string, number>; by_status: Record<string, number>;
    latest: { id: number; ref: string | null; name_en: string; name_ar?: string | null; city?: string; status: string }[];
    needs_attention: { child_id: number; ref: string | null; name_en: string; reason: string }[];
  };
  applications?: { new: number };
  payments?: { month: string; paid_count: number; pending_count: number; paid_total: number; due_total: number };
  projects?: { active: number; total: number };
  family?: { children: number };
  photo_updates?: { due: number; pending: number };
  attendance?: { clocked_in: number; total: number; week: { date: string; present: number; late: number }[] };
  work?: { active_now?: number; staff?: number; active_today: number; top?: { name: string; seconds: number; actions: number }[] };
  security?: { active_users: number; by_role: Record<string, number> };
  education?: { teachers: number; madrasa: number; markaz: number; contracts: { active: number; ending_soon: number; expired: number; none: number } };
}

/** Home. Office roles see cards and charts for what their permissions allow (orphans, applications, payments, projects); family accounts see their own card. */
export function DashboardScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Dash>('dashboard');
  const setup = useResource<{ done: number; total: number; required_left: number; steps: unknown[] }>('setup');
  const [hour] = useState(() => new Date().getHours());   // the greeting follows the time of day
  const d = r.data;
  const hidden = app.user?.preferences?.show_amounts === false;
  // the attendance line is kept fresh: every minute, when the app returns to the front, and when it is online again
  const reloadRef = useRef(r.reload);
  useEffect(() => { reloadRef.current = r.reload; });
  useEffect(() => {
    if (!app.online) return;
    const go = () => reloadRef.current();
    go();   // online again
    const id = setInterval(() => { if (AppState.currentState === 'active') go(); }, 60000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') go(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [app.online]);

  if (!d) return <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, flexGrow: 1, justifyContent: 'center' }}>{r.loading ? <Loading /> : <StatusScreen text={r.error} onRetry={r.reload} />}</AppScroll>;

  const c = d.children;
  const first = String(app.user?.name ?? '').split(' ')[0];
  const pres = app.user?.role === 'president_admin';

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
      <View>
        <H1>{t(hour < 12 ? 'gm' : hour < 18 ? 'ga' : 'ge')}{first ? `${getLang() === 'ar' ? '، ' : ', '}${first}` : ''}</H1>
        <Body muted>{t('hello_sub')}</Body>
        <StaleNote stale={r.stale} />
      </View>

      {setup.data?.steps?.length ? (setup.data.done < setup.data.total ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('setup_title')}</Text>
          <Body muted>{t('setup_prog', { n: setup.data.done, m: setup.data.total })}</Body>
          <Row testID="setupCard" icon="check" title={t('setup_go')} onPress={() => nav.push({ name: 'setup' })} />
        </Card>
      ) : null) : null}

      {d.kind === 'family' ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('fam_title')}</Text>
          <Body muted>{String(d.family?.children ?? 0)}</Body>
          <Row icon="users" title={t('n_family')} onPress={() => nav.openSection('family')} />
        </Card>
      ) : null}

      {!pres && c ? (
        <Hero testID="heroOrphans" title={t('h_orphans')} sub={t('h_orphans_sub')} big={String(c.total)}
          pill={app.can('children.create') ? { label: t('h_add_orphan'), onPress: () => nav.push({ name: 'orphanForm' }), testID: 'heroAdd' } : undefined}
          tiles={[{ icon: 'users', label: t('t_orphans'), onPress: () => nav.openSection('departments') }]
            .concat(d.applications ? [{ icon: 'file', label: t('t_apps'), onPress: () => nav.openSection('applications') }] : [])
            .concat([{ icon: 'search', label: t('t_search'), onPress: () => nav.openSection('departments') }])} />
      ) : null}
      {!pres ? (
        <MiniGrid>
          {c ? <Mini icon="check" label={t('s_active')} value={String(c.by_status?.active ?? 0)} sub={t('of_n', { n: c.total })} onPress={() => nav.openSection('departments')} /> : null}
          {c ? <Mini icon="clock" label={t('s_pending')} value={String(c.by_status?.pending ?? 0)} sub={t('of_n', { n: c.total })} onPress={() => nav.openSection('departments')} /> : null}
          {c ? <Mini icon="shield" label={t('s_verified')} value={String(c.bank_verified)} unit={`/${c.bank_accounts}`} sub={c.bank_accounts ? `${Math.round((c.bank_verified / c.bank_accounts) * 100)}%` : '-'} tone="up" onPress={() => nav.openSection('departments')} /> : null}
          {d.applications ? <Mini icon="file" label={t('s_newapps')} value={String(d.applications.new)} sub={d.applications.new ? t('need_review') : t('all_clear')} tone={d.applications.new ? 'down' : 'up'} onPress={() => nav.openSection('applications')} /> : null}
          {d.payments ? <Mini icon="wallet" label={t('n_pay')} value={money(d.payments.paid_total, hidden)} sub={t('fo_finance', { p: d.payments.paid_count, d: d.payments.pending_count })} onPress={() => nav.openSection('payments')} /> : null}
          {d.projects ? <Mini icon="folder" label={t('n_proj')} value={String(d.projects.active)} unit={`/${d.projects.total}`} sub={t('s_active')} onPress={() => nav.openSection('projects')} /> : null}
        </MiniGrid>
      ) : null}

      {pres && d.attendance ? (
        <LineCard title={t('ch_att_title')} sub={t('bn_hero_sub')} openLabel={t('d_open_att')} onOpen={() => nav.openSection('attendance')}
          big={String(d.attendance.clocked_in)} unit={`/ ${d.attendance.week.length}`} pill={t('bn_clocked')}
          empty={t('bn_empty_week')}
          details={d.attendance.week.map((w) => `${dateOnly(w.date)} · ${t('d_att_present')} ${w.present} · ${t('d_att_late')} ${w.late}`)}
          points={d.attendance.week.map((w) => [new Date(+w.date.slice(0, 4), +w.date.slice(5, 7) - 1, +w.date.slice(8, 10), 12).toLocaleDateString(getLang() === 'ar' ? 'ar' : 'en-GB', { weekday: 'short' }), w.present] as [string, number])} />
      ) : null}

      {d.photo_updates && app.can('updates.review') ? (
        <StatRow testID="cardPhotoUpdates" icon="camera" label={t('pu_card')} value={String(d.photo_updates.pending)} sub={t('pu_card_sub', { d: d.photo_updates.due, p: d.photo_updates.pending })} onPress={() => nav.openSection('photoupdates')} />
      ) : null}

      {d.kind !== 'family' ? <HomeCharts d={d} pres={pres} /> : null}

      {pres ? (
        <View style={{ gap: space.md }}>
          {d.work ? <StatRow testID="rowStaff" icon="pulse" label={t('bn_staff_now')} value={String(d.work.active_now ?? 0)} sub={d.work.staff ? t('of_n', { n: d.work.staff }) : undefined} onPress={() => nav.openSection('work')} /> : null}
          {c ? <StatRow testID="rowOrph" icon="users" label={t('bn_orph')} value={String(c.total)} onPress={() => nav.push({ name: 'people' })} /> : null}
          {d.education ? <StatRow testID="rowTeach" icon="book" label={t('bn_teach')} value={String(d.education.teachers)} onPress={() => nav.push({ name: 'education' })} /> : null}
          {d.projects ? <StatRow testID="rowProj" icon="folder" label={t('n_proj')} value={String(d.projects.total)} sub={t('bn_inprog', { n: d.projects.active })} onPress={() => nav.openSection('projects')} /> : null}
        </View>
      ) : null}

      {!pres && c ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('attn')}</Text>
          {c.needs_attention.length === 0 ? <Body muted>{t('attn_none')}</Body> : c.needs_attention.map((x) => (
            <Row key={x.child_id} title={personName(x as any)} subtitle={t('dash_unverified')} onPress={() => nav.push({ name: 'person', id: x.child_id })} />
          ))}
        </Card>
      ) : null}

      {!pres && c ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('q_latest_orphans')}</Text>
          {c.latest.map((x) => <Row key={x.id} title={personName(x)} subtitle={[x.ref, x.city].filter(Boolean).join(' · ')} onPress={() => nav.push({ name: 'person', id: x.id })} />)}
        </Card>
      ) : null}
    </AppScroll>
  );
}

/** The chart cards of the home page, as on the website, for whatever the person's role may see: attendance, the staff's work, orphans, teachers, payments, projects (and accounts by role for the Security Admin). "All records" opens the full page. */
function HomeCharts({ d, pres }: { d: Dash; pres: boolean }) {
  const nav = useNav();
  const day = (iso: string) => { const p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12).toLocaleDateString(getLang() === 'ar' ? 'ar' : 'en-GB', { weekday: 'short' }); };
  const first = (n: string) => String(n).split(' ')[0];
  const cards: React.ReactNode[] = [];
  if (d.attendance && !pres) {
    const a = d.attendance;
    cards.push(<ChartCard key="att" title={t('ch_att_title')} total={a.clocked_in} onAll={() => nav.openSection('attendance')} sets={[
      { label: t('d_att_present'), bars: a.week.map((w) => [day(w.date), w.present] as [string, number]) },
      { label: t('d_att_late'), bars: a.week.map((w) => [day(w.date), w.late] as [string, number]) },
    ]} />);
  }
  if (d.work) {
    const w = d.work; const top = w.top ?? [];
    cards.push(<ChartCard key="work" title={t('ch_work_title')} total={w.active_today} onAll={() => nav.openSection('work')} empty={top.length ? undefined : t('d_wk_nodata')} sets={top.length ? [
      { label: t('ch_minutes'), bars: top.map((x) => [first(x.name), Math.round(x.seconds / 60)] as [string, number]) },
      { label: t('ch_actions'), bars: top.map((x) => [first(x.name), x.actions] as [string, number]) },
    ] : []} />);
  }
  if (d.children) {
    const c = d.children; const bs = c.by_status ?? {};
    const sets: ChartSet[] = [
      { label: t('c_age'), bars: Object.entries(c.by_age ?? {}) as [string, number][] },
      { label: t('c_city'), bars: Object.entries(c.by_city ?? {}).map(([k, v]) => [k.replace(/ City$/, ''), v] as [string, number]) },
      { label: t('c_status'), bars: [[t('st_active'), bs.active ?? 0], [t('st_pending'), bs.pending ?? 0], [t('st_ended'), bs.ended ?? 0]] as [string, number][] },
    ].filter((x) => x.bars.length);
    cards.push(<ChartCard key="kids" title={t('c_orphans')} total={c.total} onAll={() => nav.push({ name: 'people' })} sets={sets} />);
  }
  if (d.education) {
    const e = d.education; const ec = e.contracts ?? { active: 0, ending_soon: 0, expired: 0, none: 0 };
    cards.push(<ChartCard key="edu" title={t('ch_edu_title')} total={e.teachers} onAll={() => nav.push({ name: 'education' })} sets={[
      { label: t('ch_contracts'), bars: [[t('cs_active'), ec.active], [t('cs_ending_soon'), ec.ending_soon], [t('cs_expired'), ec.expired], [t('ch_none'), ec.none]] as [string, number][] },
      { label: t('ch_places'), bars: [[t('ch_madrasa'), e.madrasa], [t('ch_markaz'), e.markaz]] as [string, number][] },
    ]} />);
  }
  if (d.payments && !pres) {
    const p = d.payments;
    cards.push(<ChartCard key="pay" title={t('ch_pay_title')} total={(p.paid_count || 0) + (p.pending_count || 0)} onAll={() => nav.openSection('payments')} sets={[
      { label: t('ch_pay_count'), bars: [[t('ch_paid'), p.paid_count || 0], [t('ch_due'), p.pending_count || 0]] as [string, number][] },
      { label: t('ch_pay_amount'), bars: [[t('ch_paid'), Math.round(p.paid_total || 0)], [t('ch_due'), Math.round(p.due_total || 0)]] as [string, number][] },
    ]} />);
  }
  if (d.projects) {
    const j = d.projects;
    cards.push(<ChartCard key="proj" title={t('ch_projects')} total={j.total} onAll={() => nav.openSection('projects')} sets={[
      { label: t('ch_projects'), bars: [[t('ch_active'), j.active || 0], [t('ch_done'), Math.max(0, (j.total || 0) - (j.active || 0))]] as [string, number][] },
    ]} />);
  }
  if (d.security && !pres) {
    const sc = d.security; const br = sc.by_role ?? {};
    cards.push(<ChartCard key="acc" title={t('c_accounts')} total={sc.active_users} onAll={() => nav.openSection('users')} sets={[
      { label: t('c_role'), bars: ['president_admin', 'security_admin', 'admin_maintenance', 'staff', 'user', 'system_admin'].map((r) => [t(`r_${r}`), br[r] ?? 0] as [string, number]) },
    ]} />);
  }
  return <>{cards}</>;
}
