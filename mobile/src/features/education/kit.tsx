import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../../app/runtime';
import { getLang, t, dateOnly } from '../../i18n';
import { SelectField } from '../../ui/extra';
import { Banner, Button, Chip, Field, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { space } from '../../ui/theme';
import { optionsOf, readValue, type Dyn, type EduField } from './fields';
import { DateField } from '../../ui/DateField';
import { IField, IGroup } from '../settings/IosList';

/** Institutions and curricula for the "Teaches at" / "Curriculum" choices. Not saved on the phone. */
export function useDyn(): Dyn {
  const app = useApp();
  const [d, setD] = useState<Dyn>({ institutions: [], curricula: [] });
  const { engine, online } = app;
  useEffect(() => {
    if (!online) return;
    let live = true;
    (async () => {
      try {
        const [i, c] = await Promise.all([engine.get<any[]>('edu/institutions', { cache: false }), engine.get<any[]>('edu/curricula', { cache: false })]);
        if (live) setD({ institutions: i.data, curricula: c.data.map((x: any) => ({ id: x.id, name_en: x.title_en, name_ar: x.title_ar })) });
      } catch { /* the choices stay empty */ }
    })();
    return () => { live = false; };
  }, [engine, online]);
  return d;
}

export const contractKind = (s: string): 'ok' | 'bad' | 'default' => (s === 'active' ? 'ok' : s === 'ending_soon' || s === 'expired' ? 'bad' : 'default');

/** "Active", "Ending soon · 12 days left", "Expired", "No contract". */
export function ContractChip({ state, days }: { state: string; days?: number | null }) {
  return <Chip text={`${t(`cs_${state}`)}${state === 'ending_soon' && days !== null && days !== undefined ? ` · ${t('cs_days', { n: days })}` : ''}`} kind={contractKind(state)} />;
}

/** A saved value as text: option labels, dates, dashes for nothing. */
export function showValue(d: EduField, v: unknown, dyn: Dyn, lang: string): string {
  if (v === null || v === undefined || v === '') return '-';
  if (d.t === 'sel') { const hit = optionsOf(d, dyn, t, t('edu_none_opt'), lang).find((o) => o[0] === String(v)); return hit ? hit[1] : String(v); }
  if (d.t === 'date') { return dateOnly(String(v)); }
  return String(v);
}

/** One field as an input (text, long text, a date chosen with the phone's picker, or a chooser). */
export function EduInput({ d, value, onChange, dyn, error }: { d: EduField; value: string; onChange: (v: string) => void; dyn: Dyn; error?: string }) {
  const lang = getLang();
  if (d.t === 'date') return <DateField label={t(d.key)} value={value} onChange={onChange} error={error} testID={`f_${d.k}`} />;
  if (d.t === 'sel') return <SelectField label={t(d.key)} value={value} options={optionsOf(d, dyn, t, t('edu_none_opt'), lang).map(([v, l]) => ({ value: v, label: l }))} onChange={onChange} error={error} />;
  return (
    <Field label={t(d.key)} value={value} onChangeText={onChange} error={error} testID={`f_${d.k}`} multiline={d.t === 'long'} numberOfLines={d.t === 'long' ? 3 : 1}
      keyboardType={d.t === 'tel' ? 'phone-pad' : d.t === 'email' ? 'email-address' : 'default'}
      autoCapitalize={d.t === 'email' || d.dir === 'ltr' ? 'none' : 'sentences'} />
  );
}

/** Rows (label + value); tap one to change it. Saves with PATCH, needs a connection. */
export function FieldRows({ fields, data, path, canEdit, dyn, onSaved, title, before, hide }: { fields: EduField[]; data: Record<string, any>; path: string; canEdit: boolean; dyn: Dyn; onSaved: () => void; title?: string; before?: { label: string; value: string }[]; hide?: (k: string) => boolean }) {
  const lang = getLang();
  const [edit, setEdit] = useState<EduField | null>(null);
  return (
    <View>
      <IGroup title={title}>{(before ?? []).map((b) => <IField key={b.label} label={b.label} value={b.value} />)}{fields.filter((d) => !hide?.(d.k)).map((d) => <IField key={d.k} testID={`ef-${d.k}`} label={t(d.key)} value={showValue(d, data[d.k], dyn, lang)} onPress={canEdit ? () => setEdit(d) : undefined} />)}</IGroup>
      {edit ? <FieldEditor d={edit} initial={data[edit.k] === null || data[edit.k] === undefined ? '' : String(data[edit.k])} path={path} dyn={dyn} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast(t('edu_saved')); onSaved(); }} /> : null}
    </View>
  );
}

function FieldEditor({ d, initial, path, dyn, onClose, onSaved }: { d: EduField; initial: string; path: string; dyn: Dyn; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [v, setV] = useState(initial);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setErr(''); setMsg('');
    const val = readValue(d, v);
    if (d.k === 'name_en' && !val) { setErr(t('required')); return; }
    setBusy(true);
    try { await app.engine.write('PATCH', path, { [d.k]: val }, { online: true }); onSaved(); }
    catch (e: any) { setBusy(false); const m = e?.errors?.[d.k]?.[0]; if (m) setErr(m); else setMsg(e?.offline ? t('edu_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t(d.key)} onClose={onClose}>
      <EduInput d={d} value={v} onChange={setV} dyn={dyn} error={err} />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('p_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveField" title={t('p_save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
