import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Empty, Loading, SelectField } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, Field, H1, PasswordField, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { LIM_FIELDS, limitsBody, type Range } from './limits';
import { generatePassword } from './password';
import { PullRefresh } from '../../ui/PullRefresh';

const err = (e: any) => (e?.offline ? t('need_conn') : e?.message ?? '');
const fieldErrs = (e: any): Record<string, string> => (e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {});
const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };

/** System (System Admin; Admin Maintenance sees health): health, security check, settings, the President Admin, limits, Cloudflare, partner keys. Needs a connection; no personal data here. */
export function SystemScreen() {
  const app = useApp();
  const health = useResource<any>('system/health', { cache: false });
  const sec = useResource<any>('system/security', { cache: false });
  const settings = useResource<any>(app.can('system.settings') ? 'system/settings' : null, { cache: false });
  const limits = useResource<any>(app.can('system.settings') ? 'system/limits' : null, { cache: false });
  const pres = useResource<any>(app.can('system.first_admin') ? 'system/president-admin' : null, { cache: false });
  const keys = useResource<any[]>(app.can('system.api_keys') ? 'system/api-keys' : null, { cache: false });
  const h = health.data;
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }} keyboardShouldPersistTaps="handled">
      <H1>{t('sys_title')}</H1>
      <Body muted>{t('sys_note')}</Body>
      {!h ? (health.loading ? <Loading /> : <Empty text={app.online ? health.error ?? '' : t('need_conn')} />) : (
        <Card>
          <Text style={H}>{t('sys_health')}</Text>
          <Row title={t('sys_status')} trailing={<Chip text={t(h.status === 'ok' ? 'sys_ok' : 'sys_bad')} kind={h.status === 'ok' ? 'ok' : 'bad'} />} />
          <Row title={t('sys_db')} subtitle={t(h.checks.database ? 'sys_ok' : 'sys_bad')} />
          <Row title={t('sys_storage')} subtitle={t(h.checks.storage_writable ? 'sys_ok' : 'sys_bad')} />
          <Row title={t('sys_php')} subtitle={h.versions.php} />
          <Row title={t('sys_lar')} subtitle={h.versions.laravel} />
          <Row title={t('sys_env')} subtitle={h.environment} />
        </Card>
      )}
      {sec.data ? <SecurityCheck d={sec.data} /> : null}
      {settings.data ? <SettingsCard d={settings.data} onSaved={settings.reload} /> : null}
      {app.can('system.first_admin') && (pres.data || !pres.loading) ? <PresidentCard p={pres.data} loading={pres.loading} onSaved={pres.reload} /> : null}
      {limits.data ? <LimitsCard d={limits.data} onSaved={limits.reload} /> : null}
      {app.can('system.cloudflare') ? <CloudflareCard /> : null}
      {keys.data ? <KeysCard rows={keys.data} onChanged={keys.reload} /> : null}
    </ScrollView>
  );
}

function SecurityCheck({ d }: { d: any }) {
  const lim = d.limits ?? {};
  return (
    <Card>
      <Text style={H}>{t('sec_title')}</Text>
      {d.checks.map((c: { key: string; ok: boolean }) => (
        <View key={c.key}>
          <Row title={t(`sec_${c.key}`)} trailing={<Chip text={t(c.ok ? 'sec_ok' : 'sec_fix')} kind={c.ok ? 'ok' : 'bad'} />} />
          {!c.ok ? <Body muted>{t(`sech_${c.key}`)}</Body> : null}
        </View>
      ))}
      <Body muted>{t('sec_note', { i: lim.idle_minutes?.privileged, h: lim.max_hours?.privileged, m: lim.lockout?.minutes, a: lim.lockout?.attempts })}</Body>
    </Card>
  );
}

function SettingsCard({ d, onSaved }: { d: any; onSaved: () => void }) {
  const app = useApp();
  const [org, setOrg] = useState(d.org_name ?? '');
  const [cur, setCur] = useState(d.currency ?? '');
  const [msg, setMsg] = useState('');
  async function save() {
    setMsg('');
    const body: Record<string, string> = {};
    if (org.trim()) body.org_name = org.trim();
    if (cur.trim()) body.currency = cur.trim().toUpperCase();
    try { await app.engine.write('PATCH', 'system/settings', body, { online: true }); toast(t('sys_saved')); onSaved(); } catch (e) { setMsg(err(e)); }
  }
  return (
    <Card>
      <Text style={H}>{t('sys_settings')}</Text>
      <Field label={t('f_org')} value={org} onChangeText={setOrg} testID="s_org_name" />
      <Field label={t('f_cur')} value={cur} onChangeText={setCur} maxLength={3} autoCapitalize="characters" testID="s_currency" />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="saveSettings" title={t('save')} onPress={() => void save()} disabled={!app.online} />
    </Card>
  );
}

