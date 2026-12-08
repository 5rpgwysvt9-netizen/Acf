import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { lastMonths } from '../../data/months';
import { useResource } from '../../data/useResource';
import { money, personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Empty, Loading, PillRow, StaleNote, StatCard } from '../../ui/extra';
import { Button, Chip, H1, Row } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

export interface PayRow { child_id: number; ref: string | null; name_en: string; name_ar?: string | null; method: 'bank' | 'cash'; amount: number; status: 'paid' | 'pending' | string }

/** Monthly sponsorship payments. Finance marks cash received; offline it is queued and shows at once. */
export function PaymentsScreen() {
  const app = useApp();
  const nav = useNav();
  const months = useMemo(() => lastMonths(new Date(), app.lang), [app.lang]);
  const [month, setMonth] = useState(months[0].k);
  const [scope, setScope] = useState('all');
  const [waiting, setWaiting] = useState<Record<number, boolean>>({});
  const r = useResource<PayRow[]>(`payments?month=${month}`);
  const hidden = app.user?.preferences?.show_amounts === false;

  // save the other months so they open offline
  const fresh = r.data && !r.stale;
  useEffect(() => { if (fresh && app.online) void app.engine.prefetch(months.map((m) => `payments?month=${m.k}`), 900000); }, [fresh, app.online, app.engine, months]);

  const rows = (r.data ?? []).filter((x) => scope === 'all' || x.method === scope);
  const sum = (a: PayRow[]) => a.reduce((s, x) => s + Number(x.amount), 0);
  const paid = rows.filter((x) => x.status === 'paid');
  const due = rows.filter((x) => x.status !== 'paid');

  async function markCash(row: PayRow) {
    try {
      const res = await app.engine.write('POST', `payments/${row.child_id}/mark-cash`, { month }, {
        label: `${t('mark_cash')} #${row.child_id}`,
        optimistic: () => app.engine.patchCache(`payments?month=${month}`, (p) => (Array.isArray(p.data) ? { ...p, data: p.data.map((x: PayRow) => (x.child_id === row.child_id ? { ...x, status: 'paid' } : x)) } : undefined)),
      });
      if (res.queued) setWaiting((w) => ({ ...w, [row.child_id]: true }));
      toast(res.queued ? t('phone_saved') : t('cash_marked'));
      r.reload();
    } catch (e: any) { toast(e?.message ?? ''); }
  }

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <H1>{t('pay_title')}</H1>
      <PillRow items={months} value={month} onChange={setMonth} />
      <PillRow items={['all', 'bank', 'cash'].map((k) => ({ k, label: t(k) }))} value={scope} onChange={setScope} />
      <StaleNote stale={r.stale} />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <StatCard value={money(sum(paid), hidden)} label={t('total_paid')} />
        <StatCard value={money(sum(due), hidden)} label={t('total_due')} tone={due.length ? 'warn' : undefined} />
      </View>
      {!r.data ? (r.loading ? <Loading /> : <StatusScreen text={r.error} onRetry={r.reload} />) : rows.length === 0 ? <Empty text={t('none')} /> : rows.map((x) => {
        const isPaid = x.status === 'paid';
        return (
          <View key={x.child_id} style={{ backgroundColor: color.card, borderRadius: 18, padding: space.md }}>
            <Row title={personName(x)} subtitle={`${x.ref ? `${x.ref} · ` : ''}${t(x.method === 'bank' ? 'bank_pay' : 'cash_only')} · ${money(x.amount, hidden)}`}
              trailing={<View style={{ gap: 4, alignItems: 'flex-end' }}><Chip text={t(isPaid ? 'paid' : 'pending')} kind={isPaid ? 'ok' : 'bad'} />{waiting[x.child_id] ? <Chip text={t('wait_pay')} /> : null}</View>}
              onPress={() => nav.push({ name: 'person', id: x.child_id })} />
            {!isPaid && x.method === 'cash' && app.can('payments.mark_cash') ? <Button testID={`cash-${x.child_id}`} kind="ghost" title={t('mark_cash')} onPress={() => void markCash(x)} /> : null}
          </View>
        );
      })}
      <Text style={{ color: color.muted, fontSize: 12 }}>{''}</Text>
    </AppScroll>
  );
}
