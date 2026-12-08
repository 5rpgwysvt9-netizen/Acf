import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar } from '../../ui/extra';
import { Banner, Button, Card, Field } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { fieldOf, NEW_STEPS, newBody, SCHEMA } from './fields';
import { EduInput, useDyn } from './kit';
import { PullRefresh } from '../../ui/PullRefresh';
import { DateField } from '../../ui/DateField';
import { AppScroll } from '../../ui/AppScroll';

type Kind = 'teacher' | 'institution' | 'curriculum';
const PATH: Record<Kind, string> = { teacher: 'edu/teachers', institution: 'edu/institutions', curriculum: 'edu/curricula' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Add a teacher (with a first contract if wanted), an institution or a curriculum (with its units): one step per group, as the PWA. Needs a connection. */
export function EduNewScreen({ kind }: { kind: Kind }) {
  const app = useApp();
  const nav = useNav();
  const dyn = useDyn();
  const steps = NEW_STEPS[kind];
  const hasExtra = kind !== 'institution';
  const last = steps.length - 1 + (hasExtra ? 1 : 0);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>(kind === 'curriculum' ? { source: 'Dar Al Ber' } : {});
  const [extra, setExtra] = useState({ start: '', months: '6', salary: '', units: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const all = [...SCHEMA[kind], ...(kind === 'teacher' ? SCHEMA.assign : [])];
  const nameKey = kind === 'curriculum' ? 'title_en' : 'name_en';

  function next() {
    if (step === 0 && !(values[nameKey] ?? '').trim()) { setErrors({ [nameKey]: t('required') }); return; }
    setStep(step + 1);
  }
  async function create() {
    setErrors({}); setMsg('');
    const r = newBody(kind, values, extra, app.can('education.salary'), today());
    if ('error' in r) { setErrors({ [r.error]: t('required') }); setStep(0); return; }
    setBusy(true);
    try {
      const res = await app.engine.write('POST', PATH[kind], r.body, { online: true });
      const id = (res.data?.data ?? res.data)?.id;
      nav.replace(kind === 'teacher' ? { name: 'teacher', id } : kind === 'institution' ? { name: 'place', id } : { name: 'curriculum', id });
    } catch (e: any) {
      setBusy(false);
      const m = e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {};
      setErrors(m); setMsg(e?.offline ? t('edu_conn') : e?.message ?? '');
      const bad = steps.findIndex(([, ks]) => ks.some((k) => m[k])); if (bad >= 0) setStep(bad);
    }
  }
  const onExtra = steps.length === step;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t(`nw_${kind}`)} onBack={() => (step > 0 ? setStep(step - 1) : nav.pop())} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: color.muted }}>{step + 1} / {last + 1}</Text>
        <Card>
          {!onExtra ? (
            <>
              <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: color.ink, marginBottom: space.md }}>{t(steps[step][0])}</Text>
              {steps[step][1].map((k) => { const d = fieldOf(all, k); return d ? <EduInput key={k} d={d} value={values[k] ?? ''} onChange={(v) => setValues((p) => ({ ...p, [k]: v }))} dyn={dyn} error={errors[k]} /> : null; })}
            </>
          ) : kind === 'teacher' ? (
            <>
              <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: color.ink, marginBottom: space.md }}>{t('nw_contract')}</Text>
              <DateField label={t('f_start')} value={extra.start} onChange={(v) => setExtra((p) => ({ ...p, start: v }))} required />
              <Field label={t('f_months')} value={extra.months} onChangeText={(v) => setExtra((p) => ({ ...p, months: v.replace(/\D/g, '') }))} keyboardType="number-pad" />
              {app.can('education.salary') ? <Field label={t('f_salary')} value={extra.salary} onChangeText={(v) => setExtra((p) => ({ ...p, salary: v.replace(/[^0-9.]/g, '') }))} keyboardType="decimal-pad" /> : null}
            </>
          ) : (
            <>
              <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: color.ink, marginBottom: space.md }}>{t('f_units_lines')}</Text>
              <Field label={t('f_units_lines')} value={extra.units} onChangeText={(v) => setExtra((p) => ({ ...p, units: v }))} multiline numberOfLines={6} placeholder={t('nw_units_ph')} testID="n_units" />
            </>
          )}
        </Card>
        {msg ? <Banner kind="bad" text={msg} /> : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Button kind="ghost" title={step === 0 ? t('p_cancel') : t('p_back')} onPress={() => (step === 0 ? nav.pop() : setStep(step - 1))} /></View>
          <View style={{ flex: 1 }}>{step < last ? <Button testID="next" title={t('wz_next')} onPress={next} /> : <Button testID="create" title={t('nw_create')} onPress={create} busy={busy} />}</View>
        </View>
      </AppScroll>
    </View>
  );
}
