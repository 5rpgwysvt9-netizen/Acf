import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { ChartCard, type ChartSet } from '../../ui/ChartCard';
import { useResource } from '../../data/useResource';
import { getLang, money, personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Body, Card, H1, Row } from '../../ui/kit';
import { BarChart, Empty, Loading, Segmented, StaleNote, StatCard } from '../../ui/extra';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';

interface Dash {
  kind: 'office' | 'family' | string;
  children?: {
    total: number; bank_accounts: number; bank_verified: number;
    by_age: Record<string, number>; by_city: Record<string, number>; by_status: Record<string, number>;
    latest: { id: number; ref: string; name_en: string; name_ar?: string | null; city?: string; status: string }[];
    needs_attention: { child_id: number; ref: string; name_en: string; reason: string }[];
  };
  applications?: { new: number };
  payments?: { month: string; paid_count: number; pending_count: number; paid_total: number; due_total: number };
  projects?: { active: number; total: number };
  family?: { children: number };
  attendance?: { clocked_in: number; total: number; week: { date: string; present: number; late: number }[] };
  work?: { active_today: number; top?: { name: string; seconds: number; actions: number }[] };
  education?: { teachers: number; madrasa: number; markaz: number; contracts: { active: number; ending_soon: number; expired: number; none: number } };
}

/** Home. Office roles see cards and charts for what their permissions allow (orphans, applications, payments, projects); family accounts see their own card. */
export function DashboardScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Dash>('dashboard');
  const [chart, setChart] = useState(0);
  const setup = useResource<{ done: number; total: number; required_left: number; steps: unknown[] }>('setup');
  const [hour] = useState(() => new Date().getHours());   // the greeting follows the time of day
  const d = r.data;
  const hidden = app.user?.preferences?.show_amounts === false;

  if (!d) return <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg }}><H1>{t('n_home')}</H1>{r.loading ? <Loading /> : <Empty text={r.error ?? t('none')} />}</ScrollView>;

  const c = d.children;
  const first = String(app.user?.name ?? '').split(' ')[0];
  const pres = app.user?.role === 'president_admin';
  const sets: { label: string; bars: [string, number][] }[] = c ? [
    { label: t('c_age'), bars: Object.entries(c.by_age) as [string, number][] },
    { label: t('c_city'), bars: Object.entries(c.by_city).map(([k, v]) => [k.replace(/ City$/, ''), v] as [string, number]) },
    { label: t('c_status'), bars: Object.entries(c.by_status).map(([k, v]) => [t(k), v] as [string, number]) },
  ].filter((x) => x.bars.length) : [];
  const cur = sets[Math.min(chart, Math.max(sets.length - 1, 0))];

  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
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

      {pres ? <PresidentCharts d={d} /> : null}

      {!pres ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {c ? <StatCard value={String(c.total)} label={t('dk_total')} onPress={() => nav.openSection('departments')} /> : null}
        {d.applications ? <StatCard value={String(d.applications.new)} label={t('s_newapps')} tone={d.applications.new ? 'warn' : undefined} onPress={() => nav.openSection('applications')} /> : null}
        {d.payments ? <StatCard value={money(d.payments.paid_total, hidden)} label={t('fo_finance', { p: d.payments.paid_count, d: d.payments.pending_count })} onPress={() => nav.openSection('payments')} /> : null}
        {d.projects ? <StatCard value={`${d.projects.active}/${d.projects.total}`} label={t('n_proj')} onPress={() => nav.openSection('projects')} /> : null}
      </View> : null}

      {!pres && c && cur ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink, marginBottom: space.sm }}>{t('c_orphans')}</Text>
          {sets.length > 1 ? <Segmented options={sets.map((x) => x.label)} value={Math.min(chart, sets.length - 1)} onChange={setChart} /> : null}
          <BarChart bars={cur.bars} />
        </Card>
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
    </ScrollView>
  );
}

/** The President's home, as on the website: one chart card each for attendance, the staff's work, the orphans, teachers, payments and projects. "All records" opens the full page. */
function PresidentCharts({ d }: { d: Dash }) {
  const nav = useNav();
  const day = (iso: string) => { const p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12).toLocaleDateString(getLang() === 'ar' ? 'ar' : 'en-GB', { weekday: 'short' }); };
  const first = (n: string) => String(n).split(' ')[0];
  const cards: React.ReactNode[] = [];
  if (d.attendance) {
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
  if (d.payments) {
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
  return <>{cards}</>;
}
