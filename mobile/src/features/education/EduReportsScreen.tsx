import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { removeFile } from '../../data/download';
import { useResource } from '../../data/useResource';
import { getLang, t, dateOnly } from '../../i18n';
import { useNav } from '../../nav/stack';
import { AppScroll } from '../../ui/AppScroll';
import { BackBar, Loading, PillRow, SearchBar } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Chip, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { csvCell } from '../attendance/time';
import { MonthNav } from '../attendance/parts';
import { monthNowKey } from './reportForm';

export interface RepRow {
  teacher_id: number; name_en: string; name_ar?: string | null; number?: string | null; ref?: string | null;
  status: 'submitted' | 'draft' | 'none'; filled_by?: 'teacher' | 'supervisor' | null; submitted_at?: string | null; corrections?: number; reviewed?: unknown; answers?: Record<string, unknown>;
}
interface RepList { month: string; rows: RepRow[]; counts: { submitted: number; total: number; draft: number; none: number } }

const COLS = ['org_name', 'country', 'teacher_name', 'sponsorship_no', 'khutbah_count', 'khutbah_titles', 'khutbah_attendance', 'lesson_count', 'lesson_titles', 'lesson_attendance', 'lecture_count', 'lecture_titles', 'lecture_attendance',
  'quran_teaching', 'quran_students', 'research_done', 'research_titles', 'translation_done', 'translation_titles', 'translation_pages', 'social_done', 'social_beneficiaries', 'new_muslims', 'media_activity', 'media_activities', 'other_activities', 'general_notes', 'acknowledged'];
/** The month's reports as a spreadsheet (the same columns as the website). */
export function reportsCsv(d: RepList): string {
  const head = ['Month', 'Number', 'Reference', 'Name (English)', 'Name (Arabic)', 'Status', 'Filled by', 'Submitted', 'Corrections', ...COLS];
  const lines = [head.map(csvCell).join(',')].concat(d.rows.map((r) => {
    const a = r.answers ?? {};
    return [d.month, r.number, r.ref, r.name_en, r.name_ar, r.status, r.filled_by, r.submitted_at ? r.submitted_at.slice(0, 10) : '', r.corrections, ...COLS.map((k) => a[k])].map((x) => csvCell(x as any)).join(',');
  }));
  return '﻿' + lines.join('\r\n');
}
export const matches = (r: RepRow, q: string) => !q || `${r.name_en} ${r.name_ar ?? ''} ${r.number ?? ''} ${r.ref ?? ''}`.toLowerCase().includes(q.toLowerCase());

