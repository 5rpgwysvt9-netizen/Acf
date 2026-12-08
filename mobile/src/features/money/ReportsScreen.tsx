import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {  } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { lastMonths } from '../../data/months';
import { useResource } from '../../data/useResource';
import { money, t } from '../../i18n';
import { Loading, PillRow, StaleNote } from '../../ui/extra';
import { Button, Card, H1, Row } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { paymentsCsv } from './csv';
import type { PayRow } from './PaymentsScreen';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

/** Payment summary for a month. The CSV is built on the phone from the rows and handed to the share sheet (needs a connection, as decided with the client). */
export function ReportsScreen() {
  const app = useApp();
  const months = useMemo(() => lastMonths(new Date(), app.lang), [app.lang]);
  const [month, setMonth] = useState(months[0].k);
  const [scope, setScope] = useState('all');
  const r = useResource<PayRow[]>(`payments?month=${month}`);
  const hidden = app.user?.preferences?.show_amounts === false;
  const rows = (r.data ?? []).filter((x) => scope === 'all' || x.method === scope);
  const paid = rows.filter((x) => x.status === 'paid');
  const sum = (a: PayRow[]) => a.reduce((s, x) => s + Number(x.amount), 0);

  async function exportCsv() {
    try {
      const file = `${FileSystem.cacheDirectory}payments-${month}.csv`;
      await FileSystem.writeAsStringAsync(file, paymentsCsv(rows));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file, { mimeType: 'text/csv', dialogTitle: t('export_csv') });
      toast(t('exported'));
    } catch (e: any) { toast(e?.message ?? ''); }
  }

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <H1>{t('rep_title')}</H1>
      <Text style={{ color: color.muted }}>{t('rep_scope')}</Text>
      <PillRow items={['all', 'bank', 'cash'].map((k) => ({ k, label: t(k) }))} value={scope} onChange={setScope} />
      <Text style={{ color: color.muted }}>{t('rep_month')}</Text>
      <PillRow items={months} value={month} onChange={setMonth} />
      <StaleNote stale={r.stale} />
      {!r.data ? (r.loading ? <Loading /> : <StatusScreen text={r.error} onRetry={r.reload} />) : (
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('rep_sum')} · {months.find((m) => m.k === month)?.label}</Text>
          <Row title={t('s_children')} subtitle={String(rows.length)} />
          <Row title={t('paid')} subtitle={`${paid.length} / ${rows.length}`} />
          <Row title={t('total_paid')} subtitle={money(sum(paid), hidden)} />
          <Row title={t('total_due')} subtitle={money(sum(rows) - sum(paid), hidden)} />
          {app.can('reports.export') ? <Button testID="exportCsv" kind="ghost" title={t('export_csv')} onPress={() => void exportCsv()} disabled={!app.online} /> : null}
          {!app.online && app.can('reports.export') ? <Text style={{ color: color.muted, fontSize: 13 }}>{t('need_conn')}</Text> : null}
        </Card>
      )}
    </AppScroll>
  );
}
