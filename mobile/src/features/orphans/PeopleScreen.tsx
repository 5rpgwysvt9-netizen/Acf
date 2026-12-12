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
import { Chip } from '../../ui/kit';
import { PartnerBar } from '../../nav/partnerBar';
import { color, radius, shadow, space, onAccentWeight, cardSkin } from '../../ui/theme';
import { AccountsSheet } from './AccountsSheet';
import { BatchReports } from '../reports/BatchReports';
import { filterChildren, type ChildRow } from './form';
import { SORTS, sortRows } from '../../ui/sorting';
import { applyFilters, removeFilter, toggleValue, type FilterDef, type FilterState } from '../../ui/filters';
import { ActionPill, ChipMenu, FilterChips, FilterSheet, PickSheet, SortPicker } from '../../ui/FilterUI';
import { useSortChoice } from '../../ui/SortSheet';
import { NumbersSheet } from './NumbersSheet';
import { ORPHAN_TOOL_PERMS } from './OrphansSettingsScreen';
import { PullRefresh } from '../../ui/PullRefresh';


/** Orphans of the current partner: the full list is saved on the phone, so search and filters work offline. */
export function PeopleScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<ChildRow[]>('children', { every: true });
  const [q, setQ] = useState('');
  const [sort, setSort] = useSortChoice('orphans');
  const [filters, setFilters] = useState<FilterState>({});   // the website's filters: Status, Payment, Bank account
  const [pick, setPick] = useState<string | null>(null);      // the field whose values are being picked
  const [more, setMore] = useState<string | null>(null);      // the chip whose ⋮ menu is open
  const [numbers, setNumbers] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [batch, setBatch] = useState(false);
  const [accts, setAccts] = useState(false);
  const rows = useMemo(() => r.data ?? [], [r.data]);
  const defs = useMemo<FilterDef<ChildRow>[]>(() => [
    { id: 'status', label: t('p_status'), icon: 'pulse', get: (c) => c.status || 'active', options: [{ v: 'active', label: t('active'), dot: 'ok' }, { v: 'pending', label: t('pending'), dot: 'warn' }, { v: 'ended', label: t('ended'), dot: 'off' }] },
    { id: 'pay', label: t('p_pay'), icon: 'wallet', get: (c) => c.pay_type || '', options: [{ v: 'bank', label: t('bank') }, { v: 'cash', label: t('cash') }] },
    { id: 'ver', group: t('p_pay'), label: t('p_ver'), icon: 'shield', get: (c) => (c.pay_type === 'bank' ? (c.bank_verified ? 'y' : 'n') : ''), options: [{ v: 'y', label: t('p_ver_y'), dot: 'ok' }, { v: 'n', label: t('p_ver_n'), dot: 'warn' }] },
  ], [app.lang]);   // eslint-disable-line react-hooks/exhaustive-deps -- the text follows the language
  const shown = useMemo(() => sortRows(applyFilters(filterChildren(rows, q, 'all', 'ref', app.lang), defs, filters), sort, (c) => ({ id: c.id > 0 ? c.id : 1e12, name_en: c.name_en, name_ar: c.name_ar, age: c.age, birth: c.birth_date, number: c.external_no, status: c.status || 'active', sponsor: c.sponsor, updated: c.updated_at }), ['active', 'pending', 'ended']), [rows, q, defs, filters, sort, app.lang]);
  const missing = useMemo(() => rows.filter((c) => c.id > 0 && !c.external_no && (c.status || 'active') !== 'ended').length, [rows]);
  const pickDef = defs.find((d) => d.id === pick) ?? null;
  const moreDef = defs.find((d) => d.id === more) ?? null;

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
        <SearchBar value={q} onChange={setQ} placeholder={t('search')} onSort={() => setSheet(true)} icon="filterplus" label={t('dt_add')} active={Object.keys(filters).length > 0} />
        <SortPicker choices={SORTS.orphans} value={sort} onChange={setSort} />
        <FilterChips defs={defs} state={filters} onEdit={setPick} onMore={setMore} onClear={() => setFilters({})} />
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
              <PrivateImage path={c.photo ? `children/${c.id}/photos/${c.photo}` : null} fallback={personName(c).charAt(0)} fallbackBg="#e4e4e2" style={{ width: 56, height: 56, borderRadius: 28, overflow: 'hidden' }} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={{ fontWeight: '700', color: color.ink, fontSize: 17 }} numberOfLines={1}>{personName(c)}</Text>
                <Text numberOfLines={1} style={{ color: color.muted, fontSize: 14 }}>{[c.age == null ? '' : t('yrs', { n: c.age }), c.external_no || c.ref || '', c.guardian || ''].filter(Boolean).join(' · ')}</Text>
              </View>
              <StatusPill status={c.status || 'active'} />
              {c._pending ? <Chip text={t('waiting')} /> : null}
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
      <FilterSheet visible={sheet} count={t('total_n', { n: rows.length })} defs={defs} onClose={() => setSheet(false)} onPick={(id) => { setSheet(false); setPick(id); }}
        actions={<>
          {missing > 0 && app.can('children.update') ? <ActionPill testID="numbersRow" icon="lock" title={t('num_missing', { n: missing })} onPress={() => { setSheet(false); setNumbers(true); }} /> : null}
          {app.partner === 'dar_al_ber' && app.can('children.view') ? <ActionPill testID="batchBtn" icon="download" title={t('rb_btn')} onPress={() => { setSheet(false); setBatch(true); }} /> : null}
          {app.can('orphans.accounts') ? <ActionPill testID="acctsBtn" icon="users" title={t('acc_btn')} onPress={() => { setSheet(false); setAccts(true); }} /> : null}
        </>} />
      <PickSheet def={pickDef} selected={pick ? filters[pick] ?? [] : []} onToggle={(v) => pick && setFilters((f) => toggleValue(f, pick, v))} onClose={() => setPick(null)} />
      <ChipMenu def={moreDef} onChange={() => { setPick(more); setMore(null); }} onRemove={() => { if (more) setFilters((f) => removeFilter(f, more)); setMore(null); }} onClose={() => setMore(null)} />
    </View>
  );
}

/** The website's status badge: a dot (green active, amber pending, grey ended) and the word, in a white pill with a thin line. */
function StatusPill({ status }: { status: string }) {
  const dot = status === 'active' ? '#16a34a' : status === 'pending' ? '#f59e0b' : '#9ca3af';
  return (
    <View testID="statusPill" style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: color.line, backgroundColor: color.white }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: dot }} />
      <Text style={{ fontWeight: '700', color: color.ink, fontSize: 14 }}>{t(status)}</Text>
    </View>
  );
}
