import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { getLang, locale, t } from '../../i18n';
import { Loading, PillRow, SearchBar, SelectField } from '../../ui/extra';
import { Banner, Body, Button, Chip, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { blockBody, countryName, device, flag, num } from './security';

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString(locale()) : '');

/** One refused / signed-in / blocked request. The address opens its details. */
export function EventRow({ e, onIp }: { e: any; onIp: (ip: string) => void }) {
  const bad = e.kind !== 'login';
  return <Row title={`${e.method} ${e.path}`} subtitle={`${e.ip}${e.country ? ` ${flag(e.country)}` : ''} · ${when(e.at)} · ${e.status}${e.user_agent ? ` · ${device(e.user_agent)}` : ''}`} trailing={<Chip text={t(`k_ev_${e.kind}`)} kind={bad ? 'bad' : 'ok'} />} onPress={() => onIp(e.ip)} />;
}

/** Everything about one address, and Block / Unblock. */
export function AddressSheet({ ip, onClose, onBlock, onChanged }: { ip: string; onClose: () => void; onBlock: (ip: string) => void; onChanged: () => void }) {
  const app = useApp();
  const lang = getLang();
  const [a, setA] = useState<any>(null);
  const [err, setErr] = useState('');
  const { engine } = app;
  useEffect(() => {
    let live = true;
    engine.get<any>(`system/traffic/address?ip=${encodeURIComponent(ip)}`, { cache: false }).then((r) => { if (live) setA(r.data); }, (e) => { if (live) setErr(e?.offline ? t('need_conn') : e?.message ?? ''); });
    return () => { live = false; };
  }, [engine, ip]);
  async function unblock() {
    try { const r = await app.engine.write('DELETE', `system/traffic/blocks/${a.block.id}`, undefined, { online: true }); toast(r.data?.warning || t('sc_unblocked_ok')); onChanged(); onClose(); }
    catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={ip} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 520 }}>
        {!a ? (err ? <Banner kind="bad" text={err} /> : <Loading />) : (
          <View style={{ gap: 4 }}>
            {a.is_me ? <Banner text={t('sc_is_me')} /> : null}
            {a.cloudflare ? <Banner kind="bad" text={t('sc_cf_addr')} /> : null}
            {a.accounts_7d ? <Banner kind="bad" text={t('sc_accounts', { n: a.accounts_7d })} /> : null}
            <Row title={t('sc_by_country')} subtitle={a.countries.length ? a.countries.map((c: string) => `${flag(c)} ${countryName(c, lang, t('sc_unknown'))}`).join(', ') : t('sc_unknown')} />
            <Row title={t('sc_first')} subtitle={when(a.first_at)} />
            <Row title={t('sc_lastseen')} subtitle={when(a.last_at)} />
            <Row title={t('sc_requests')} subtitle={num(a.requests, lang)} />
            <Row title={t('sc_signins')} subtitle={num(a.signins, lang)} />
            <Row title={t('sc_failed')} subtitle={num(a.failed, lang)} />
            <Row title={t('sc_blocked')} subtitle={num(a.blocked_requests, lang)} />
            <Row title={t('sc_throttled')} subtitle={num(a.throttled, lang)} />
            {a.devices.length ? <><Text style={{ fontWeight: '700', color: color.ink, marginTop: space.sm }}>{t('sc_devices')}</Text>{a.devices.map((u: string) => <Text key={u} style={{ color: color.text }}>{device(u)}</Text>)}</> : null}
            {a.events.length ? <><Text style={{ fontWeight: '700', color: color.ink, marginTop: space.sm }}>{t('sc_recent')}</Text>{a.events.map((e: any) => <EventRow key={e.id} e={e} onIp={() => undefined} />)}</> : null}
          </View>
        )}
      </ScrollView>
      {a?.block?.active ? <Button testID="addrUnblock" title={t('sc_unblock')} onPress={() => void unblock()} /> : a && !a.is_me && !a.cloudflare ? <Button testID="addrBlock" title={t('sc_block_btn')} onPress={() => onBlock(a.ip)} /> : null}
    </Sheet>
  );
}