function PresidentCard({ p, loading, onSaved }: { p: { name: string; email: string; active: boolean } | null; loading: boolean; onSaved: () => void }) {
  const app = useApp();
  const nav = useNav();
  const [open, setOpen] = useState(false);
  if (loading && !p) return null;
  return (
    <Card>
      <Text style={H}>{t('pres_title')}</Text>
      {p ? (
        <>
          <Body muted>{t('pres_note')}</Body>
          <Row title={t('pres_name')} subtitle={p.name} />
          <Row title={t('pres_email')} subtitle={p.email} trailing={<Chip text={t(p.active ? 'pres_on' : 'pres_off')} kind={p.active ? 'ok' : 'bad'} />} />
          <Button testID="chgPres" title={t('pres_change')} onPress={() => setOpen(true)} disabled={!app.online} />
        </>
      ) : <><Body muted>{t('pres_none')}</Body><Button kind="ghost" title={t('pres_goto')} onPress={() => nav.push({ name: 'setup' })} /></>}
      {open && p ? <PresidentSheet p={p} onClose={() => setOpen(false)} onDone={() => { setOpen(false); toast(t('pres_saved')); onSaved(); }} /> : null}
    </Card>
  );
}

function PresidentSheet({ p, onClose, onDone }: { p: { name: string; email: string }; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [f, setF] = useState({ name: p.name, email: p.email, password: '', confirm: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function go() {
    setErrs({}); setMsg('');
    if (!f.confirm) { setErrs({ admin_password: t('required') }); return; }
    const body: Record<string, string> = { admin_password: f.confirm };
    if (f.name.trim() && f.name.trim() !== p.name) body.name = f.name.trim();
    if (f.email.trim() && f.email.trim() !== p.email) body.email = f.email.trim();
    if (f.password.trim()) body.password = f.password.trim();
    try { await app.engine.write('PATCH', 'system/president-admin', body, { online: true }); onDone(); } catch (e: any) { setErrs(fieldErrs(e)); setMsg(err(e)); }
  }
  return (
    <Sheet visible title={t('pres_change')} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
        <Field label={t('pres_name')} value={f.name} onChangeText={set('name')} error={errs.name} />
        <Field label={t('pres_email')} value={f.email} onChangeText={set('email')} error={errs.email} autoCapitalize="none" keyboardType="email-address" />
        <Field label={t('pres_pass')} value={f.password} onChangeText={set('password')} error={errs.password} autoCapitalize="none" autoCorrect={false} />
        <Button kind="ghost" title={t('pres_gen')} onPress={() => set('password')(generatePassword())} />
        <Body muted>{t('pres_hint')}</Body>
        <PasswordField label={t('pres_confirm')} value={f.confirm} onChangeText={set('confirm')} error={errs.admin_password} testID="pr_confirm" />
        {msg ? <Banner kind="bad" text={msg} /> : null}
      </ScrollView>
      <Button testID="presGo" title={t('save')} onPress={() => void go()} disabled={!app.online} />
    </Sheet>
  );
}

function LimitsCard({ d, onSaved }: { d: { values: Record<string, number>; ranges: Record<string, Range> }; onSaved: () => void }) {
  const app = useApp();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(Object.entries(d.values).map(([k, x]) => [k, String(x)])));
  const [pw, setPw] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  async function save() {
    setErrs({}); setMsg('');
    if (!pw) { setErrs({ admin_password: t('required') }); return; }
    const r = limitsBody(v, d.ranges);
    if ('bad' in r) { const g = d.ranges[r.bad]; setErrs({ [r.bad]: t('lim_range', { min: g.min, max: g.max, d: g.default }) }); return; }
    try { await app.engine.write('PATCH', 'system/limits', { ...r.body, admin_password: pw }, { online: true }); toast(t('lim_saved')); setPw(''); onSaved(); }
    catch (e: any) { setErrs(fieldErrs(e)); setMsg(Object.keys(fieldErrs(e)).length ? '' : err(e)); }
  }
  return (
    <Card>
      <Text style={H}>{t('lim_title')}</Text>
      <Body muted>{t('lim_note')}</Body>
      {LIM_FIELDS.map(([k, label, hint]) => {
        const g = d.ranges[k];
        return (
          <View key={k}>
            <Field label={t(label)} value={v[k] ?? ''} onChangeText={(x) => setV((p) => ({ ...p, [k]: x.replace(/\D/g, '') }))} keyboardType="number-pad" error={errs[k]} testID={`lm_${k}`} />
            {errs[k] ? null : <Text style={{ color: color.muted, fontSize: 12, marginTop: -8, marginBottom: 8 }}>{hint ? `${t(hint)} ` : ''}{g ? t('lim_range', { min: g.min, max: g.max, d: g.default }) : ''}</Text>}
          </View>
        );
      })}
      <PasswordField label={t('lim_pw')} value={pw} onChangeText={setPw} error={errs.admin_password} testID="lm_pw" />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="saveLimits" title={t('lim_save')} onPress={() => void save()} disabled={!app.online} />
    </Card>
  );
}

const LEVELS = ['off', 'essentially_off', 'low', 'medium', 'high', 'under_attack'];

/** The website's Cloudflare protections, switched from here. The token is stored encrypted on the server and never shown again. */
function CloudflareCard() {
  const app = useApp();
  const r = useResource<any>('system/cloudflare', { cache: false });
  const [token, setToken] = useState('');
  const [zone, setZone] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const s = r.data;
  const write = async (method: string, path: string, body: unknown, done = 'cf_saved') => {
    try { await app.engine.write(method, path, body, { online: true }); toast(t(done)); r.reload(); } catch (e) { toast(err(e)); r.reload(); }
  };
  async function connect() {
    setMsg('');
    if (!token.trim() || !pw) { setMsg(t('required')); return; }
    try { await app.engine.write('POST', 'system/cloudflare', { api_token: token.trim(), admin_password: pw, ...(zone.trim() ? { zone_id: zone.trim() } : {}) }, { online: true }); toast(t('cf_saved')); setToken(''); setPw(''); r.reload(); }
    catch (e) { setMsg(err(e)); }
  }
  function disconnect() { Alert.alert(t('cf_disc_q'), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('cf_disc'), style: 'destructive', onPress: () => void write('DELETE', 'system/cloudflare', undefined, 'cf_disc_done') }]); }
  return (
    <Card>
      <Text style={H}>{t('cf_title')}</Text>
      {!s ? (r.loading ? <Loading text={t('cf_load')} /> : <Banner kind="bad" text={r.error ?? t('cf_fail')} />) : !s.connected ? (
        <>
          <Body muted>{t('cf_note')}</Body>
          <Body muted>{t('cf_steps')}</Body>
          <PasswordField label={t('cf_token')} value={token} onChangeText={setToken} testID="cf_token" />
          <Field label={t('cf_zone')} value={zone} onChangeText={setZone} autoCapitalize="none" autoCorrect={false} />
          <PasswordField label={t('cf_pw')} value={pw} onChangeText={setPw} testID="cf_pw" />
          {msg ? <Banner kind="bad" text={msg} /> : null}
          <Button testID="cfConnect" title={t('cf_connect')} onPress={() => void connect()} disabled={!app.online} />
        </>
      ) : (
        <>
          <Body muted>{t('cf_note')}</Body>
          <Row title={t('cf_zone_l')} subtitle={s.zone?.name ?? ''} trailing={s.zone ? <Chip text={t(s.zone.paused ? 'cf_paused' : 'cf_active')} kind={s.zone.paused ? 'bad' : 'ok'} /> : undefined} />
          {s.zone ? <Toggle label={t('cf_on')} note={t('cf_on_note')} err={s.errors?.zone} value={!s.zone.paused} onChange={(on) => void write('PATCH', 'system/cloudflare', { paused: !on })} testID="cf-paused" /> : null}
          {s.security_level ? <SelectField label={t('cf_level')} value={s.security_level} options={LEVELS.map((l) => ({ value: l, label: t(`cf_l_${l}`) }))} onChange={(v) => void write('PATCH', 'system/cloudflare', { security_level: v })} /> : null}
          {s.bot_fight !== null && s.bot_fight !== undefined ? <Toggle label={t('cf_bot')} note={t('cf_bot_note')} err={s.errors?.bot_fight} value={!!s.bot_fight} onChange={(on) => void write('PATCH', 'system/cloudflare', { bot_fight: on })} testID="cf-bot" /> : null}
          {s.leaked !== null && s.leaked !== undefined ? <Toggle label={t('cf_leak')} note={t('cf_leak_note')} err={s.errors?.leaked} value={!!s.leaked} onChange={(on) => void write('PATCH', 'system/cloudflare', { leaked: on })} testID="cf-leaked" /> : null}
          <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.md }}>{t('cf_rules')}</Text>
          <Body muted>{t('cf_rules_note')}</Body>
          {(s.rules ?? []).length === 0 ? <Body muted>{t('cf_no_rules')}</Body> : s.rules.map((x: any) => (
            <Toggle key={x.id} label={x.name || x.id} note={`${t(x.kind === 'rate' ? 'cf_rate' : 'cf_custom')} · ${x.action}`} value={!!x.enabled} onChange={(on) => void write('PATCH', `system/cloudflare/rules/${x.id}`, { enabled: on, phase: x.phase })} testID={`cf-rule-${x.id}`} />
          ))}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}><Button kind="ghost" title={t('cf_refresh')} onPress={r.reload} /></View>
            <View style={{ flex: 1 }}><Button testID="cfDisc" kind="ghost" title={t('cf_disc')} onPress={disconnect} /></View>
          </View>
        </>
      )}
    </Card>
  );
}

