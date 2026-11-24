import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { money, personName, t } from '../../i18n';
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
}

/** Home. Office roles see cards and charts for what their permissions allow (orphans, applications, payments, projects); family accounts see their own card. */
export function DashboardScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Dash>('dashboard');
  const [chart, setChart] = useState(0);
  const setup = useResource<{ done: number; total: number; required_left: number; steps: unknown[] }>('setup');
  const d = r.data;
  const hidden = app.user?.preferences?.show_amounts === false;

  if (!d) return <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg }}><H1>{t('n_home')}</H1>{r.loading ? <Loading /> : <Empty text={r.error ?? t('none')} />}</ScrollView>;

  const c = d.children;
  const sets: { label: string; bars: [string, number][] }[] = c ? [
    { label: t('c_age'), bars: Object.entries(c.by_age) as [string, number][] },
    { label: t('c_city'), bars: Object.entries(c.by_city).map(([k, v]) => [k.replace(/ City$/, ''), v] as [string, number]) },
    { label: t('c_status'), bars: Object.entries(c.by_status).map(([k, v]) => [t(k), v] as [string, number]) },
  ].filter((x) => x.bars.length) : [];
  const cur = sets[Math.min(chart, Math.max(sets.length - 1, 0))];

  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
      <View>
        <H1>{t('h_welcome')}, {app.user?.name}</H1>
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

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {c ? <StatCard value={String(c.total)} label={t('dk_total')} onPress={() => nav.openSection('departments')} /> : null}
        {d.applications ? <StatCard value={String(d.applications.new)} label={t('s_newapps')} tone={d.applications.new ? 'warn' : undefined} onPress={() => nav.openSection('applications')} /> : null}
        {d.payments ? <StatCard value={money(d.payments.paid_total, hidden)} label={t('fo_finance', { p: d.payments.paid_count, d: d.payments.pending_count })} onPress={() => nav.openSection('payments')} /> : null}
        {d.projects ? <StatCard value={`${d.projects.active}/${d.projects.total}`} label={t('n_proj')} onPress={() => nav.openSection('projects')} /> : null}
      </View>

      {c && cur ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink, marginBottom: space.sm }}>{t('c_orphans')}</Text>
          {sets.length > 1 ? <Segmented options={sets.map((x) => x.label)} value={Math.min(chart, sets.length - 1)} onChange={setChart} /> : null}
          <BarChart bars={cur.bars} />
        </Card>
      ) : null}

      {c ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('attn')}</Text>
          {c.needs_attention.length === 0 ? <Body muted>{t('attn_none')}</Body> : c.needs_attention.map((x) => (
            <Row key={x.child_id} title={personName(x as any)} subtitle={t('dash_unverified')} onPress={() => nav.push({ name: 'person', id: x.child_id })} />
          ))}
        </Card>
      ) : null}

      {c ? (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('q_latest_orphans')}</Text>
          {c.latest.map((x) => <Row key={x.id} title={personName(x)} subtitle={[x.ref, x.city].filter(Boolean).join(' · ')} onPress={() => nav.push({ name: 'person', id: x.id })} />)}
        </Card>
      ) : null}
    </ScrollView>
  );
}
