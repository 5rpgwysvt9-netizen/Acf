import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { SelectField } from '../../ui/extra';
import { Banner, Body, Button, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { takeFace } from './camera';
import { DateField } from '../../ui/DateField';

/** Employees: list, add, edit (shift, days, pay, linked account) and face enrolment. Needs a connection. */
export function PeopleTab({ data, reload, lang }: { data: any; reload: () => void; lang: string }) {
  const app = useApp();
  const [edit, setEdit] = useState<any | 'new' | null>(null);
  const list: any[] = data.emps.employees;
  const hidden = app.user?.preferences?.show_amounts === false;
  const name = (x: any) => (lang === 'ar' && x.name_ar ? x.name_ar : x.name_en);
  return (
    <View style={{ gap: space.sm }}>
      {list.length === 0 ? <Body muted>{t('at_no_people')}</Body> : list.map((x) => {
        const sub = [x.position, x.employee_no, x.monthly_salary !== undefined && !hidden ? `${x.currency} ${x.monthly_salary}` : '', x.linked ? t('pe_linked') : '', x.status !== 'active' ? t('pe_ended') : ''].filter(Boolean).join(' · ');
        return <Row key={x.id} title={`${name(x)}${x.is_sample ? ` (${t('pe_sample')})` : ''}`} subtitle={sub} onPress={() => setEdit(x)} />;
      })}
      <Button testID="addEmployee" title={`+ ${t('pe_add')}`} onPress={() => setEdit('new')} />
      {edit ? <EmployeeSheet emp={edit === 'new' ? null : edit} meta={data.emps} lang={lang} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast(t('at_saved')); reload(); }} /> : null}
    </View>
  );
}

