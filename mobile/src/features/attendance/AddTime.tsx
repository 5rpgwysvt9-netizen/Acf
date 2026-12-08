import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { locale, t } from '../../i18n';
import { DateField } from '../../ui/DateField';
import { Banner, Body, Button, Card, Field, Row, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { t12 } from './time';

export interface TimeRequest { id: number; date: string; clock_in: string; clock_out?: string | null; note?: string | null; status?: 'pending' | 'approved' | 'rejected'; employee?: { name_en?: string; name_ar?: string } | null }

const toMin = (hm?: string | null) => { if (!hm) return 0; const [h, m] = hm.split(':').map(Number); return h * 60 + (m || 0); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayText = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * Add time (UPDATE-119): a day I worked but did not clock (or clocked wrongly). Three steps like the website: the date, from–to, a note.
 * It waits for HR to approve; HR cannot approve their own. Needs a connection.
 */
export function AddTimeSheet({ employee, start, onClose, onSent, lang }: { employee: { shift_start?: string; shift_end?: string; break_minutes?: number }; start?: TimeRequest | null; onClose: () => void; onSent: () => void; lang: string }) {
  const app = useApp();
  const [step, setStep] = useState(1);
  const [date, setDate] = useState(start?.date ?? '');
  const [from, setFrom] = useState((start?.clock_in ?? employee.shift_start ?? '').slice(0, 5));
  const [to, setTo] = useState((start?.clock_out ?? employee.shift_end ?? '').slice(0, 5));
  const [note, setNote] = useState(start?.note ?? '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const mins = from && to ? Math.max(0, toMin(to) - toMin(from) - (employee.break_minutes ?? 0)) : 0;
  async function next() {
    setErr('');
    if (step === 1) { if (!date) { setErr(t('tw_pick')); return; } if (date > today()) { setErr(t('tw_pick')); return; } setStep(2); return; }
    if (step === 2) { if (!from) { setErr(t('tw_need_in')); return; } if (to && toMin(to) <= toMin(from)) { setErr(t('tw_order')); return; } setStep(3); return; }
    setBusy(true);
    try { await app.engine.write('POST', 'attendance/requests', { date, clock_in: from, clock_out: to || null, note: note.trim() || null }, { online: true }); toast(t('tw_sent')); onSent(); onClose(); }
    catch (e: any) { setErr(e?.offline ? t('at_conn') : e?.message ?? ''); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible title={t('tw_title')} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: space.md }}>
        {[1, 2, 3].map((n) => <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n <= step ? color.lime : color.soft }} />)}
      </View>
      {step === 1 ? (
        <View>
          <Text style={{ fontSize: 20, fontWeight: '700', color: color.ink }}>{t('tw_date')}</Text>
          <Body muted>{t('tw_date_s')}</Body>
          <View style={{ height: space.md }} />
          <DateField testID="twDate" label={t('tw_date')} value={date} onChange={setDate} max={today()} required />
        </View>
      ) : step === 2 ? (
        <View>
          <Text style={{ fontSize: 20, fontWeight: '700', color: color.ink }}>{t('tw_dur')}</Text>
          <Body muted>{t('tw_dur_s')}</Body>
          <Text testID="twTotal" style={{ fontSize: 28, fontWeight: '800', color: color.ink, marginVertical: space.md }}>{t('ah_hrs', { x: `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}` })}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}><DateField mode="time" testID="twFrom" label={t('tw_from')} value={from} onChange={setFrom} required /></View>
            <View style={{ flex: 1 }}><DateField mode="time" testID="twTo" label={t('tw_to')} value={to} onChange={setTo} /></View>
          </View>
          {employee.break_minutes ? <Body muted>{t('tw_break_n', { n: employee.break_minutes })}</Body> : null}
        </View>
      ) : (
        <View>
          <Text style={{ fontSize: 20, fontWeight: '700', color: color.ink }}>{t('tw_detail')}</Text>
          <Body muted>{t('tw_detail_s')}</Body>
          <View style={{ height: space.md }} />
          <Field testID="twNote" label={`${t('tw_notes')} · ${note.length}/200`} value={note} onChangeText={setNote} maxLength={200} multiline placeholder={t('tw_ph')} />
          <Body muted>{`${dayText(date)} · ${t12(from, lang)}${to ? ` – ${t12(to, lang)}` : ''}`}</Body>
        </View>
      )}
      {err ? <Banner kind="bad" text={err} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t(step === 1 ? 'tw_cancel' : 'back')} onPress={step === 1 ? onClose : () => setStep(step - 1)} /></View>
        <View style={{ flex: 1 }}><Button testID="twNext" title={t(step === 3 ? 'tw_save' : 'tw_next')} onPress={() => void next()} busy={busy} disabled={step === 3 && !app.online} /></View>
      </View>
    </Sheet>
  );
}

/** HR: added time waiting for an answer (Approve / Reject). */
export function WaitingTime({ rows, lang, reload }: { rows: TimeRequest[]; lang: string; reload: () => void }) {
  const app = useApp();
  const [busy, setBusy] = useState<number | null>(null);
  async function answer(id: number, what: 'approve' | 'reject') {
    setBusy(id);
    try { await app.engine.write('POST', `attendance/requests/${id}/${what}`, {}, { online: true }); toast(t('rq_done')); reload(); }
    catch (e: any) { toast(e?.offline ? t('at_conn') : e?.message ?? ''); }
    finally { setBusy(null); }
  }
  if (!rows.length) return null;
  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 16, color: color.ink }}>{`${t('rq_title')} · ${rows.length}`}</Text>
      {rows.map((r) => (
        <View key={r.id} testID={`rq-${r.id}`} style={{ gap: 6, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: color.line }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{(lang === 'ar' && r.employee?.name_ar) || r.employee?.name_en || '-'}</Text>
          <Text style={{ color: color.muted }}>{`${dayText(r.date)} · ${t12(r.clock_in, lang)} – ${r.clock_out ? t12(r.clock_out, lang) : '--'}${r.note ? ` · ${r.note}` : ''}`}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}><Button testID={`rq-yes-${r.id}`} title={t('rq_yes')} onPress={() => void answer(r.id, 'approve')} busy={busy === r.id} disabled={!app.online} /></View>
            <View style={{ flex: 1 }}><Button testID={`rq-no-${r.id}`} kind="ghost" title={t('rq_no')} onPress={() => void answer(r.id, 'reject')} disabled={!app.online || busy === r.id} /></View>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** My own added time and its answer. */
export function MyTimeRequests({ rows, lang }: { rows: TimeRequest[]; lang: string }) {
  if (!rows.length) return null;
  return (
    <Card>
      <Text style={{ fontWeight: '700', color: color.ink }}>{t('tw_title')}</Text>
      {rows.slice(0, 6).map((r) => <Row key={r.id} testID={`myrq-${r.id}`} title={`${dayText(r.date)} · ${t12(r.clock_in, lang)}${r.clock_out ? ` – ${t12(r.clock_out, lang)}` : ''}`} subtitle={t(r.status === 'approved' ? 'tw_ok' : r.status === 'rejected' ? 'tw_no' : 'tw_wait')} />)}
    </Card>
  );
}