/** Education › Submitted reports: every sponsored teacher and the state of their monthly performance report, for staff. Needs a connection. */
export function EduReportsScreen() {
  const nav = useNav();
  const lang = getLang();
  const [month, setMonth] = useState(monthNowKey());
  const r0 = useResource<RepList>(`edu/performance?month=${month}`, { cache: false });
  const d = r0.data;
  const err = r0.error ?? '';
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(false);
  const [aq, setAq] = useState('');
  const nm = (r: RepRow) => (lang === 'ar' && r.name_ar ? r.name_ar : r.name_en);
  const st = (s: string) => t(s === 'submitted' ? 'rs_submitted' : s === 'draft' ? 'rs_drafts' : 'rs_nostart');
  const open = (r: RepRow) => { setAdd(false); nav.push({ name: 'perfReport', id: r.teacher_id, month: d?.month ?? month }); };
  async function exportCsv() {
    if (!d) return;
    const uri = `${FileSystem.cacheDirectory}performance-reports-${d.month}.csv`;
    try { await FileSystem.writeAsStringAsync(uri, reportsCsv(d)); if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: t('rs_export') }); }
    catch (e: any) { toast(e?.message ?? ''); } finally { removeFile(uri); }
  }
  const rows = d ? d.rows.filter((r) => (!status || r.status === status) && matches(r, q)) : [];
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('rs_title')} onBack={nav.pop} />
      <AppScroll contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
        <Body muted>{t('rs_sub')}</Body>
        <MonthNav month={month} lang={lang} onChange={(m) => { if (m <= monthNowKey() && m >= '2020-01') setMonth(m); }} />
        {!d ? (err ? <><Banner kind="bad" text={err} /><Button kind="ghost" title={t('retry')} onPress={r0.reload} /></> : <Loading />) : (
          <>
            <Card>
              <Text testID="rsCounts" style={{ fontWeight: '700', color: color.ink }}>{t('rs_counts', { s: d.counts.submitted, t: d.counts.total })}</Text>
              <Text style={{ color: color.muted }}>{`${t('rs_draft', { n: d.counts.draft })} · ${t('rs_none', { n: d.counts.none })}`}</Text>
            </Card>
            <PillRow value={status} onChange={setStatus} items={[{ k: '', label: t('rs_all') }, { k: 'submitted', label: t('rs_submitted') }, { k: 'draft', label: t('rs_drafts') }, { k: 'none', label: t('rs_nostart') }]} />
            <SearchBar value={q} onChange={setQ} placeholder={t('rs_search')} />
            {!rows.length ? <Body muted>{t('rs_empty')}</Body> : rows.map((r) => {
              const sub = [r.number ?? ''];
              if (r.status === 'submitted') {
                sub.push(r.submitted_at ? dateOnly(r.submitted_at) : '', t(r.filled_by === 'supervisor' ? 'rs_by_s' : 'rs_by_t'));
                if (r.corrections) sub.push(r.corrections === 1 ? t('rs_fixed1') : t('rs_fixed', { n: r.corrections }));
                if (r.reviewed) sub.push(t('rs_rev'));
              }
              return (
                <Pressable key={r.teacher_id} testID={`rs-${r.teacher_id}`} accessibilityRole="button" accessibilityLabel={`${nm(r)}, ${st(r.status)}`} onPress={() => open(r)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.line }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: color.ink }}>{nm(r)}</Text>
                    <Text style={{ color: color.muted, fontSize: 13 }}>{sub.filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Chip text={st(r.status)} kind={r.status === 'submitted' ? 'ok' : r.status === 'draft' ? 'wait' : 'off'} />
                  <Text style={{ color: color.brand, fontWeight: '600' }}>{t(r.status === 'none' ? 'rs_addrow' : 'rs_edit')}</Text>
                  <Icon name="chev" size={16} tint={color.muted} />
                </Pressable>
              );
            })}
            <View style={{ gap: space.sm, marginTop: space.md }}>
              <Button testID="rsAdd" title={`+ ${t('rs_add')}`} onPress={() => { setAq(''); setAdd(true); }} />
              <Button testID="rsExport" kind="ghost" title={t('rs_export')} onPress={() => void exportCsv()} />
            </View>
          </>
        )}
      </AppScroll>
      {add && d ? (
        <Sheet visible title={t('rs_add')} onClose={() => setAdd(false)}>
          <Body muted>{t('rs_add_sub', { m: new Date(Number(d.month.slice(0, 4)), Number(d.month.slice(5)) - 1, 1).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { month: 'long', year: 'numeric' }) })}</Body>
          <SearchBar value={aq} onChange={setAq} placeholder={t('rs_search')} />
          {d.rows.filter((r) => matches(r, aq)).map((r) => (
            <Pressable key={r.teacher_id} accessibilityRole="button" onPress={() => open(r)} style={{ paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.line }}>
              <Text style={{ fontWeight: '700', color: color.ink }}>{nm(r)}</Text>
              <Text style={{ color: color.muted, fontSize: 13 }}>{[r.number ?? '', st(r.status)].filter(Boolean).join(' · ')}</Text>
            </Pressable>
          ))}
        </Sheet>
      ) : null}
    </View>
  );
}
