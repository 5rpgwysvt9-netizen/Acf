import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Empty, Loading } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { generatePassword } from './password';
import { setupTarget } from './setup';
import { AddUserSheet } from './UserSheets';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

interface Step { key: string; required: boolean; done: boolean; to: string }

/** Getting started: the steps each admin role does first, in order. Each turns green when it is done. */
export function SetupScreen() {
  const nav = useNav();
  const r = useResource<{ steps: Step[]; done: number; total: number; required_left: number }>('setup');
  const [sheet, setSheet] = useState<'security_admin' | 'president_admin' | null>(null);
  const [add, setAdd] = useState<{ role?: string; dept?: string } | null>(null);
  const d = r.data;

  function go(s: Step) {
    const tg = setupTarget(s.to);
    if (tg.kind === 'sheet') setSheet(tg.role);
    else if (tg.kind === 'addUser') setAdd({ role: tg.role, dept: tg.dept });
    else if (tg.kind === 'orphanForm') nav.push({ name: 'orphanForm' });
    else nav.openSection(tg.id);
  }
  if (!d) return <View style={{ flex: 1 }}><BackBar title={t('setup_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? ''} />}</View>;
  const pct = d.total ? Math.round((d.done / d.total) * 100) : 100;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('setup_title')} onBack={nav.pop} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}>
        {!d.steps.length ? <Empty text={t('setup_empty')} /> : (
          <>
            <Body muted>{t('setup_sub')}</Body>
            <Card>
              <Text style={{ fontWeight: '700', color: color.ink }}>{t('setup_prog', { n: d.done, m: d.total })}</Text>
              <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 8, borderRadius: 4, backgroundColor: color.fill, marginVertical: space.sm, overflow: 'hidden' }}><View style={{ width: `${pct}%`, height: 8, backgroundColor: color.lime }} /></View>
              {d.required_left === 0 ? <Body muted>{t('setup_done_all')}</Body> : null}
            </Card>
            {d.steps.map((s) => (
              <Row key={s.key} title={t(`st_${s.key}`)} subtitle={t(`sd_${s.key}`)}
                trailing={s.done ? <Chip text="✓" kind="ok" /> : <View style={{ alignItems: 'flex-end', gap: 4 }}><Chip text={t(s.required ? 'required' : 'optional')} kind={s.required ? 'bad' : 'default'} /><Button testID={`go-${s.key}`} title={t('setup_go')} onPress={() => go(s)} /></View>} />
            ))}
          </>
        )}
        <Button kind="ghost" title={t('setup_home')} onPress={() => nav.openSection('dashboard')} />
      </AppScroll>
      {sheet ? <CreateAdminSheet role={sheet} onClose={() => setSheet(null)} onDone={() => { setSheet(null); r.reload(); }} /> : null}
      {add ? <AddUserSheet preset={add} onClose={() => setAdd(null)} onDone={() => { setAdd(null); r.reload(); }} /> : null}
    </View>
  );
}

/** Create the Security Admin or the President Admin (System Admin). Needs a connection. */
function CreateAdminSheet({ role, onClose, onDone }: { role: 'security_admin' | 'president_admin'; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  async function go() {
    setErrs({}); setMsg('');
    if (!f.name.trim()) { setErrs({ name: t('required') }); return; }
    try { await app.engine.write('POST', `system/${role.replace('_', '-')}`, { name: f.name.trim(), email: f.email.trim(), password: f.password }, { online: true }); toast(t('sa_made')); onDone(); }
    catch (e: any) { const m = e?.errors ? Object.fromEntries(Object.entries<string[]>(e.errors).map(([k, x]) => [k, x[0]])) : {}; setErrs(m); setMsg(e?.offline ? t('sa_note') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t(`sa_title_${role}`)} onClose={onClose}>
      <Field label={t('sa_name')} value={f.name} onChangeText={set('name')} error={errs.name} testID="sa_name" />
      <Field label={t('sa_email')} value={f.email} onChangeText={set('email')} error={errs.email} keyboardType="email-address" autoCapitalize="none" testID="sa_email" />
      <Field label={t('sa_pass')} value={f.password} onChangeText={set('password')} error={errs.password} autoCapitalize="none" autoCorrect={false} testID="sa_password" />
      <Button kind="ghost" title={t('sa_gen')} onPress={() => set('password')(generatePassword())} />
      <Body muted>{t('sa_hint')}</Body>
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="saGo" title={t('save')} onPress={() => void go()} disabled={!app.online} />
    </Sheet>
  );
}
