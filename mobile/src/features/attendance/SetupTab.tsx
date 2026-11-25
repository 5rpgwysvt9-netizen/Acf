import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { SelectField } from '../../ui/extra';
import { Banner, Body, Button, Card, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { DateField } from '../../ui/DateField';

const KINDS = ['annual', 'sick', 'emergency', 'unpaid', 'other'];

/** Leaves, holidays and the sample employees (HR). Needs a connection. */
export function SetupTab({ data, reload, lang }: { data: any; reload: () => void; lang: string }) {
  const app = useApp();
  const [sheet, setSheet] = useState<'leave' | 'holiday' | null>(null);
  const emps: any[] = data.emps.employees;
  const nm = (x: any) => (lang === 'ar' && x.name_ar ? x.name_ar : x.name_en);
  const empName = (id: number) => { const x = emps.find((e) => e.id === id); return x ? nm(x) : '-'; };
  const samples = emps.some((x) => x.is_sample);
  const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  async function call(method: string, path: string, done?: string) {
    try { await app.engine.write(method, path, {}, { online: true }); if (done) toast(t(done)); reload(); } catch (e: any) { toast(e?.offline ? t('at_conn') : e?.message ?? ''); }
  }
  function toggleSamples() {
    if (!samples) { void call('POST', 'attendance/samples', 'su_loaded'); return; }
    Alert.alert(t('at_sure'), '', [{ text: t('at_cancel'), style: 'cancel' }, { text: t('su_remove'), style: 'destructive', onPress: () => void call('DELETE', 'attendance/samples', 'su_removed') }]);
  }
  return (
    <View style={{ gap: space.md }}>
      <Card>
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('su_samples')}</Text>
        <Body muted>{t('su_samples_t')}</Body>
        <Button kind={samples ? 'ghost' : 'main'} title={t(samples ? 'su_remove' : 'su_load')} onPress={toggleSamples} />
      </Card>
      <Card>
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('su_leaves')}</Text>
        {data.leaves.length === 0 ? <Body muted>{t('su_none_l')}</Body> : data.leaves.map((l: any) => (
          <Row key={l.id} title={empName(l.employee_id)} subtitle={`${date(l.start_date)}${l.end_date !== l.start_date ? ` – ${date(l.end_date)}` : ''} · ${t(`lv_${l.kind}`)} · ${t(l.paid ? 'lv_paid' : 'lv_unp')}${l.reason ? ` · ${l.reason}` : ''}`}
            trailing={<Button kind="ghost" title={t('at_remove')} onPress={() => void call('DELETE', `attendance/leaves/${l.id}`, 'at_removed')} />} />
        ))}
        <Button testID="addLeave" title={`+ ${t('su_add_leave')}`} onPress={() => setSheet('leave')} />
      </Card>
      <Card>
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('su_holidays')}</Text>
        {data.holidays.length === 0 ? <Body muted>{t('su_none_h')}</Body> : data.holidays.map((h: any) => (
          <Row key={h.id} title={lang === 'ar' && h.name_ar ? h.name_ar : h.name_en} subtitle={date(h.date)}
            trailing={<Button kind="ghost" title={t('at_remove')} onPress={() => void call('DELETE', `attendance/holidays/${h.id}`, 'at_removed')} />} />
        ))}
        <Button testID="addHoliday" title={`+ ${t('su_add_hol')}`} onPress={() => setSheet('holiday')} />
      </Card>
      {sheet === 'leave' ? <LeaveSheet emps={emps.filter((x) => x.status === 'active')} lang={lang} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); toast(t('at_saved')); reload(); }} /> : null}
      {sheet === 'holiday' ? <HolidaySheet onClose={() => setSheet(null)} onSaved={() => { setSheet(null); toast(t('at_saved')); reload(); }} /> : null}
    </View>
  );
}

function LeaveSheet({ emps, lang, onClose, onSaved }: { emps: any[]; lang: string; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const today = new Date().toISOString().slice(0, 10);
  const [v, setV] = useState({ employee_id: String(emps[0]?.id ?? ''), start_date: today, end_date: today, kind: 'annual', reason: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setMsg(''); setBusy(true);
    try { await app.engine.write('POST', 'attendance/leaves', { employee_id: Number(v.employee_id), start_date: v.start_date, end_date: v.end_date, kind: v.kind, reason: v.reason.trim() || null }, { online: true }); onSaved(); }
    catch (e: any) { setBusy(false); setMsg(e?.offline ? t('at_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('su_add_leave')} onClose={onClose}>
      <SelectField label={t('at_employee')} value={v.employee_id} options={emps.map((x) => ({ value: String(x.id), label: lang === 'ar' && x.name_ar ? x.name_ar : x.name_en }))} onChange={(x) => setV((p) => ({ ...p, employee_id: x }))} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><DateField label={t('lv_from')} value={v.start_date} onChange={(x) => setV((p) => ({ ...p, start_date: x }))} required /></View>
        <View style={{ flex: 1 }}><DateField label={t('lv_to')} value={v.end_date} onChange={(x) => setV((p) => ({ ...p, end_date: x }))} min={v.start_date} required /></View>
      </View>
      <SelectField label={t('lv_kind')} value={v.kind} options={KINDS.map((k) => ({ value: k, label: t(`lv_${k}`) }))} onChange={(x) => setV((p) => ({ ...p, kind: x }))} />
      <Field label={t('lv_reason')} value={v.reason} onChangeText={(x) => setV((p) => ({ ...p, reason: x }))} maxLength={300} />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('at_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveLeave" title={t('at_save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}

function HolidaySheet({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [v, setV] = useState({ date: '', name_en: '', name_ar: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setMsg(''); setBusy(true);
    try { await app.engine.write('POST', 'attendance/holidays', { date: v.date.trim(), name_en: v.name_en.trim(), name_ar: v.name_ar.trim() || null }, { online: true }); onSaved(); }
    catch (e: any) { setBusy(false); setMsg(e?.offline ? t('at_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('su_add_hol')} onClose={onClose}>
      <DateField label={t('hol_date')} value={v.date} onChange={(x) => setV((p) => ({ ...p, date: x }))} required />
      <Field label={t('hol_name_en')} value={v.name_en} onChangeText={(x) => setV((p) => ({ ...p, name_en: x }))} maxLength={100} />
      <Field label={t('hol_name_ar')} value={v.name_ar} onChangeText={(x) => setV((p) => ({ ...p, name_ar: x }))} maxLength={100} />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('at_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveHoliday" title={t('at_save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
