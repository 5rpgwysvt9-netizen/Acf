import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Body, Button, Card } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { Figures, MonthNav } from './parts';
import { amount, csvCell } from './time';

/** Payroll for a month: late, early, absent and unpaid-leave deductions per person. The CSV is made on the phone and handed to the share sheet. */
export function PayrollTab({ data, month, setMonth, lang }: { data: any; month: string; setMonth: (m: string) => void; lang: string }) {
  const app = useApp();
  const P = data.pay;
  const hidden = app.user?.preferences?.show_amounts === false;
  const name = (x: any) => (lang === 'ar' && x.name_ar ? x.name_ar : x.name_en);

  async function csv() {
    const rows: unknown[][] = [['Name', 'Position', 'Working days', 'Days present', 'Late minutes', 'Early minutes', 'Absent days', 'Unpaid leave days', 'Gross', 'Late deduction', 'Early deduction', 'Absent deduction', 'Unpaid leave deduction', 'Net']];
    for (const r of P.rows) { const T = r.totals, d = r.pay.deductions; rows.push([r.employee.name_en, r.employee.position, r.working_days, T.present, T.late_minutes, T.early_minutes, T.absent, T.leave_unpaid, r.pay.gross, d.late, d.early, d.absent, d.unpaid_leave, r.pay.net]); }
    const file = `${FileSystem.cacheDirectory}payroll-${P.month}.csv`;
    try {
      await FileSystem.writeAsStringAsync(file, '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n'));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file, { mimeType: 'text/csv', dialogTitle: t('pr_csv') });
    } catch (e: any) { toast(e?.message ?? ''); }
  }

  return (
    <View style={{ gap: space.md }}>
      <MonthNav month={month} onChange={setMonth} lang={lang} />
      <Figures items={[[t('pr_total'), amount(P.sum.net, P.currency, hidden)], [t('pr_ded'), amount(P.sum.deductions, P.currency, hidden)]]} />
      {P.rows.length === 0 ? <Body muted>{t('at_no_people')}</Body> : P.rows.map((r: any) => {
        const T = r.totals, d = r.pay.deductions;
        return (
          <Card key={r.employee.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '700', color: color.ink, flex: 1 }}>{name(r.employee)}</Text>
              <Text style={{ fontWeight: '700', color: color.ink }}>{amount(r.pay.net, P.currency, hidden)}</Text>
            </View>
            <Body muted>{r.employee.position || ''}</Body>
            <Text style={{ color: color.text }}>{t('d_late')}: {T.late_minutes} min · {amount(d.late, P.currency, hidden)}</Text>
            <Text style={{ color: color.text }}>{t('d_early')}: {T.early_minutes} min · {amount(d.early, P.currency, hidden)}</Text>
            <Text style={{ color: color.text }}>{t('d_absent')}: {T.absent} · {amount(d.absent, P.currency, hidden)}</Text>
            <Text style={{ color: color.text }}>{t('d_unpaid')}: {T.leave_unpaid} · {amount(d.unpaid_leave, P.currency, hidden)}</Text>
          </Card>
        );
      })}
      {P.rows.length ? <Button testID="payrollCsv" kind="ghost" title={t('pr_csv')} onPress={() => void csv()} /> : null}
    </View>
  );
}