function EmployeeSheet({ emp, meta, lang, onClose, onSaved }: { emp: any | null; meta: any; lang: string; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const df = meta.defaults ?? {};
  const [v, setV] = useState({
    name_en: emp?.name_en ?? '', name_ar: emp?.name_ar ?? '', employee_no: emp?.employee_no ?? '', position: emp?.position ?? '', department: emp?.department ?? 'Office', phone: emp?.phone ?? '',
    hired_on: emp?.hired_on ?? '', monthly_salary: emp?.monthly_salary !== undefined ? String(emp.monthly_salary) : '', shift_start: emp?.shift_start ?? df.shift_start ?? '08:00', shift_end: emp?.shift_end ?? df.shift_end ?? '17:00',
    break_minutes: String(emp?.break_minutes ?? df.break_minutes ?? 60), grace_minutes: String(emp?.grace_minutes ?? df.grace_minutes ?? 0), notes: emp?.notes ?? '', user_id: emp?.user_id ? String(emp.user_id) : '', status: emp?.status ?? 'active',
    overtime_rate: String(emp?.overtime_rate ?? 0), allowance: emp?.allowance ? String(emp.allowance) : '', fixed_deduction: emp?.fixed_deduction ? String(emp.fixed_deduction) : '', fixed_deduction_note: emp?.fixed_deduction_note ?? '',
  });
  // pay rules for this person (UPDATE-119): each deduction can be switched off; all on by default
  const [rules, setRules] = useState({ deduct_late: emp?.deduct_late !== false, deduct_early: emp?.deduct_early !== false, deduct_absent: emp?.deduct_absent !== false, deduct_unpaid: emp?.deduct_unpaid !== false });
  const [days, setDays] = useState<number[]>(emp?.work_days ?? (df.work_days ? String(df.work_days).split(',').map(Number) : [1, 2, 3, 4, 5]));
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (x: string) => setV((p) => ({ ...p, [k]: x }));
  const salary = app.can('attendance.salary');

  async function save() {
    setErr({}); setMsg('');
    if (!v.name_en.trim()) { setErr({ name_en: t('pe_name_en') }); return; }
    const body: Record<string, unknown> = {
      name_en: v.name_en.trim(), name_ar: v.name_ar.trim(), employee_no: v.employee_no.trim(), position: v.position.trim(), department: v.department.trim(), phone: v.phone.trim(), hired_on: v.hired_on.trim() || null,
      shift_start: v.shift_start.trim(), shift_end: v.shift_end.trim(), break_minutes: Number(v.break_minutes) || 0, grace_minutes: Number(v.grace_minutes) || 0, work_days: days, user_id: v.user_id ? Number(v.user_id) : null, notes: v.notes.trim(),
    };
    if (salary) {
      Object.assign(body, rules, { monthly_salary: Number(v.monthly_salary) || 0, overtime_rate: Number(v.overtime_rate) || 0, allowance: Number(v.allowance) || 0, fixed_deduction: Number(v.fixed_deduction) || 0, fixed_deduction_note: v.fixed_deduction_note.trim() || null });
    }
    if (emp) body.status = v.status;
    setBusy(true);
    try { await app.engine.write(emp ? 'PATCH' : 'POST', emp ? `attendance/employees/${emp.id}` : 'attendance/employees', body, { online: true }); onSaved(); }
    catch (e: any) {
      setBusy(false);
      const m = e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {};
      setErr(m); setMsg(e?.offline ? t('at_conn') : e?.message ?? '');
    }
  }
  async function face() {
    try {
      const f = await takeFace();
      if (!f) return;   // cancelled, or the camera is off (the person was told how to allow it)
      await app.engine.write('POST', `attendance/employees/${emp.id}/face`, {}, { online: true, files: [f] });
      toast(t('pe_face_ok'));
    } catch (e: any) { setMsg(e?.offline ? t('at_conn') : e?.message ?? ''); }
  }
  const users = [{ value: '', label: t('pe_nolink') }, ...(meta.users ?? []).map((u: any) => ({ value: String(u.id), label: `${u.name}${u.taken && String(emp?.user_id) !== String(u.id) ? ` (${t('pe_taken')})` : ''}` }))];
  return (
    <Sheet visible title={emp ? (lang === 'ar' && emp.name_ar ? emp.name_ar : emp.name_en) : t('pe_add')} onClose={onClose}>
      <View>
        <Field label={t('pe_name_en')} value={v.name_en} onChangeText={set('name_en')} error={err.name_en} testID="e_name_en" />
        <Field label={t('pe_name_ar')} value={v.name_ar} onChangeText={set('name_ar')} error={err.name_ar} />
        <Field label={t('pe_no')} value={v.employee_no} onChangeText={set('employee_no')} error={err.employee_no} />
        <Field label={t('pe_pos')} value={v.position} onChangeText={set('position')} error={err.position} />
        <Field label={t('pe_dept')} value={v.department} onChangeText={set('department')} />
        <Field label={t('pe_phone')} value={v.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
        <DateField label={t('pe_hired')} value={v.hired_on} onChange={set('hired_on')} error={err.hired_on} />
        {salary ? <Field label={`${t('pe_salary')} (${emp?.currency ?? meta.currency ?? 'PHP'})`} value={v.monthly_salary} onChangeText={(x) => set('monthly_salary')(x.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" error={err.monthly_salary} /> : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><DateField mode="time" label={t('pe_start')} value={v.shift_start} onChange={set('shift_start')} error={err.shift_start} required /></View>
          <View style={{ flex: 1 }}><DateField mode="time" label={t('pe_end')} value={v.shift_end} onChange={set('shift_end')} error={err.shift_end} required /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Field label={t('pe_break')} value={v.break_minutes} onChangeText={(x) => set('break_minutes')(x.replace(/\D/g, ''))} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label={t('pe_grace')} value={v.grace_minutes} onChangeText={(x) => set('grace_minutes')(x.replace(/\D/g, ''))} keyboardType="number-pad" /></View>
        </View>
        <Text style={{ fontWeight: '600', color: color.ink, marginBottom: 4 }}>{t('pe_days')}</Text>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <View key={n} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: color.text }}>{t(`wd${n}`)}</Text>
            <Switch accessibilityLabel={t(`wd${n}`)} value={days.includes(n)} onValueChange={(on) => setDays((d) => (on ? [...d, n].sort() : d.filter((x) => x !== n)))} trackColor={{ true: color.lime }} />
          </View>
        ))}
        {salary ? (
          <View testID="payRules" style={{ marginTop: space.md }}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: color.ink, marginBottom: 4 }}>{t('wz_rules')}</Text>
            {(['deduct_late', 'deduct_early', 'deduct_absent', 'deduct_unpaid'] as const).map((k) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
                <Text style={{ color: color.text, flex: 1 }}>{t(`pr_${k === 'deduct_late' ? 'dl' : k === 'deduct_early' ? 'de' : k === 'deduct_absent' ? 'da' : 'du'}`)}</Text>
                <Switch testID={`rule-${k}`} accessibilityLabel={t(`pr_${k === 'deduct_late' ? 'dl' : k === 'deduct_early' ? 'de' : k === 'deduct_absent' ? 'da' : 'du'}`)} value={rules[k]} onValueChange={(on) => setRules((r) => ({ ...r, [k]: on }))} trackColor={{ true: color.lime }} />
              </View>
            ))}
            <SelectField label={t('pr_ot')} value={String(Number(v.overtime_rate))} options={[['0', 'pr_ot0'], ['1', 'pr_ot1'], ['1.25', 'pr_ot125'], ['1.5', 'pr_ot15'], ['2', 'pr_ot2']].map(([value, k]) => ({ value, label: t(k) }))} onChange={set('overtime_rate')} />
            <Field testID="e_allowance" label={t('pr_allow')} value={v.allowance} onChangeText={(x) => set('allowance')(x.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" error={err.allowance} />
            <Field label={t('pr_fix')} value={v.fixed_deduction} onChangeText={(x) => set('fixed_deduction')(x.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" error={err.fixed_deduction} />
            <Field label={t('pr_fixn')} value={v.fixed_deduction_note} onChangeText={set('fixed_deduction_note')} maxLength={60} />
            <Body muted>{t('pr_howto')}</Body>
          </View>
        ) : null}
        <View style={{ height: space.md }} />
        <SelectField label={t('pe_link')} value={v.user_id} options={users} onChange={set('user_id')} error={err.user_id} />
        {emp ? <SelectField label={t('pe_status')} value={v.status} options={[{ value: 'active', label: t('pe_active') }, { value: 'ended', label: t('pe_ended') }]} onChange={set('status')} /> : null}
        <Field label={t('pe_notes')} value={v.notes} onChangeText={set('notes')} multiline />
        {emp ? <Button kind="ghost" title={`${t('pe_face')}: ${t('pe_face_set')}`} onPress={() => void face()} /> : null}
      </View>
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('at_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveEmployee" title={t('at_save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
