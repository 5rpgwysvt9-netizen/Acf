import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { personName, t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { Banner, Body, Button, Field, Row, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { cleanOrphanNumber } from './number';

interface Item { id: number; name_en?: string | null; name_ar?: string | null; ref?: string | null; external_no?: string | null }

/**
 * Orphans without a number (the raqm from the import) and orphans that share one. The number is locked once it is set, so each row asks for digits only
 * and saves it once (the server answers 409 LOCKED when it is already set). Needs a connection.
 */
export function NumbersSheet({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [data, setData] = useState<{ missing: Item[]; same: Item[] } | null>(null);
  const [err, setErr] = useState('');
  const [val, setVal] = useState<Record<number, string>>({});
  const [bad, setBad] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const load = React.useCallback(async () => {
    try { const r = await app.engine.get<{ missing: Item[]; same: Item[] }>('children/numbers', { cache: false }); setData({ missing: r.data?.missing ?? [], same: r.data?.same ?? [] }); setErr(''); }
    catch (e: any) { setErr(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }, [app.engine]);
  useEffect(() => { void load(); }, [load]);

  async function save(it: Item) {
    const n = cleanOrphanNumber(val[it.id] ?? '');
    if (!n) { setBad((b) => ({ ...b, [it.id]: t('num_digits') })); return; }
    setBad((b) => ({ ...b, [it.id]: '' })); setBusy(it.id);
    try {
      await app.engine.write('PATCH', `children/${it.id}/number`, { number: n }, { online: true });
      toast(t('num_saved')); onSaved(); await load();
    } catch (e: any) {
      setBad((b) => ({ ...b, [it.id]: e?.offline ? t('need_conn') : e?.errors?.number?.[0] ?? e?.message ?? '' }));
    } finally { setBusy(null); }
  }
  return (
    <Sheet visible title={t('num_missing_title')} onClose={onClose}>
      <Body muted>{t('num_missing_note')}</Body>
      {err ? <Banner kind="bad" text={err} /> : null}
      {!data && !err ? <Loading /> : null}
      {data && data.missing.length === 0 ? <Body muted>{t('num_none')}</Body> : null}
      {data?.missing.map((it) => (
        <View key={it.id} style={{ gap: space.xs, marginTop: space.md }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{personName(it)}</Text>
          <Field testID={`num-${it.id}`} label={t('num_field')} value={val[it.id] ?? ''} onChangeText={(v) => setVal((x) => ({ ...x, [it.id]: v }))} keyboardType="number-pad" error={bad[it.id]} />
          <Button testID={`numSave-${it.id}`} title={t('save')} onPress={() => void save(it)} busy={busy === it.id} />
        </View>
      ))}
      {data && data.same.length ? (
        <View style={{ marginTop: space.xl, gap: 4 }}>
          <Text style={{ fontWeight: '700', color: color.ink, fontSize: 17 }}>{t('num_same')}</Text>
          <Body muted>{t('num_same_note')}</Body>
          {data.same.map((it) => <Row key={it.id} title={personName(it)} subtitle={it.ref ?? it.external_no ?? ''} />)}
        </View>
      ) : null}
    </Sheet>
  );
}
