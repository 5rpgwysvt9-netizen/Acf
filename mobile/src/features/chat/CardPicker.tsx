import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { lastMonths } from '../../data/months';
import { getLang, personName, t } from '../../i18n';
import { Empty, Loading, PillRow } from '../../ui/extra';
import { Banner, Field, Row, Sheet } from '../../ui/kit';
import { normalize } from '../orphans/form';

interface Item { id: number; label: string; sub: string }

/** Choose a record to share as a card. The receiver opens it with their own access: a card never grants any. Needs a connection. */
export function CardPicker({ kind, onPick, onClose }: { kind: string; onPick: (card: Record<string, unknown>) => void; onClose: () => void }) {
  const app = useApp();
  const lang = getLang();
  const months = lastMonths(new Date(), lang, 6);
  const [month, setMonth] = useState(months[0].k);
  const [items, setItems] = useState<Item[] | null>(null);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const { engine } = app;

  useEffect(() => {
    if (kind === 'report') return;
    let live = true;
    (async () => {
      try {
        let list: Item[] = [];
        if (kind === 'child') list = (await engine.getEvery<any>('children', { cache: false })).data.map((c) => ({ id: c.id, label: personName(c) || c.ref, sub: c.ref }));
        else if (kind === 'application') list = (await engine.get<any>('applications', { cache: false })).data.items.map((a: any) => ({ id: a.id, label: lang === 'ar' && a.name_ar ? a.name_ar : a.name_en || a.name_ar || a.reference, sub: `${a.reference} · ${a.status}` }));
        else if (kind === 'project') list = (await engine.get<any[]>('projects', { cache: false })).data.map((p) => ({ id: p.id, label: lang === 'ar' && p.name_ar ? p.name_ar : p.name_en, sub: p.status || '' }));
        else if (kind === 'user') list = (await engine.get<any[]>('users', { cache: false })).data.map((u) => ({ id: u.id, label: u.name, sub: u.role_label || '' }));
        else if (kind === 'payment') list = (await engine.get<any[]>(`payments?month=${month}`, { cache: false })).data.map((p) => ({ id: p.child_id, label: personName(p) || p.ref, sub: month }));
        if (live) { setItems(list); setErr(''); }
      } catch (e: any) { if (live) setErr(e?.offline ? t('chat_offline') : e?.message ?? ''); }
    })();
    return () => { live = false; };
  }, [engine, kind, month, lang]);

  const words = normalize(q).split(' ').filter(Boolean);
  const shown = (items ?? []).filter((x) => words.every((w) => normalize(`${x.label} ${x.sub}`).includes(w))).slice(0, 60);
  return (
    <Sheet visible title={t(`k_${kind}`)} onClose={onClose}>
      {kind === 'report' ? (
        <View style={{ gap: 8 }}>
          <PillRow items={months} value="" onChange={(m) => onPick({ kind: 'report', month: m })} />
        </View>
      ) : (
        <>
          {kind === 'payment' ? <PillRow items={months} value={month} onChange={(m) => { setItems(null); setMonth(m); }} /> : null}
          <Field label={t('chat_search')} value={q} onChangeText={setQ} testID="cardSearch" />
          {err ? <Banner kind="bad" text={err} /> : null}
          <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
            {!items && !err ? <Loading /> : shown.length === 0 && !err ? <Empty text={t('chat_none_item')} /> : shown.map((x) => (
              <Row key={x.id} title={x.label} subtitle={x.sub} onPress={() => onPick(kind === 'payment' ? { kind, id: x.id, month } : { kind, id: x.id })} />
            ))}
          </ScrollView>
        </>
      )}
    </Sheet>
  );
}
