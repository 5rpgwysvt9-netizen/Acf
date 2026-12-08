import React, { useEffect, useRef, useState } from 'react';
import { TempPasswordSheet } from './TempPasswordSheet';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Empty, Loading, SearchBar } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Chip, Group, H1, Row } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, radius, space } from '../../ui/theme';
import { AddUserSheet, EditUserSheet } from './UserSheets';
import { KINDS, type UserRow } from './users';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { AppScroll } from '../../ui/AppScroll';

interface Folder { rows: UserRow[]; page: number; last: number; loaded: boolean; error: string }
const empty = (): Folder => ({ rows: [], page: 0, last: 1, loaded: false, error: '' });

/** Accounts (President, System Admin): staff, orphan and family folders (each loaded only when open), search, add, edit. Needs a connection; nothing is saved on the phone. */
export function AccountsScreen() {
  const app = useApp();
  const [open, setOpen] = useState<Record<string, boolean>>({ staff: true, orphan: false, family: false });
  const [data, setData] = useState<Record<string, Folder>>({ staff: empty(), orphan: empty(), family: empty() });
  const [counts, setCounts] = useState<Record<string, number>>({ staff: 0, orphan: 0, family: 0 });
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [edit, setEdit] = useState<UserRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [temp, setTemp] = useState(false);
  const [tick, setTick] = useState(0);
  const { engine, online } = app;
  const seq = useRef(0);

  useEffect(() => { const id = setTimeout(() => setQ(typed.trim()), 350); return () => clearTimeout(id); }, [typed]);

  const load = async (k: string, page: number, my: number) => {
    try {
      const r = await engine.get<UserRow[]>(`users?type=${k}&per_page=30&page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}`, { cache: false });
      if (my !== seq.current) return;
      if (r.meta?.counts) setCounts(r.meta.counts);
      setData((d) => ({ ...d, [k]: { rows: page > 1 ? d[k].rows.concat(r.data) : r.data, page: r.meta?.page ?? page, last: r.meta?.last_page ?? 1, loaded: true, error: '' } }));
    } catch (e: any) { if (my === seq.current) setData((d) => ({ ...d, [k]: { ...d[k], loaded: true, error: e?.offline ? t('need_conn') : e?.message ?? '' } })); }
  };
  // (re)load the open folders when the search, the connection or a save changes
  useEffect(() => {
    const my = ++seq.current;
    KINDS.forEach((k) => { if (open[k]) void load(k, 1, my); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, online, tick, engine]);

  function toggle(k: string) {
    const on = !open[k];
    setOpen((o) => ({ ...o, [k]: on }));
    if (on && !data[k].loaded) void load(k, 1, seq.current);
  }
  const all = KINDS.flatMap((k) => data[k].rows);
  function pick(id: number) {
    const u = all.find((x) => x.id === id); if (!u) return;
    if (u.role === 'system_admin' || u.role === 'president_admin') { toast(t(u.role === 'president_admin' ? 'locked_pres' : 'locked')); return; }
    setEdit(u);
  }
  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }} keyboardShouldPersistTaps="handled">
      <H1>{t('users_title')}</H1>
      <Body muted>{t('users_note')}</Body>
      <SearchBar value={typed} onChange={setTyped} placeholder={t('accf_search')} />
      {KINDS.map((k) => {
        const f = data[k];
        return (
          <View key={k} style={{ backgroundColor: color.card, borderRadius: radius.md, overflow: 'hidden' }}>
            <Pressable testID={`fold-${k}`} accessibilityRole="button" accessibilityState={{ expanded: !!open[k] }} onPress={() => toggle(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
              <Icon name="folder" size={20} />
              <Text style={{ flex: 1, fontWeight: '700', color: color.ink }}>{t(`accf_${k}`)}</Text>
              <Chip text={String(counts[k] ?? 0)} />
              <View style={{ transform: [{ rotate: open[k] ? '90deg' : '0deg' }] }}><Icon name="chev" size={16} tint={color.muted} /></View>
            </Pressable>
            {open[k] ? (
              <View style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
                {k === 'orphan' ? <Body muted>{t('accf_orphan_note')}</Body> : null}
                {k === 'family' ? <Body muted>{t('family_note')}</Body> : null}
                {!f.loaded ? <Loading /> : f.error ? <Banner kind="bad" text={f.error} /> : f.rows.length === 0 ? <Empty text={t('accf_empty')} /> : (<Group>{f.rows.map((u) => (
                  <Row key={u.id} left={<PersonAvatar id={u.id} v={u.avatar} name={u.name} size={40} />} title={`${u.name}${app.user?.id === u.id ? ` (${t('you')})` : ''}`} subtitle={`@${u.username ?? ''} · ${t(`role_${u.role}`)}${u.department ? ` · ${t(`dept_${u.department}`)}` : ''}${u.access_custom ? ` · ${t('acc_custom')}` : ''}`}
                    trailing={<Chip text={t(u.active ? 'active' : 'inactive')} kind={u.active ? 'ok' : 'bad'} />} onPress={() => pick(u.id)} />
                ))}</Group>)}
                {f.loaded && f.page < f.last ? <Button kind="ghost" title={t('accf_more')} onPress={() => void load(k, f.page + 1, seq.current)} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
      <Button testID="addUser" title={`+ ${t('add_user')}`} onPress={() => setAdding(true)} disabled={!online} />
      <Button testID="tempPw" kind="ghost" title={t('tp_btn')} onPress={() => setTemp(true)} disabled={!online} />
      {temp ? <TempPasswordSheet onClose={() => setTemp(false)} onDone={() => setTick((x) => x + 1)} /> : null}
      {edit ? <EditUserSheet u={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); setTick((x) => x + 1); }} /> : null}
      {adding ? <AddUserSheet onClose={() => setAdding(false)} onDone={() => { setAdding(false); setTick((x) => x + 1); }} /> : null}
    </AppScroll>
  );
}