/** Block by hand: address, reason, for how long. A warning (an address many accounts use) asks to confirm. */
export function BlockSheet({ ip, cloudflare, onClose, onDone }: { ip: string; cloudflare: boolean; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [f, setF] = useState({ ip, reason: '', days: '' });
  const [warn, setWarn] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [errs, setErrs] = useState<{ ip?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  async function go() {
    setErrs({});
    setBusy(true);
    try { await app.engine.write('POST', 'system/traffic/blocks', blockBody(f.ip, f.reason, f.days, pending === f.ip.trim()), { online: true }); onDone(); }
    catch (e: any) {
      setBusy(false);
      if (e?.code === 'IP_IN_USE') { setPending(f.ip.trim()); setWarn(e.message); return; }
      if (e?.errors?.ip) { setErrs({ ip: e.code === 'OWN_ADDRESS' || e.code === 'CLOUDFLARE_ADDRESS' ? e.message : e.errors.ip[0] }); return; }
      setErrs({ form: e?.offline ? t('need_conn') : e?.message ?? '' });
    }
  }
  const days = [['1', 'sc_d1'], ['7', 'sc_d7'], ['30', 'sc_d30'], ['90', 'sc_d90'], ['', 'sc_dforever']];
  return (
    <Sheet visible title={t('sc_block_btn')} onClose={onClose}>
      <Field label={t('sc_ip')} value={f.ip} onChangeText={(v) => setF((p) => ({ ...p, ip: v }))} error={errs.ip} autoCapitalize="none" autoCorrect={false} placeholder="203.0.113.7" testID="sc_f_ip" />
      <Field label={t('sc_reason')} value={f.reason} onChangeText={(v) => setF((p) => ({ ...p, reason: v }))} maxLength={200} testID="sc_f_reason" />
      <SelectField label={t('sc_for')} value={f.days} options={days.map(([v, k]) => ({ value: v, label: t(k) }))} onChange={(v) => setF((p) => ({ ...p, days: v }))} />
      {cloudflare ? <Body muted>{t('sc_cf_also')}</Body> : null}
      {warn ? <Banner kind="bad" text={warn} /> : null}
      {errs.form ? <Banner kind="bad" text={errs.form} /> : null}
      <Button testID="blockGo" title={t(pending ? 'sc_block_any' : 'sc_block_go')} onPress={() => void go()} busy={busy} disabled={!app.online} />
    </Sheet>
  );
}

/** Every address of the range, searchable (by address or country), paged. */
export function AllAddresses({ range, myIp, onClose, onPick }: { range: string; myIp?: string; onClose: () => void; onPick: (ip: string) => void }) {
  const app = useApp();
  const lang = getLang();
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const { engine } = app;
  useEffect(() => { const id = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(id); }, [typed]);
  const load = async (p: number, append: boolean) => {
    try { const r = await engine.get<any[]>(`system/traffic/visitors?range=${range}&page=${p}${q ? `&q=${encodeURIComponent(q)}` : ''}`, { cache: false }); setRows((cur) => (append ? cur.concat(r.data) : r.data)); setPage(p); setLast(r.meta?.last_page ?? 1); setState('ok'); }
    catch { setState('error'); }
  };
  useEffect(() => { let live = true; setTimeout(() => { if (live) void load(1, false); }, 0); return () => { live = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, range]);
  return (
    <Sheet visible title={t('sc_all')} onClose={onClose}>
      <SearchBar value={typed} onChange={setTyped} placeholder="203.0.113 · PH" />
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 440 }}>
        {state === 'loading' && !rows.length ? <Loading /> : rows.length === 0 ? <Body muted>{t('none')}</Body> : rows.map((v) => (
          <Row key={v.ip} title={`${v.ip}${v.ip === myIp ? ` (${t('sc_you')})` : ''}${v.is_blocked ? ` · ${t('sc_is_blocked')}` : ''}`} subtitle={`${countryName(v.country, lang, t('sc_unknown'))} · ${t('sc_req_n', { n: num(v.requests, lang) })}${v.failed ? ` · ${num(v.failed, lang)} ${t('sc_failed').toLowerCase()}` : ''} · ${t('sc_last', { d: when(v.last_at) })}`} onPress={() => onPick(v.ip)} />
        ))}
        {page < last ? <Button kind="ghost" title={t('sc_more')} onPress={() => void load(page + 1, true)} /> : null}
      </ScrollView>
    </Sheet>
  );
}

const KINDS = ['', 'blocked', 'login', 'login_failed', 'login_locked', 'throttled', 'denied', 'not_found'];
/** Every event of the range, by kind, paged. */
export function AllEvents({ range, onClose, onIp }: { range: string; onClose: () => void; onIp: (ip: string) => void }) {
  const app = useApp();
  const [kind, setKind] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const { engine } = app;
  const load = async (p: number, append: boolean) => {
    try { const r = await engine.get<any[]>(`system/traffic/events?range=${range}&page=${p}${kind ? `&kind=${kind}` : ''}`, { cache: false }); setRows((cur) => (append ? cur.concat(r.data) : r.data)); setPage(p); setLast(r.meta?.last_page ?? 1); setState('ok'); }
    catch { setState('error'); }
  };
  useEffect(() => { let live = true; setTimeout(() => { if (live) void load(1, false); }, 0); return () => { live = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, range]);
  return (
    <Sheet visible title={t('sc_all_ev')} onClose={onClose}>
      <PillRow items={KINDS.map((k) => ({ k, label: k ? t(`k_ev_${k}`) : t('sc_ev_all') }))} value={kind} onChange={(k) => { setState('loading'); setRows([]); setKind(k); }} />
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 440 }}>
        {state === 'loading' && !rows.length ? <Loading /> : rows.length === 0 ? <Body muted>{t('none')}</Body> : rows.map((e) => <EventRow key={e.id} e={e} onIp={onIp} />)}
        {page < last ? <Button kind="ghost" title={t('sc_more')} onPress={() => void load(page + 1, true)} /> : null}
      </ScrollView>
    </Sheet>
  );
}
