import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Empty, Loading, PrivateImage, SearchBar, StaleNote } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Button, Chip, Row, Sheet } from '../../ui/kit';
import { Badge, BadgeText } from '../../components/ui/badge';
import { PartnerBar } from '../../nav/partnerBar';
import { color, radius, shadow, space, onAccentWeight, cardSkin } from '../../ui/theme';
import { AccountsSheet } from './AccountsSheet';
import { BatchReports } from '../reports/BatchReports';
import { filterChildren, payOf, type ChildRow, type PayFilter } from './form';
import { SORT_TEXT, SORTS, sortRows, type SortKey } from '../../ui/sorting';
import { useSortChoice } from '../../ui/SortSheet';
import { NumbersSheet } from './NumbersSheet';
import { ORPHAN_TOOL_PERMS } from './OrphansSettingsScreen';
import { PullRefresh } from '../../ui/PullRefresh';

const TABS = ['all', 'active', 'pending', 'ended'] as const;

/** Orphans of the current partner: the full list is saved on the phone, so search and filters work offline. */
export function PeopleScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<ChildRow[]>('children', { every: true });
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('all');
  const [sort, setSort] = useSortChoice('orphans');
  const [pay, setPayState] = useState<PayFilter>('all');   // Bank / Cash / not chosen: kept on this phone
  useEffect(() => { void app.getPref?.<PayFilter>('filter:orphans:pay')?.then((v) => { if (v === 'bank' || v === 'cash' || v === 'none') setPayState(v); }); }, [app]);
  const setPay = (v: PayFilter) => { setPayState(v); void app.setPref?.('filter:orphans:pay', v); };
  const [numbers, setNumbers] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [batch, setBatch] = useState(false);
  const [accts, setAccts] = useState(false);
  const rows = useMemo(() => r.data ?? [], [r.data]);
  const shown = useMemo(() => sortRows(filterChildren(rows, q, tab, 'ref', app.lang, pay), sort, (c) => ({ id: c.id > 0 ? c.id : 1e12, name_en: c.name_en, name_ar: c.name_ar, age: c.age, birth: c.birth_date, number: c.external_no, status: c.status || 'active', sponsor: c.sponsor, updated: c.updated_at, pay: c.pay_type }), ['active', 'pending', 'ended']), [rows, q, tab, sort, pay, app.lang]);
  const missing = useMemo(() => rows.filter((c) => c.id > 0 && !c.external_no && (c.status || 'active') !== 'ended').length, [rows]);
  const n = (k: string) => (k === 'all' ? rows.length : rows.filter((c) => (c.status || 'active') === k).length);

  // save every profile on the phone so each one also opens offline (as the PWA does)
  const ids = r.data && !r.stale ? r.data.filter((c) => c.id > 0).slice(0, 200).map((c) => `children/${c.id}`) : null;
  const key = ids ? ids.length : -1;
  useEffect(() => { if (ids && app.online) void app.engine.prefetch(ids, 900000); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, app.online]);

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('people')} onBack={nav.pop} action={ORPHAN_TOOL_PERMS.some((p) => app.can(p)) ? <Pressable testID="orphansGear" accessibilityRole="button" accessibilityLabel={t('os_title')} onPress={() => nav.push({ name: 'orphansSettings' })} hitSlop={8}><Icon name="gear" size={22} /></Pressable> : undefined} />
      <PartnerBar />
      <View style={{ paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.sm }}>
        <Text style={{ color: color.muted }}>{t('total_n', { n: rows.length })}</Text>
        <StaleNote stale={r.stale} />
        {app.partner === 'dar_al_ber' && app.can('children.view') ? <Button testID="batchBtn" kind="ghost" title={t('rb_btn')} onPress={() => setBatch(true)} /> : null}
        {app.can('orphans.accounts') ? <Button testID="acctsBtn" kind="ghost" title={t('acc_btn')} onPress={() => setAccts(true)} disabled={!app.online} /> : null}
        <SearchBar value={q} onChange={setQ} placeholder={t('search')} onSort={() => setSheet(true)} active={tab !== 'all' || sort !== 'default' || pay !== 'all'} />
      </View>
      {r.loading && !r.data ? <Loading /> : r.error && !r.data ? <StatusScreen text={r.error} onRetry={r.reload} /> : (
        <FlatList
          refreshControl={<PullRefresh />}
          data={shown}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 140, gap: space.sm }}
          ListEmptyComponent={<Empty text={t('none')} />}
          renderItem={({ item: c }) => (
            <Pressable testID={`orphan-${c.id}`} accessibilityRole="button" onPress={() => nav.push({ name: 'person', id: c.id })}
              className="flex-row items-center gap-3 bg-card rounded-3xl p-3 active:bg-fill" style={cardSkin()}>
              <PrivateImage path={c.photo ? `children/${c.id}/photos/${c.photo}` : null} fallback={personName(c).charAt(0)} style={{ width: 48, height: 48, borderRadius: 16, overflow: 'hidden' }} />
              <View className="flex-1 gap-1">
                <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }} numberOfLines={1}>{personName(c)}</Text>
                <View className="flex-row items-center gap-2">
                  {c.ref ? <Text style={{ color: color.muted, fontSize: 13 }} numberOfLines={1}>{c.ref}</Text> : null}
                  <Badge action={(c.status || 'active') === 'active' ? 'success' : (c.status === 'pending' ? 'warning' : 'muted')} className="rounded-full px-2 py-0.5">
                    <BadgeText style={{ fontSize: 11, fontWeight: '700', textTransform: 'none' }}>{t(c.status || 'active')}</BadgeText>
                  </Badge>
                  {payOf(c) !== 'none' ? <Text testID={`pay-${c.id}`} style={{ color: color.muted, fontSize: 12.5 }}>{t(payOf(c))}</Text> : null}
                </View>
              </View>
              {c._pending ? <Chip text={t('waiting')} /> : <Icon name="chev" size={18} tint={color.muted} />}
            </Pressable>
          )}
        />
      )}
      {app.can('children.create') ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', start: 0, end: 0, bottom: 24, alignItems: 'center' }}>
          <Pressable testID="addOrphan" accessibilityRole="button" onPress={() => nav.push({ name: 'orphanForm' })}
            style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: color.lime, borderRadius: radius.pill, paddingHorizontal: 22, minHeight: 52, ...shadow }}>
            <Icon name="plus" size={20} tint={color.onAccent} /><Text numberOfLines={1} style={{ fontWeight: onAccentWeight, color: color.onAccent, fontSize: 16 }}>{t('add_child')}</Text>
          </Pressable>
        </View>
      ) : null}
      {numbers ? <NumbersSheet onClose={() => setNumbers(false)} onSaved={r.reload} /> : null}
      {accts ? <AccountsSheet onClose={() => setAccts(false)} /> : null}
      {batch ? <BatchReports onClose={() => setBatch(false)} /> : null}
      <Sheet visible={sheet} title={t('sort_btn')} onClose={() => setSheet(false)}>
        <Text style={{ fontWeight: '700', color: color.ink, marginBottom: 4 }}>{t('sort_show')}</Text>
        {TABS.map((k) => <Row key={k} title={`${t(k)} (${n(k)})`} trailing={tab === k ? <Icon name="check" size={18} /> : undefined} onPress={() => setTab(k)} />)}
        <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.md, marginBottom: 4 }}>{t('pay_show')}</Text>
        {(['all', 'bank', 'cash', 'none'] as PayFilter[]).map((k) => <Row key={k} testID={`pay-${k}`} title={`${k === 'all' ? t('all') : k === 'none' ? t('pay_none') : t(k)} (${k === 'all' ? rows.length : rows.filter((c) => payOf(c) === k).length})`} trailing={pay === k ? <Icon name="check" size={18} /> : undefined} onPress={() => setPay(k)} />)}
        <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.md, marginBottom: 4 }}>{t('sort_by')}</Text>
        {(['default', ...SORTS.orphans] as SortKey[]).map((k) => <Row key={k} testID={`sort-${k}`} title={t(SORT_TEXT[k])} trailing={sort === k ? <Icon name="check" size={18} /> : undefined} onPress={() => setSort(k)} />)}
        {missing > 0 && app.can('children.update') ? <Row testID="numbersRow" icon="lock" title={t('num_missing', { n: missing })} onPress={() => { setSheet(false); setNumbers(true); }} /> : null}
        <View style={{ marginTop: space.md }}><Button title={t('sort_apply')} onPress={() => setSheet(false)} /></View>
      </Sheet>
    </View>
  );
}
