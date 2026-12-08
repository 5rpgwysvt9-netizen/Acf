import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { personName, t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { Banner, Body, Button, Field, Row, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { cleanOrphanNumber, cleanTeacherNumber } from './number';

interface Item { id: number; name_en?: string | null; name_ar?: string | null; ref?: string | null; external_no?: string | null }

/**
 * Orphans without a number (the raqm from the import) and orphans that share one. The number is locked once it is set, so each row asks for digits only
 * and saves it once (the server answers 409 LOCKED when it is already set). Needs a connection.
 */
const KINDS = {
  orphans: { list: 'children/numbers', save: (id: number) => `children/${id}/number`, title: 'num_missing_title', note: 'num_missing_note', none: 'num_none', bad: 'num_digits', saved: 'num_saved', sameT: 'num_same', sameN: 'num_same_note' },
  teachers: { list: 'edu/teachers/numbers', save: (id: number) => `edu/teachers/${id}/number`, title: 'tn_title', note: 'tn_note', none: 'tn_none', bad: 'tn_bad', saved: 'tn_saved', sameT: 'tn_same_t', sameN: 'tn_same_n' },
};

export function NumbersSheet({ onClose, onSaved, kind = 'orphans' }: { onClose: () => void; onSaved: () => void; kind?: keyof typeof KINDS }) {
  const K = KINDS[kind];
  const app = useApp();
  const [data, setData] = useState<{ missing: Item[]; same: Item[] } | null>(null);
  const [err, setErr] = useState('');
  const [val, setVal] = useState<Record<number, string>>({});
  const [bad, setBad] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const load = React.useCallback(async () => {
    try { const r = await app.engine.get<{ missing: Item[]; same: Item[] }>(K.list, { cache: false }); setData({ missing: r.data?.missing ?? [], same: r.data?.same ?? [] }); setErr(''); }
    catch (e: any) { setErr(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }, [app.engine, K.list]);
  useEffect(() => { void load(); }, [load]);

  async function save(it: Item) {
    const n = kind === 'teachers' ? cleanTeacherNumber(val[it.id] ?? '') : cleanOrphanNumber(val[it.id] ?? '');
    if (!n) { setBad((b) => ({ ...b, [it.id]: t(K.bad) })); return; }
    setBad((b) => ({ ...b, [it.id]: '' })); setBusy(it.id);
    try {
      await app.engine.write('PATCH', K.save(it.id), { number: n }, { online: true });
      toast(t(K.saved)); onSaved(); await load();
    } catch (e: any) {
      setBad((b) => ({ ...b, [it.id]: e?.offline ? t('need_conn') : e?.errors?.number?.[0] ?? e?.message ?? '' }));
    } finally { setBusy(null); }
  }
  return (
    <Sheet visible title={t(K.title)} onClose={onClose}>
      <Body muted>{t(K.note)}</Body>
      {err ? <Banner kind="bad" text={err} /> : null}
      {!data && !err ? <Loading /> : null}
      {data && data.missing.length === 0 ? <Body muted>{t(K.none)}</Body> : null}
      {data?.missing.map((it) => (
        <View key={it.id} style={{ gap: space.xs, marginTop: space.md }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{personName(it)}</Text>
          <Field testID={`num-${it.id}`} label={t('num_field')} value={val[it.id] ?? ''} onChangeText={(v) => setVal((x) => ({ ...x, [it.id]: v }))} keyboardType="number-pad" error={bad[it.id]} />
          <Button testID={`numSave-${it.id}`} title={t('save')} onPress={() => void save(it)} busy={busy === it.id} />
        </View>
      ))}
      {data && data.same.length ? (
        <View style={{ marginTop: space.xl, gap: 4 }}>
          <Text style={{ fontWeight: '700', color: color.ink, fontSize: 17 }}>{t(K.sameT)}</Text>
          <Body muted>{t(K.sameN)}</Body>
          {data.same.map((it) => <Row key={it.id} title={personName(it)} subtitle={it.ref ?? it.external_no ?? ''} />)}
        </View>
      ) : null}
    </Sheet>
  );
}