function Toggle({ label, note, err: e, value, onChange, testID }: { label: string; note?: string; err?: string; value: boolean; onChange: (on: boolean) => void; testID?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: 6 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '600', color: color.ink }}>{label}</Text>
        {note ? <Text style={{ color: color.muted, fontSize: 13 }}>{note}</Text> : null}
        {e ? <Text style={{ color: color.danger, fontSize: 12 }}>{t('cf_no_read')}: {e}</Text> : null}
      </View>
      <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: color.lime }} />
    </View>
  );
}

function KeysCard({ rows, onChanged }: { rows: any[]; onChanged: () => void }) {
  const app = useApp();
  const [add, setAdd] = useState(false);
  const [name, setName] = useState('');
  const [err2, setErr2] = useState('');
  const [made, setMade] = useState<string | null>(null);
  async function create() {
    setErr2('');
    if (!name.trim()) { setErr2(t('required')); return; }
    try { const r = await app.engine.write('POST', 'system/api-keys', { name: name.trim() }, { online: true }); setMade(r.data.key); setName(''); onChanged(); }
    catch (e) { setErr2(err(e)); }
  }
  return (
    <Card>
      <Text style={H}>{t('sys_keys')}</Text>
      <Body muted>{t('sys_keys_note')}</Body>
      {rows.length === 0 ? <Body muted>{t('no_keys')}</Body> : rows.map((k) => (
        <Row key={k.id} title={k.name} subtitle={`${k.prefix}… · ${t('expires')} ${(k.expires_at ?? '').slice(0, 10)}`}
          trailing={k.active ? <Button testID={`revoke-${k.id}`} kind="ghost" title={t('revoke_key')} onPress={() => { app.engine.write('DELETE', `system/api-keys/${k.id}`, undefined, { online: true }).then(() => { toast(t('revoked')); onChanged(); }, (e) => toast(err(e))); }} /> : <Chip text={t('revoked')} />} />
      ))}
      <Button testID="addKey" title={`+ ${t('add_key')}`} onPress={() => { setAdd(true); setMade(null); }} disabled={!app.online} />
      {add ? (
        <Sheet visible title={t('add_key')} onClose={() => setAdd(false)}>
          {made ? (
            <>
              <Body>{t('key_made')}</Body>
              <Text selectable testID="newKey" style={{ fontFamily: 'monospace', backgroundColor: color.fill, padding: space.md, borderRadius: 12, color: color.ink }}>{made}</Text>
              <Button testID="copyKey" title={t('copy')} onPress={() => { void Clipboard.setStringAsync(made).then(() => toast(t('copied'))); }} />
              <Button kind="ghost" title="OK" onPress={() => { setAdd(false); setMade(null); }} />
            </>
          ) : (
            <>
              <Field label={t('f_kname')} value={name} onChangeText={setName} error={err2} testID="k_name" />
              <Button testID="keyGo" title={t('add_key')} onPress={() => void create()} />
            </>
          )}
        </Sheet>
      ) : null}
    </Card>
  );
}
