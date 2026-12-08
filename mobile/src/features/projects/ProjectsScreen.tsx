import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, money, t, currency } from '../../i18n';
import { Empty, Loading, StaleNote } from '../../ui/extra';
import { Banner, Button, Card, Chip, Field, H1, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

export interface Project { id: number; name_en: string; name_ar?: string | null; location?: string | null; budget: number; spent: number; status: string; progress: number; _pending?: boolean }
let tmp = 0;
export const projectName = (p: { name_en: string; name_ar?: string | null }) => (getLang() === 'ar' && p.name_ar ? p.name_ar : p.name_en);

/** Projects with progress. Adding one works offline (shown at once, sent when online). */
export function ProjectsScreen() {
  const app = useApp();
  const r = useResource<Project[]>('projects');
  const [open, setOpen] = useState(false);
  const hidden = app.user?.preferences?.show_amounts === false;
  return (
    <View style={{ flex: 1 }}>
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }}>
        <H1>{t('proj_title')}</H1>
        <StaleNote stale={r.stale} />
        {!r.data ? (r.loading ? <Loading /> : <StatusScreen text={r.error} onRetry={r.reload} />) : r.data.length === 0 ? <Empty text={t('none')} /> : r.data.map((p) => {
          const done = p.status === 'completed';
          return (
            <Card key={p.id}>
              <View style={{ flexDirection: 'row', gap: space.sm }}><Chip text={t(done ? 'st_completed' : 'st_active')} kind={done ? 'default' : 'ok'} />{p._pending ? <Chip text={t('waiting')} /> : null}</View>
              <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink, marginTop: space.sm }}>{projectName(p)}</Text>
              {p.location ? <Text style={{ color: color.muted }}>{p.location}</Text> : null}
              <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.min(100, p.progress) }} style={{ height: 8, borderRadius: 4, backgroundColor: color.fill, marginVertical: space.sm, overflow: 'hidden' }}>
                <View style={{ width: `${Math.min(100, p.progress)}%`, height: 8, backgroundColor: color.lime }} />
              </View>
              <Row title={t('budget')} subtitle={money(p.budget, hidden)} />
              <Row title={t('spent')} subtitle={money(p.spent, hidden)} />
              <Row title={t('progress')} subtitle={`${p.progress}%`} />
            </Card>
          );
        })}
      </AppScroll>
      {app.can('projects.manage') ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: 100, alignItems: 'center' }}>
          <Button testID="addProject" title={`+ ${t('add_proj')}`} onPress={() => setOpen(true)} />
        </View>
      ) : null}
      {open ? <AddProject onClose={() => setOpen(false)} onSaved={r.reload} /> : null}
    </View>
  );
}

function AddProject({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [v, setV] = useState({ name_en: '', name_ar: '', location: '', budget: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setErr({}); setMsg('');
    if (!v.name_en.trim()) { setErr({ name_en: t('required') }); return; }
    const body: Record<string, unknown> = { name_en: v.name_en.trim() };
    if (v.name_ar.trim()) body.name_ar = v.name_ar.trim();
    if (v.location.trim()) body.location = v.location.trim();
    if (v.budget.trim()) body.budget = Number(v.budget);
    setBusy(true);
    try {
      const res = await app.engine.write('POST', 'projects', body, {
        label: `${t('add_proj')}: ${body.name_en}`,
        optimistic: () => app.engine.patchCache('projects', (p) => (Array.isArray(p.data) ? { ...p, data: p.data.concat([{ id: -(++tmp) - (Date.now() % 100000), name_en: body.name_en, name_ar: body.name_ar ?? null, location: body.location ?? null, budget: body.budget ?? 0, spent: 0, status: 'active', progress: 0, _pending: true }]) } : undefined)),
      });
      toast(res.queued ? t('phone_saved') : t('proj_saved'));
      onSaved(); onClose();
    } catch (e: any) {
      setBusy(false);
      const first = e?.errors && Object.entries<string[]>(e.errors).map(([k, m]) => [k, m[0]] as const);
      if (first?.length) setErr(Object.fromEntries(first)); else setMsg(e?.message ?? '');
    }
  }
  const set = (k: keyof typeof v) => (x: string) => setV((p) => ({ ...p, [k]: x }));
  return (
    <Sheet visible title={t('add_proj')} onClose={onClose}>
      <Field label={t('f_pname_en')} value={v.name_en} onChangeText={set('name_en')} error={err.name_en} testID="p_name_en" autoCapitalize="words" />
      <Field label={t('f_pname_ar')} value={v.name_ar} onChangeText={set('name_ar')} error={err.name_ar} />
      <Field label={t('f_ploc')} value={v.location} onChangeText={set('location')} error={err.location} />
      <Field label={`${t('f_pbudget')} (${currency()})`} value={v.budget} onChangeText={(x) => set('budget')(x.replace(/[^0-9.]/g, ''))} error={err.budget} keyboardType="decimal-pad" />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveProject" title={t('save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
