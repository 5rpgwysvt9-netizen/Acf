import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { getLang, locale, t } from '../../i18n';
import { Empty, Loading, PillRow } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, H1 } from '../../ui/kit';
import { color, radius, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';

interface AuditRow { id: number; at: string; area: string; text: { en: string; ar: string }; actor?: { name: string; role_label?: string } | null; subject?: { label: string } | null; details: { en: string; ar: string; value: string }[]; ip?: string | null }
const AREAS = ['all', 'security', 'accounts', 'orphans', 'finance', 'projects', 'education', 'website', 'chat', 'attendance', 'system'];
const ICON: Record<string, string> = { security: 'shield', accounts: 'users', orphans: 'users', finance: 'wallet', projects: 'folder', education: 'book', attendance: 'clock', website: 'globe', chat: 'chat', system: 'sliders' };

function dayLabel(iso: string) {
  const d = new Date(iso), n = new Date(), y = new Date(n.getTime() - 86400000);
  return d.toDateString() === n.toDateString() ? t('au_today') : d.toDateString() === y.toDateString() ? t('au_yesterday') : d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Activity log: who did what, when. Needs a connection; nothing is saved on the phone. */
export function AuditScreen() {
  const app = useApp();
  const [area, setArea] = useState('all');
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [err, setErr] = useState('');
  const lang = getLang();

  const load = useCallback(async (p: number, append: boolean) => {
    try {
      const r = await app.engine.get<AuditRow[]>(`audit?per_page=50&page=${p}${area !== 'all' ? `&area=${area}` : ''}`, { cache: false });
      setRows((cur) => (append ? cur.concat(r.data) : r.data));
      setPage(r.meta?.page ?? p); setLast(r.meta?.last_page ?? 1); setState('ok');
    } catch (e: any) { setState('error'); setErr(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }, [app.engine, area]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads when the screen opens or the area changes
  useEffect(() => { setState('loading'); setOpen({}); void load(1, false); }, [load, app.online]);

  let lastDay = '';
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <H1>{t('audit_title')}</H1>
      <Body muted>{t('audit_note')}</Body>
      <PillRow items={AREAS.map((k) => ({ k, label: t(`au_${k}`) }))} value={area} onChange={setArea} />
      {state === 'loading' && !rows.length ? <Loading /> : state === 'error' && !rows.length ? <Banner kind="bad" text={err} /> : rows.length === 0 ? <Empty text={t('audit_none')} /> : rows.map((r) => {
        const d = dayLabel(r.at); const head = d !== lastDay; lastDay = d;
        return (
          <View key={r.id}>
            {head ? <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.sm, marginBottom: 4 }}>{d}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!open[r.id] }} onPress={() => setOpen((o) => ({ ...o, [r.id]: !o[r.id] }))}
              style={{ flexDirection: 'row', gap: space.md, backgroundColor: color.card, borderRadius: radius.md, padding: space.md }}>
              <Icon name={ICON[r.area] || 'sliders'} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600', color: color.ink }}>{lang === 'ar' ? r.text.ar : r.text.en}{r.subject ? ` · ${r.subject.label}` : ''}</Text>
                <Text style={{ color: color.muted, fontSize: 13 }}>{r.actor ? r.actor.name : t('au_unknown')}{r.actor?.role_label ? ` · ${r.actor.role_label}` : ''}</Text>
                {open[r.id] ? (
                  <View style={{ marginTop: space.sm, gap: 2 }}>
                    {r.details.map((x, i) => <Text key={i} style={{ color: color.text, fontSize: 13 }}>{lang === 'ar' ? x.ar : x.en}: {x.value}</Text>)}
                    {r.subject ? <Text style={{ color: color.text, fontSize: 13 }}>{t('au_about')}: {r.subject.label}</Text> : null}
                    {r.ip ? <Text style={{ color: color.text, fontSize: 13 }}>{t('au_from')}: {r.ip}</Text> : null}
                  </View>
                ) : null}
              </View>
              <Text style={{ color: color.muted, fontSize: 12 }}>{new Date(r.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })}</Text>
            </Pressable>
          </View>
        );
      })}
      {page < last ? <Button kind="ghost" title={t('au_more')} onPress={() => void load(page + 1, true)} /> : null}
    </ScrollView>
  );
}
