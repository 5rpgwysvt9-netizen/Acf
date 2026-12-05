import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { dateOnly, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Segmented } from '../../ui/extra';
import { Button } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import type { Every } from './types';

/** What the profile answer carries as `photo_updates` (a short summary of this orphan's schedule). Every field is optional: the screen shows what the server sends. */
export interface PhotoSummary { every?: number; last_at?: string | null; due_on?: string | null; waiting?: number; history?: { id: number; reference?: string; reviewed_at?: string | null }[] }
const EVERY: Every[] = [1, 3, 0];

/** "Photo updates" on the orphan profile's photos card: how often this orphan is asked (Every month, Every 3 months, Not asked), the last photo, the next due date, and a link to the waiting updates. */
export function PhotoSchedule({ id, pu, onChanged }: { id: number; pu: PhotoSummary; onChanged: () => void }) {
  const app = useApp();
  const nav = useNav();
  const [every, setEvery] = useState<Every>((pu.every === 0 || pu.every === 3 ? pu.every : 1) as Every);
  const [busy, setBusy] = useState(false);
  async function pick(i: number) {
    const v = EVERY[i];
    const was = every;
    setEvery(v); setBusy(true);
    try { await app.engine.write('PATCH', `children/${id}/photo-every`, { every: v }, { online: true }); toast(t('pu_sched_saved')); onChanged(); }
    catch (e: any) { setEvery(was); toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
    finally { setBusy(false); }
  }
  return (
    <View testID="photoSchedule" style={{ gap: space.sm, marginTop: space.md, opacity: busy ? 0.7 : 1 }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: color.ink }}>{t('pu_profile')}</Text>
      <Segmented options={EVERY.map((e) => t(`pu_every_${e}`))} value={EVERY.indexOf(every)} onChange={(i) => void pick(i)} />
      <Text style={{ color: color.muted }}>{pu.last_at ? t('pu_last', { d: dateOnly(pu.last_at) }) : t('pu_never')}</Text>
      {every !== 0 && pu.due_on ? <Text style={{ color: color.muted }}>{t('pu_next')}: {dateOnly(pu.due_on)}</Text> : null}
      {pu.waiting ? <Button testID="openWaiting" kind="ghost" title={`${t('pu_open_waiting')} (${pu.waiting})`} onPress={() => nav.openSection('photoupdates')} /> : null}
      {(pu.history ?? []).length ? (
        <View style={{ gap: 2 }}>
          <Text style={{ fontWeight: '600', color: color.ink }}>{t('pu_hist')}</Text>
          {pu.history!.map((h) => <Text key={h.id} style={{ color: color.muted }} onPress={() => nav.push({ name: 'photoUpdate', id: h.id })}>{h.reference ?? `#${h.id}`}{h.reviewed_at ? ` · ${dateOnly(h.reviewed_at)}` : ''}</Text>)}
        </View>
      ) : null}
    </View>
  );
}
