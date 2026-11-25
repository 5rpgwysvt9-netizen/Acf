import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Empty, Loading, PillRow, SearchBar } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Field } from '../../ui/kit';
import { color, radius, space } from '../../ui/theme';
import { normalize } from '../orphans/form';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';

interface P { id: number; name: string; avatar?: string | null; username?: string; role_label: string; department?: string | null; guest?: boolean; kind?: 'orphan' | 'family' }

/** New group: a name and who is in it. Orphans and families (with a sign-in) can be added as guests: they see only this group. Needs a connection. */
export function NewGroupScreen() {
  const app = useApp();
  const nav = useNav();
  const staff = useResource<P[]>('chat/people', { cache: false });
  const guests = useResource<P[]>('chat/people?guests=1', { cache: false });
  const [title, setTitle] = useState('');
  const [tab, setTab] = useState<'staff' | 'orphan' | 'family'>('staff');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [errs, setErrs] = useState<{ title?: string; members?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const all: Record<string, P[]> = { staff: staff.data ?? [], orphan: (guests.data ?? []).filter((p) => p.kind === 'orphan'), family: (guests.data ?? []).filter((p) => p.kind === 'family') };
  const tabs = (['staff', 'orphan', 'family'] as const).filter((k) => k === 'staff' || all[k].length);
  const words = normalize(q).split(' ').filter(Boolean);
  const list = all[tab].filter((p) => words.every((w) => normalize(`${p.name} ${p.username ?? ''}`).includes(w)));
  const count = Object.keys(picked).length;
  const n = (k: string) => all[k].filter((p) => picked[p.id]).length;

  async function create() {
    setErrs({});
    if (title.trim().length < 2) { setErrs({ title: t('required') }); return; }
    if (!count) { setErrs({ members: t('grp_none') }); return; }
    setBusy(true);
    try {
      const res = await app.engine.write('POST', 'chat/groups', { title: title.trim(), user_ids: Object.keys(picked).map(Number) }, { online: true });
      nav.replace({ name: 'room', id: (res.data?.data ?? res.data).id });
    } catch (e: any) {
      setBusy(false);
      setErrs({ form: e?.errors?.user_ids?.[0] ?? e?.errors?.title?.[0] ?? (e?.offline ? t('need_conn') : e?.message ?? '') });
    }
  }
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('grp_title')} onBack={nav.pop} />
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Field label={t('grp_name')} value={title} onChangeText={setTitle} placeholder={t('grp_name_ph')} maxLength={60} error={errs.title} testID="g_title" />
          <Body muted>{t('grp_note')}</Body>
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{t('grp_members')}</Text>
          <Text style={{ color: color.muted }}>{t('grp_n', { n: count })}</Text>
        </View>
        <SearchBar value={q} onChange={setQ} placeholder={t('grp_search')} />
        {tabs.length > 1 ? <PillRow items={tabs.map((k) => ({ k, label: `${t(`grp_t_${k}`)}${n(k) ? ` · ${n(k)}` : ''}` }))} value={tab} onChange={(k) => setTab(k as typeof tab)} /> : null}
        {tab !== 'staff' ? <Body muted>{t('grp_guest_note')}</Body> : null}
        {!staff.data ? (staff.loading ? <Loading /> : <Empty text={staff.error ?? t('need_conn')} />) : list.length === 0 ? <Empty text={t('none')} /> : list.map((p) => {
          const on = !!picked[p.id];
          return (
            <Pressable key={p.id} testID={`pick-${p.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setPicked((c) => { const x = { ...c }; if (x[p.id]) delete x[p.id]; else x[p.id] = true; return x; })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: radius.md, padding: space.md, borderWidth: on ? 2 : 1, borderColor: on ? color.lime : color.line }}>
              <PersonAvatar id={p.id} v={p.avatar} name={p.name} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600', color: color.ink }}>{p.name}</Text>
                <Text style={{ color: color.muted, fontSize: 13 }}>{p.guest ? t(`grp_k_${p.kind}`) : p.role_label}{p.department ? ` · ${p.department}` : ''}</Text>
              </View>
              {on ? <Icon name="check" size={20} /> : null}
            </Pressable>
          );
        })}
        {errs.members ? <Banner kind="bad" text={errs.members} /> : null}
        {errs.form ? <Banner kind="bad" text={errs.form} /> : null}
        <Button testID="createGroup" title={busy ? t('grp_busy') : t('grp_create')} onPress={create} busy={busy} disabled={!app.online} />
      </ScrollView>
    </View>
  );
}
