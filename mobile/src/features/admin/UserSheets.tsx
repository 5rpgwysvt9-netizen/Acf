import React, { useEffect, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { SelectField } from '../../ui/extra';
import { Banner, Body, Button, Field, PasswordField, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { generatePassword } from './password';
import { addBody, DEPTS, editBody, ROLES, validEmail, type Catalog, type UserRow } from './users';

const roleOpts = (withUser: boolean) => [...ROLES, ...(withUser ? ['user'] : [])].map((r) => ({ value: r, label: t(`role_${r}`) }));
const deptOpts = DEPTS.map((d) => ({ value: d, label: t(`dept_${d}`) }));
const permLabel = (k: string) => t(`p_${k.replace('.', '_')}`);

function useCatalog(enabled: boolean): Catalog | null {
  const app = useApp();
  const [cat, setCat] = useState<Catalog | null>(null);
  const { engine } = app;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    engine.get<Catalog>('users/access-catalog', { cache: false }).then((r) => { if (live) setCat(r.data); }, () => undefined);
    return () => { live = false; };
  }, [engine, enabled]);
  return cat;
}

/** "What this account can open": ticks start from the department's usual access (President only, staff accounts). */
function AccessTicks({ cat, ticked, onChange, onReset }: { cat: Catalog; ticked: string[]; onChange: (k: string, on: boolean) => void; onReset: () => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: '700', color: color.ink }}>{t('acc_title')}</Text>
      <Body muted>{t('acc_note')}</Body>
      {cat.groups.map((g) => (
        <View key={g.key} style={{ marginTop: space.sm }}>
          <Text style={{ fontWeight: '600', color: color.ink }}>{t(`acc_g_${g.key}`)}</Text>
          {g.permissions.map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ flex: 1, color: color.text }}>{permLabel(k)}</Text>
              <Switch accessibilityLabel={permLabel(k)} value={ticked.includes(k)} onValueChange={(on) => onChange(k, on)} trackColor={{ true: color.lime }} />
            </View>
          ))}
        </View>
      ))}
      <Button kind="ghost" title={t('acc_reset')} onPress={onReset} />
    </View>
  );
}

