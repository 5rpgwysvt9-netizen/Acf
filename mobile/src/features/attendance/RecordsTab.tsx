import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Empty, PrivateImage, SelectField } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { Figures, MonthNav } from './parts';
import { statusKind } from './TodayTab';
import { amount, dayLabel, dayStatusKey, t12 } from './time';
import { DateField } from '../../ui/DateField';

/** A month of days for me (or for a chosen person when HR). HR taps a day to see the photos and correct it (with a note). */
export function RecordsTab({ data, month, setMonth, setEmp, reload, lang }: { data: any; month: string; setMonth: (m: string) => void; setEmp: (id: number) => void; reload: () => void; lang: string }) {
  const app = useApp();
  const R = data.rec;
  const manage = app.can('attendance.manage');
  const [day, setDay] = useState<any>(null);
  const hidden = app.user?.preferences?.show_amounts === false;
  if (!R) return <Body muted>{t('at_notlinked')}</Body>;
  const name = (x: any) => (lang === 'ar' && x.name_ar ? x.name_ar : x.name_en);
  const T = R.totals;
  const P = R.pay;
  return (
    <View style={{ gap: space.md }}>
      {manage ? <SelectField label={t('at_employee')} value={String(R.employee.id)} options={data.emps.employees.filter((x: any) => x.status === 'active').map((x: any) => ({ value: String(x.id), label: name(x) }))} onChange={(v) => setEmp(Number(v))} /> : null}
      <MonthNav month={month} onChange={setMonth} lang={lang} />
      <Figures items={[[t('at_present_d'), T.present], [t('at_late_d'), T.late_days], [t('at_late_m'), T.late_minutes], [t('at_early_m'), T.early_minutes], [t('at_absent_d'), T.absent], [t('at_leave_d'), T.leave_paid + T.leave_unpaid + T.excused], [t('at_ot_m'), T.overtime_minutes], [t('at_wd'), R.working_days]]} />
      {P ? (
        <Card>
          <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('at_pay')}</Text>
          <Body muted>{t('at_rate', { d: amount(P.daily_rate, P.currency, hidden), m: amount(P.minute_rate, P.currency, hidden) })}</Body>
          <Row title={t('at_gross')} subtitle={amount(P.gross, P.currency, hidden)} />
          <Row title={t('d_late')} subtitle={amount(-P.deductions.late, P.currency, hidden)} />
          <Row title={t('d_early')} subtitle={amount(-P.deductions.early, P.currency, hidden)} />
          <Row title={t('d_absent')} subtitle={amount(-P.deductions.absent, P.currency, hidden)} />
          <Row title={t('d_unpaid')} subtitle={amount(-P.deductions.unpaid_leave, P.currency, hidden)} />
          <Row title={t('at_net')} subtitle={amount(P.net, P.currency, hidden)} />
        </Card>
      ) : null}
      {R.days.map((d: any) => {
        const bits: string[] = [];
        if (d.clock_in) bits.push(`${t12(d.clock_in, lang)}${d.clock_out ? ` – ${t12(d.clock_out, lang)}` : ''}`);
        if (d.late) bits.push(t('at_late_n', { n: d.late }));
        if (d.early) bits.push(t('at_early_n', { n: d.early }));
        if (d.overtime) bits.push(t('at_ot_n', { n: d.overtime }));
        if (d.no_clock_out) bits.push(t('at_noout'));
        if (d.holiday) bits.push(d.holiday);
        if (d.leave?.reason) bits.push(d.leave.reason);
        if (d.note) bits.push(d.note);
        const tappable = manage && d.status !== 'before';
        return <Row key={d.date} title={dayLabel(d.date, lang)} subtitle={bits.join(' · ') || ' '} trailing={<Chip text={t(dayStatusKey(d.status))} kind={statusKind(d.status)} />} onPress={tappable ? () => setDay(d) : undefined} />;
      })}
      {!R.days.length ? <Empty text={t('none')} /> : null}
      {day ? <DaySheet day={day} emp={R.employee} lang={lang} onClose={() => setDay(null)} onSaved={() => { setDay(null); toast(t('at_saved')); reload(); }} /> : null}
    </View>
  );
}

function DaySheet({ day, emp, lang, onClose, onSaved }: { day: any; emp: any; lang: string; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [st, setSt] = useState(day.status === 'absent' ? 'absent' : day.status === 'excused' ? 'excused' : 'present');
  const [cin, setCin] = useState(day.clock_in ?? '');
  const [cout, setCout] = useState(day.clock_out ?? '');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [noteErr, setNoteErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fixed = day.in_method === 'manual' || day.out_method === 'manual';
  const door = [day.in_method, day.out_method].some((m) => m === 'door' || m === 'kiosk');   // UPDATE-148: a door tablet scan (card and face) writes the same day
  async function save() {
    setErr(''); setNoteErr('');
    if (note.trim().length < 3) { setNoteErr(t('at_note')); return; }
    setBusy(true);
    try {
      await app.engine.write('PUT', 'attendance/records', { employee_id: emp.id, date: day.date, status: st, note: note.trim(), clock_in: cin || null, clock_out: cout || null }, { online: true });
      onSaved();
    } catch (e: any) { setBusy(false); setErr(e?.offline ? t('at_conn') : e?.message ?? ''); }
  }
  const pic = (path: string | null, label: string, has: boolean) => (
    <View key={label} style={{ alignItems: 'center', gap: 4 }}>
      <PrivateImage path={has ? path : null} style={{ width: 84, height: 84, borderRadius: 12, overflow: 'hidden' }} />
      <Text style={{ fontSize: 12, color: color.muted }}>{has ? label : `${label}: ${t('at_no_photo')}`}</Text>
    </View>
  );
  return (
    <Sheet visible title={`${lang === 'ar' && emp.name_ar ? emp.name_ar : emp.name_en} · ${dayLabel(day.date, lang)}`} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.sm }}><Chip text={t(dayStatusKey(day.status))} kind={statusKind(day.status)} />{fixed ? <Chip text={t('at_method_manual')} /> : null}{door ? <Chip text={t('at_method_door')} /> : null}</View>
      <Text style={{ fontWeight: '700', color: color.ink }}>{t('at_photos')}</Text>
      <View style={{ flexDirection: 'row', gap: space.md, marginVertical: space.sm }}>
        {pic(`attendance/records/${day.record_id}/photo/in`, t('at_in'), !!day.in_photo)}
        {pic(`attendance/records/${day.record_id}/photo/out`, t('at_out'), !!day.out_photo)}
        {pic(`attendance/employees/${emp.id}/face`, t('at_ref'), !!emp.has_face)}
      </View>
      <Text style={{ fontWeight: '700', color: color.ink }}>{t('at_fix')}</Text>
      <SelectField label={t('at_status')} value={st} options={['present', 'absent', 'excused', 'clear'].map((k) => ({ value: k, label: t(`at_s_${k}`) }))} onChange={setSt} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><DateField mode="time" label={t('at_ci')} value={cin} onChange={setCin} /></View>
        <View style={{ flex: 1 }}><DateField mode="time" label={t('at_co')} value={cout} onChange={setCout} /></View>
      </View>
      <Field label={t('at_note')} value={note} onChangeText={setNote} error={noteErr} maxLength={300} testID="dayNote" />
      {err ? <Banner kind="bad" text={err} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('at_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveDay" title={t('at_save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
