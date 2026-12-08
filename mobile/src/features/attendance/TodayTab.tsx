import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Banner, Body, Button, Card, Chip, Row } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { takeFace } from './camera';
import { AddTimeSheet, MyTimeRequests, WaitingTime } from './AddTime';
import { dayStatusKey, serverNow, t12 } from './time';

export const statusKind = (s: string): 'ok' | 'bad' | 'default' => (s === 'present' ? 'ok' : s === 'late' || s === 'absent' ? 'bad' : 'default');

/** My day: server clock, shift, what I did today and the big clock in/out button (front camera face photo). Then the office board for HR. */
export function TodayTab({ data, reload, lang }: { data: any; reload: () => void; lang: string }) {
  const app = useApp();
  const me = data.me;
  const [offset] = useState(() => (me?.now ? new Date(me.now).getTime() - Date.now() : 0));   // the server's clock minus the phone's, taken once
  const [now, setNow] = useState(() => serverNow(offset, me?.timezone, lang));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [adding, setAdding] = useState(false);
  useEffect(() => { const id = setInterval(() => setNow(serverNow(offset, me?.timezone, lang)), 1000); return () => clearInterval(id); }, [offset, me?.timezone, lang]);

  async function clock(action: 'in' | 'out') {
    setMsg('');
    try {
      const face = await takeFace();
      if (!face) return;   // cancelled, or the camera is off (the person was told how to allow it)
      setBusy(true);
      const r = await app.engine.write('POST', 'attendance/clock', { action }, { online: true, files: [face] });
      const d = r.data?.today ?? {};
      toast(t(action === 'in' ? 'at_clocked_in' : 'at_clocked_out', { x: t12(action === 'in' ? d.clock_in : d.clock_out, lang) }));
      reload();
    } catch (e: any) { setMsg(e?.offline ? t('at_conn') : e?.message ?? ''); }
    finally { setBusy(false); }
  }

  const e = me?.employee, d = me?.today;
  const can = d ? (!d.clock_in ? 'in' : !d.clock_out ? 'out' : '') : '';
  return (
    <View style={{ gap: space.md }}>
      {app.can('attendance.clock') ? (!e ? <Card><Body muted>{t('at_notlinked')}</Body></Card> : (
        <Card>
          <Text accessibilityRole="timer" style={{ fontSize: 34, fontWeight: '700', color: color.ink, textAlign: 'center' }}>{now.time}</Text>
          <Text style={{ textAlign: 'center', color: color.muted }}>{now.date}</Text>
          <Body muted>{t('at_shift', { a: t12(e.shift_start, lang), b: t12(e.shift_end, lang) })}{e.grace_minutes ? ` · ${t('at_grace', { n: e.grace_minutes })}` : ''}</Body>
          {d.holiday ? <Body muted>{d.holiday}</Body> : null}
          <Text style={{ color: color.ink }}>{d.clock_in ? `${t('at_in_at', { x: t12(d.clock_in, lang) })}${d.late ? ` · ${t('at_late_n', { n: d.late })}` : ` · ${t('at_ontime')}`}` : t('at_notin')}</Text>
          {d.clock_out ? <Text style={{ color: color.ink }}>{t('at_out_at', { x: t12(d.clock_out, lang) })}{d.early ? ` · ${t('at_early_n', { n: d.early })}` : ''}{d.overtime ? ` · ${t('at_ot_n', { n: d.overtime })}` : ''}</Text> : null}
          {can ? <Button testID="clock" title={t(can === 'in' ? 'at_in' : 'at_out')} onPress={() => void clock(can as 'in' | 'out')} busy={busy} disabled={!app.online} /> : <Text style={{ fontWeight: '700', color: color.ink }}>{t('at_done')}</Text>}
          <Body muted>{t('at_need_conn')}</Body>
          {msg ? <Banner kind="bad" text={msg} /> : null}
          <Button testID="addTime" kind="ghost" title={`+ ${t('tw_title')}`} onPress={() => setAdding(true)} disabled={!app.online} />
        </Card>
      )) : null}
      {e ? <MyTimeRequests rows={data.reqs ?? []} lang={lang} /> : null}
      {adding && e ? <AddTimeSheet employee={e} lang={lang} onClose={() => setAdding(false)} onSent={reload} /> : null}
      <WaitingTime rows={data.open ?? []} lang={lang} reload={reload} />

      {data.board ? (
        data.board.rows.length === 0 ? <Card><Text style={{ fontWeight: '700', color: color.ink }}>{t('at_empty_t')}</Text><Body muted>{t('at_empty_p')}</Body></Card> : (
          <>
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('at_office_today')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {(['present', 'late', 'absent', 'leave', 'pending'] as const).map((k) => (
                <Chip key={k} text={`${t(`c_${k}`)} ${data.board.counts[k]}`} kind={k === 'present' ? 'ok' : k === 'late' || k === 'absent' ? 'bad' : 'default'} />
              ))}
            </View>
            {data.board.rows.map((r: any) => {
              const dd = r.day;
              const sub = dd.clock_in ? `${t12(dd.clock_in, lang)}${dd.clock_out ? ` – ${t12(dd.clock_out, lang)}` : ''}${dd.late ? ` · ${t('at_late_n', { n: dd.late })}` : ''}` : r.position || '';
              return <Row key={r.id} title={lang === 'ar' && r.name_ar ? r.name_ar : r.name_en} subtitle={sub} trailing={<Chip text={t(dayStatusKey(dd.status))} kind={statusKind(dd.status)} />} />;
            })}
          </>
        )
      ) : null}
    </View>
  );
}