/** Add an office user: who, role and department, access (President only), password and your own password to confirm. Needs a connection. */
export function AddUserSheet({ preset, onClose, onDone }: { preset?: { role?: string; dept?: string }; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const pres = app.user?.role === 'president_admin';
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: '', email: '', username: '', role: preset?.role && (ROLES as readonly string[]).includes(preset.role) ? preset.role : 'staff', department: preset?.dept && (DEPTS as readonly string[]).includes(preset.dept) ? preset.dept : 'aytam', password: '', confirm: '' });
  const [access, setAccess] = useState<string[] | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const cat = useCatalog(pres && f.role === 'staff');
  const set = (k: keyof typeof f) => (v: string) => { setF((p) => ({ ...p, [k]: v })); if (errs[k]) setErrs((e) => { const n = { ...e }; delete n[k]; return n; }); };
  const showAccess = pres && f.role === 'staff';
  const steps = ['wz_who', 'wz_role', ...(showAccess ? ['wz_access'] : []), 'wz_signin'];
  const cur = steps[step];
  const ticked = access ?? cat?.defaults[f.department] ?? [];

  function next() {
    if (cur === 'wz_who') {
      const e: Record<string, string> = {};
      if (!f.name.trim()) e.name = t('required');
      if (!validEmail(f.email)) e.email = t('wz_bad_email');
      if (Object.keys(e).length) { setErrs(e); return; }
    }
    setStep(step + 1);
  }
  async function create() {
    setErrs({}); setMsg('');
    if (!f.password) { setErrs({ password: t('wz_need_pass') }); return; }
    if (!f.confirm) { setErrs({ confirm_password: t('wz_need_confirm') }); return; }
    setBusy(true);
    try {
      await app.engine.write('POST', 'users', addBody({ ...f, access: showAccess && access ? access : null }), { online: true });
      toast(t('user_added')); onDone();
    } catch (e: any) {
      setBusy(false);
      const m = e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {};
      setErrs(m); setMsg(e?.offline ? t('need_conn') : e?.message ?? '');
      const at = m.name || m.email || m.username ? 0 : m.role || m.department_key ? 1 : -1; if (at >= 0) setStep(at);
    }
  }
  return (
    <Sheet visible title={t('add_user')} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: color.muted }}>{step + 1} / {steps.length} · {t(cur)}</Text>
        {cur === 'wz_who' ? (
          <>
            <Field label={t('f_uname')} value={f.name} onChangeText={set('name')} error={errs.name} testID="u_name" />
            <Field label={t('f_uemail')} value={f.email} onChangeText={set('email')} error={errs.email} keyboardType="email-address" autoCapitalize="none" testID="u_email" />
            <Field label={t('f_uuser')} value={f.username} onChangeText={set('username')} error={errs.username} autoCapitalize="none" autoCorrect={false} />
            <Body muted>{t('f_uuser_hint')}</Body>
          </>
        ) : null}
        {cur === 'wz_role' ? (
          <>
            <SelectField label={t('f_urole')} value={f.role} options={roleOpts(false)} onChange={set('role')} error={errs.role} />
            {f.role === 'staff' ? <SelectField label={t('f_udept')} value={f.department} options={deptOpts} onChange={(v) => { set('department')(v); setAccess(null); }} error={errs.department_key} /> : null}
          </>
        ) : null}
        {cur === 'wz_access' && cat ? (
          <AccessTicks cat={cat} ticked={ticked} onChange={(k, on) => setAccess((ticked.includes(k) ? ticked : [...ticked]).filter((x) => x !== k).concat(on ? [k] : []))} onReset={() => setAccess(null)} />
        ) : null}
        {cur === 'wz_signin' ? (
          <>
            <Row title={t('f_uname')} subtitle={f.name} />
            <Row title={t('f_uemail')} subtitle={f.email} />
            <Row title={t('f_urole')} subtitle={t(`role_${f.role}`)} />
            {f.role === 'staff' ? <Row title={t('f_udept')} subtitle={t(`dept_${f.department}`)} /> : null}
            {showAccess ? <Row title={t('acc_title')} subtitle={t('wz_features', { n: ticked.length })} /> : null}
            <Field label={t('f_upass')} value={f.password} onChangeText={set('password')} error={errs.password} autoCapitalize="none" autoCorrect={false} testID="u_password" />
            <Button kind="ghost" title={t('gen_pass')} onPress={() => set('password')(generatePassword())} />
            <Body muted>{t('pass_hint')}</Body>
            <PasswordField label={t('u_confirm')} value={f.confirm} onChangeText={set('confirm')} error={errs.confirm_password} testID="u_confirm" />
            <Body muted>{t('u_confirm_hint')}</Body>
          </>
        ) : null}
        {msg ? <Banner kind="bad" text={msg} /> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={step === 0 ? t('cancel') : t('p_back')} onPress={() => (step === 0 ? onClose() : setStep(step - 1))} /></View>
        <View style={{ flex: 1 }}>{step < steps.length - 1 ? <Button testID="next" title={t('wz_next')} onPress={next} /> : <Button testID="createUser" title={t('wz_create_user')} onPress={create} busy={busy} disabled={!app.online} />}</View>
      </View>
    </Sheet>
  );
}

