import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { dateOnly, getLang, t } from '../../i18n';
import { Loading, PillRow } from '../../ui/extra';
import { Banner, Body, Button, Card, H1, Sheet } from '../../ui/kit';
import { Timeline, TimelineItem } from '../../ui/Timeline';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { Figures, MonthNav } from '../attendance/parts';
import { dayLabel, monthNow, t12 } from '../attendance/time';
import { ago, areasText, dur } from './format';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { AppScroll } from '../../ui/AppScroll';

interface Staff { id: number; name: string; avatar?: string | null; department?: string | null; last_seen_at: string | null; status: string; active_seconds: number; actions: number; areas: Record<string, number>; linked: boolean; clocked_in_now: boolean; clock_in: string | null; idle_while_clocked_in: boolean }
interface Summary { totals: { active_now: number; active_today: number; idle_clocked_in: number; actions: number }; staff: Staff[]; samples?: boolean }

/** How staff use the app: counts and times only. Needs a connection (not saved on the phone). */
export function WorkScreen() {
  const app = useApp();
  const lang = getLang();
  const [range, setRange] = useState('today');
  const [month, setMonth] = useState(monthNow());
  const [open, setOpen] = useState<Staff | null>(null);
  const r = useResource<Summary>(`work/summary?range=${range}&month=${month}`, { cache: false });
  // refresh every minute while the screen is open (the PWA does the same)
  const { reload } = r;
  useEffect(() => { const id = setInterval(() => { if (!open) reload(); }, 60000); return () => clearInterval(id); }, [open, reload]);
  const D = r.data;

  function samples(load: boolean) {
    const run = async () => {
      try { await app.engine.write(load ? 'POST' : 'DELETE', 'work/samples', {}, { online: true }); toast(t(load ? 'wk_loaded' : 'wk_removed')); r.reload(); }
      catch (e: any) { toast(e?.offline ? t('wk_conn') : e?.message ?? ''); }
    };
    if (load) void run(); else Alert.alert(t('wk_sure'), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('wk_remove'), style: 'destructive', onPress: () => void run() }]);
  }

  const staff = D ? D.staff.slice().sort((a, b) => b.active_seconds - a.active_seconds || b.actions - a.actions) : [];
  const none = D ? D.staff.every((u) => !u.last_seen_at) : false;
  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <View><H1>{t('wk_title')}</H1><Body muted>{t('wk_lead')}</Body></View>
      <PillRow items={['today', 'week', 'month'].map((k) => ({ k, label: t(`wk_${k}`) }))} value={range} onChange={setRange} />
      {range === 'month' ? <MonthNav month={month} onChange={setMonth} lang={lang} /> : null}
      {!D ? (r.loading ? <Loading /> : <StatusScreen text={r.error ?? t('wk_conn')} onRetry={r.reload} />) : (
        <>
          <Figures items={[[t('wk_active_now'), D.totals.active_now], [t('wk_active_today'), D.totals.active_today], [t('wk_idle'), D.totals.idle_clocked_in], [t('wk_actions'), D.totals.actions]]} />
          {D.staff.length === 0 ? <Body muted>{t('wk_none_staff')}</Body> : staff.map((u) => {
            const att = !u.linked ? t('wk_no_link') : u.clock_in ? t('wk_clock_in', { x: t12(u.clock_in, lang) }) : t('wk_not_clocked');
            return (
              <Card key={u.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <View accessibilityLabel={t(`wk_s_${u.status}`)}>
                    <PersonAvatar id={u.id} v={u.avatar} name={u.name} size={44} />
                    <View style={{ position: 'absolute', end: -1, bottom: -1, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: color.card, backgroundColor: u.status === 'active' ? color.lime : u.status === 'recent' ? color.lime2 : color.muted }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: color.ink }} onPress={() => setOpen(u)} accessibilityRole="button">{u.name}</Text>
                    <Text style={{ color: color.muted, fontSize: 13 }}>{u.department ? `${t(`wk_d_${u.department}`)} · ` : ''}{ago(u.last_seen_at)}</Text>
                    <Text style={{ color: color.muted, fontSize: 13 }}>{att}{u.idle_while_clocked_in ? ` · ${t('wk_idle_flag')}` : ''}</Text>
                    {Object.keys(u.areas).length ? <Text style={{ color: color.text, fontSize: 12 }}>{areasText(u.areas)}</Text> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}><Text style={{ fontWeight: '700', color: color.ink }}>{dur(u.active_seconds)}</Text><Text style={{ color: color.muted, fontSize: 12 }}>{t('wk_actions_n', { n: u.actions })}</Text></View>
                </View>
              </Card>
            );
          })}
          {none ? <Card><Text style={{ fontWeight: '700', color: color.ink }}>{t('wk_empty_t')}</Text><Body muted>{t('wk_empty_p')}</Body></Card> : null}
          <Button kind={D.samples ? 'ghost' : none ? 'main' : 'ghost'} title={t(D.samples ? 'wk_remove' : 'wk_load')} onPress={() => samples(!D.samples)} />
        </>
      )}
      {open ? <PersonSheet u={open} range={range} month={month} lang={lang} onClose={() => setOpen(null)} /> : null}
    </AppScroll>
  );
}

