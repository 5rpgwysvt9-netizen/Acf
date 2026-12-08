import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, locale, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Empty, Loading, Segmented , SearchBar } from '../../ui/extra';
import { Banner, Body, Chip, H1, Row } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { normalize } from '../orphans/form';
import { SORTS, sortRows } from '../../ui/sorting';
import { SortButton, useSortChoice } from '../../ui/SortSheet';
import { AppScroll } from '../../ui/AppScroll';

export interface AppRow { id: number; reference: string; status: 'new' | 'approved' | 'rejected'; name_en?: string | null; name_ar?: string | null; submitted_at?: string; photos?: number; age?: number | null; birth_date?: string | null }
const TABS = ['new', 'approved', 'rejected'] as const;
export const appName = (a: { name_en?: string | null; name_ar?: string | null }) => (getLang() === 'ar' && a.name_ar ? a.name_ar : a.name_en || a.name_ar || '-');

/** Applications from the public form: a review queue. Needs a connection (not saved on the phone). */
export function ApplicationsScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<{ items: AppRow[]; counts: Record<string, number> }>('applications');
  const [tab, setTab] = useState(0);
  const [q, setQ] = useState('');
  const [sortK, setSortK] = useSortChoice('applications');
  const d = r.data;
  const cur = TABS[tab];
  const words = normalize(q).split(' ').filter(Boolean);
  const items = sortRows((d?.items.filter((a) => a.status === cur) ?? []).filter((a) => !words.length || words.every((w) => normalize(`${a.name_en ?? ''} ${a.name_ar ?? ''} ${a.reference}`).includes(w))), sortK,
    (a) => ({ id: a.id, name_en: a.name_en, name_ar: a.name_ar, age: a.age, birth: a.birth_date, status: a.status, updated: a.submitted_at }), ['new', 'approved', 'rejected']);
  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <View><H1>{t('ap_title')}</H1><Body muted>{t('ap_sub')}</Body></View>
      {!app.online && !d ? <Banner text={t('need_conn')} /> : null}
      {d ? <Segmented options={TABS.map((k) => `${t(`ap_${k}`)} (${d.counts?.[k] ?? 0})`)} value={tab} onChange={setTab} /> : null}
      {d ? <View style={{ gap: space.sm }}><SearchBar value={q} onChange={setQ} placeholder={t('search')} /><SortButton choices={SORTS.applications} value={sortK} onChange={setSortK} /></View> : null}
      {r.loading && !d ? <Loading /> : r.error && !d ? <StatusScreen text={r.error} onRetry={r.reload} /> : items.length === 0 ? <Empty text={t('ap_none')} /> : items.map((a) => (
        <Row key={a.id} title={appName(a)} subtitle={`${a.reference} · ${a.submitted_at ? new Date(a.submitted_at).toLocaleString(locale()) : ''}${a.photos ? ` · ${t('ap_photos', { n: a.photos })}` : ''}`}
          trailing={<Chip text={t(`ap_${a.status}`)} kind={a.status === 'new' ? 'bad' : a.status === 'approved' ? 'ok' : 'default'} />} onPress={() => nav.push({ name: 'application', id: a.id })} />
      ))}
      <Text style={{ color: color.muted, fontSize: 12 }}>{''}</Text>
    </AppScroll>
  );
}