/** Edit one account: username, role, department, what it can open, switched on/off; reset password; end all sessions. Your own password confirms. */
export function EditUserSheet({ u, onClose, onDone }: { u: UserRow; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const self = app.user?.id === u.id;
  const pres = app.user?.role === 'president_admin';
  const fixedRole = self || u.role === 'user';
  const [f, setF] = useState({ role: u.role, username: u.username ?? '', department: u.department ?? 'aytam', active: !!u.active, confirm: '' });
  const [access, setAccess] = useState<string[] | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [pwSheet, setPwSheet] = useState(false);
  const cat = useCatalog(pres && f.role === 'staff');
  const ticked = access ?? u.access ?? [];
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((p) => ({ ...p, [k]: v as never }));

  async function save() {
    setErrs({}); setMsg('');
    const body = editBody(u, { ...f, access: ticked, accessTouched: access !== null }, self);
    if (!body) { onClose(); return; }
    if (!f.confirm) { setErrs({ confirm_password: t('wz_need_confirm') }); return; }
    setBusy(true);
    try { await app.engine.write('PATCH', `users/${u.id}`, body, { online: true }); toast(t('user_saved')); onDone(); }
    catch (e: any) { setBusy(false); const m = e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {}; setErrs(m); setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  async function endSessions() {
    try { await app.engine.write('POST', `users/${u.id}/revoke-tokens`, {}, { online: true }); toast(t('sessions_ended')); onClose(); }
    catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('edit_user')} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{u.name}</Text>
        <Text style={{ color: color.muted, marginBottom: space.sm }}>{u.email}</Text>
        <Field label={t('f_uuser')} value={f.username} onChangeText={set('username') as (v: string) => void} error={errs.username} autoCapitalize="none" autoCorrect={false} testID="e_username" />
        <SelectField label={t('f_urole')} value={f.role} options={roleOpts(u.role === 'user')} onChange={fixedRole ? () => undefined : (set('role') as (v: string) => void)} error={errs.role} />
        {f.role === 'staff' ? <SelectField label={t('f_udept')} value={f.department} options={deptOpts} onChange={(v) => { set('department')(v); }} error={errs.department_key} /> : null}
        {pres && f.role === 'staff' && cat ? <AccessTicks cat={cat} ticked={ticked} onChange={(k, on) => setAccess(ticked.filter((x) => x !== k).concat(on ? [k] : []))} onReset={() => setAccess(cat.defaults[f.department] ?? [])} /> : null}
        {!self ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: space.sm }}>
            <Text style={{ fontWeight: '600', color: color.ink }}>{t('f_uactive')}</Text>
            <Switch testID="e_active" accessibilityLabel={t('f_uactive')} value={f.active} onValueChange={(v) => set('active')(v)} trackColor={{ true: color.lime }} />
          </View>
        ) : null}
        <PasswordField label={t('u_confirm')} value={f.confirm} onChangeText={set('confirm') as (v: string) => void} error={errs.confirm_password} testID="e_confirm" />
        <Body muted>{t('u_confirm_hint')}</Body>
        {msg ? <Banner kind="bad" text={msg} /> : null}
      </ScrollView>
      <Button testID="saveUser" title={t('save_changes')} onPress={save} busy={busy} disabled={!app.online} />
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <View style={{ flex: 1 }}><Button testID="resetPass" kind="ghost" title={t('reset_pass')} onPress={() => setPwSheet(true)} /></View>
        <View style={{ flex: 1 }}><Button testID="endSessions" kind="ghost" title={t('revoke')} onPress={() => void endSessions()} /></View>
      </View>
      {pwSheet ? <ResetPasswordSheet id={u.id} onClose={() => setPwSheet(false)} onDone={() => { setPwSheet(false); toast(t('pass_changed')); }} /> : null}
    </Sheet>
  );
}

function ResetPasswordSheet({ id, onClose, onDone }: { id: number; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  async function go() {
    setErrs({}); setMsg('');
    if (!confirm) { setErrs({ confirm_password: t('wz_need_confirm') }); return; }
    try { await app.engine.write('POST', `users/${id}/password`, { password: pw, confirm_password: confirm }, { online: true }); onDone(); }
    catch (e: any) { const m = e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {}; setErrs(m); setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('reset_pass')} onClose={onClose}>
      <PasswordField label={t('u_confirm')} value={confirm} onChangeText={setConfirm} error={errs.confirm_password} testID="rp_confirm" />
      <Field label={t('f_upass')} value={pw} onChangeText={setPw} error={errs.password} autoCapitalize="none" autoCorrect={false} testID="rp_password" />
      <Button kind="ghost" title={t('gen_pass')} onPress={() => setPw(generatePassword())} />
      <Body muted>{t('pass_hint')}</Body>
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="rpGo" title={t('save')} onPress={() => void go()} disabled={!app.online} />
    </Sheet>
  );
}