function PersonSheet({ u, range, month, lang, onClose }: { u: Staff; range: string; month: string; lang: string; onClose: () => void }) {
  const r = useResource<any>(`work/staff/${u.id}?month=${range === 'month' ? month : ''}`, { cache: false });
  const d = r.data;
  const max = d ? Math.max(8 * 3600, ...d.days.map((x: any) => x.active_seconds)) : 1;
  return (
    <Sheet visible title={d?.user?.name ?? u.name} onClose={onClose}>
      <View>
        {!d ? (r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? t('wk_conn')} />) : (
          <View style={{ gap: space.md }}>
            <Figures items={[[t('wk_active_time'), dur(d.totals.active_seconds)], [t('wk_days'), d.totals.days_active], [t('wk_views'), d.totals.views], [t('wk_did'), d.totals.actions]]} />
            {Object.keys(d.areas).length ? <><Text style={{ fontWeight: '700', color: color.ink }}>{t('wk_by_area')}</Text><Text style={{ color: color.text }}>{areasText(d.areas)}</Text></> : null}
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('wk_daily')}</Text>
            {d.days.filter((x: any) => x.requests > 0 || x.clock_in).reverse().map((x: any) => (
              <View key={x.date}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '600', color: color.ink }}>{dayLabel(x.date, lang)}</Text>
                  <Text style={{ color: color.muted }}>{x.requests ? `${dur(x.active_seconds)} · ${t('wk_actions_n', { n: x.actions })}` : t('wk_no_activity_day')}</Text>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: color.fill, marginVertical: 4 }}><View style={{ width: `${Math.min(100, Math.round((x.active_seconds / max) * 100))}%`, height: 6, borderRadius: 3, backgroundColor: color.lime }} /></View>
                <Text style={{ color: color.muted, fontSize: 12 }}>{x.first ? `${t12(x.first, lang)} – ${t12(x.last, lang)}` : ''}{x.clock_in ? `${x.first ? ' · ' : ''}${t('wk_clock_in', { x: t12(x.clock_in, lang) })}${x.clock_out ? ` – ${t12(x.clock_out, lang)}` : ''}` : ''}</Text>
              </View>
            ))}
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('wk_recent')}</Text>
            {d.recent.length === 0 ? <Body muted>{t('wk_none_recent')}</Body> : (
              <Timeline>
                {d.recent.map((x: any, i: number) => (
                  <TimelineItem key={i} icon="pulse" title={lang === 'ar' ? x.text.ar : x.text.en} time={`${dateOnly(x.at)} · ${new Date(x.at).toLocaleTimeString(lang === 'ar' ? 'ar' : 'en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}`} detail={x.subject?.label} />
                ))}
              </Timeline>
            )}
          </View>
        )}
      </View>
      <Button kind="ghost" title={t('wk_close')} onPress={onClose} />
    </Sheet>
  );
}
