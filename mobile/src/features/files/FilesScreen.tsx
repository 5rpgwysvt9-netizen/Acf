import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';

import { useResource } from '../../data/useResource';
import { Gallery } from '../../ui/Gallery';
import { SORTS, sortRows } from '../../ui/sorting';
import { SortButton, useSortChoice } from '../../ui/SortSheet';
import { dateOnly, getLang, t } from '../../i18n';
import { Empty, Loading, PrivateImage, SearchBar } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, H1, PasswordField, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { cleanFolder, FIXED_AR, fileSize, folderQuery } from './format';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

interface FileRow { ref: string; name: string; kind: 'image' | 'pdf' | 'audio' | 'other'; size: number; at: string; by?: string | null; where?: string | null }
interface Folder { id: string; name: string; count: number; size: number; at_iso: string | null }
interface Listing { folder?: string; crumbs?: { id: string; name: string }[]; folders?: Folder[]; files: FileRow[]; total?: { count: number; size: number }; q?: string }

const KIND_ICON: Record<string, string> = { pdf: 'file', audio: 'mic', other: 'file', image: 'camera' };

/** Files (President): everything uploaded in the offices, in folders. Open, save, download a folder as ZIP parts, or the whole backup. Nothing here changes or deletes a file. Needs a connection. */
export function FilesScreen() {
  const app = useApp();
  const lang = getLang();
  const [folder, setFolder] = useState('');
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [sort, setSort] = useSortChoice('files');
  const [open, setOpen] = useState<FileRow | null>(null);
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState('');
  useEffect(() => { const id = setTimeout(() => setQ(typed.trim().length >= 2 ? typed.trim() : ''), 350); return () => clearTimeout(id); }, [typed]);
  const path = q ? `files?q=${encodeURIComponent(q)}` : folderQuery(cleanFolder(folder));
  const r = useResource<Listing>(path, { cache: false });
  const d = r.data;
  const depthLabel = (id: string, name: string, depth: number) => (depth === 0 && t(`fs_${id}`) !== `fs_${id}` ? t(`fs_${id}`) : lang === 'ar' && FIXED_AR[name] ? FIXED_AR[name] : name);
  const files = d ? sortRows(d.files, sort, (f) => ({ id: Date.parse(f.at) || 0, name_en: f.name, updated: f.at })) : [];
  const crumbs = d?.crumbs ?? [];
  const depth = crumbs.length;

  async function zip() {
    setBusy('zip');
    try {
      let n = 1, saved = 0;
      for (let p = 1; p <= n; p++) {
        const f = await app.download(`files/zip?folder=${encodeURIComponent(cleanFolder(folder)).replace(/%2F/g, '/')}&part=${p}`, { fallbackName: 'files.zip' });
        n = f.parts; saved++;
        toast(t('fm_part', { p, n }));
      }
      toast(saved > 1 ? t('fm_saved_parts', { n: saved }) : t('fm_saved'));
    } catch (e: any) { toast(e?.offline ? t('fm_offline') : e?.message ?? ''); } finally { setBusy(''); }
  }

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
      <H1>{t('fm_title')}</H1>
      {!d ? (r.loading ? <Loading /> : <StatusScreen text={app.online ? r.error : t('fm_offline')} onRetry={r.reload} />) : (
        <>
          {!folder && !q && d.total ? (
            <>
              <Body muted>{t('fm_sub')} · {t('fm_total', { n: d.total.count, s: fileSize(d.total.size) })}</Body>
              <Card>
                <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{t('fm_bk_title')}</Text>
                <Body muted>{t('fm_bk_sub')}</Body>
                <Button testID="backupBtn" title={t('fm_bk_btn')} onPress={() => setBackup(true)} disabled={!app.online} />
              </Card>
            </>
          ) : null}
          <SearchBar value={typed} onChange={setTyped} placeholder={t('fm_search')} />
          {!q ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <Pressable accessibilityRole="button" onPress={() => setFolder('')}><Text style={{ color: folder ? color.brand : color.ink, fontWeight: '700' }}>{t('fm_root')}</Text></Pressable>
              {crumbs.map((c, i) => (
                <React.Fragment key={c.id + i}>
                  <Text style={{ color: color.muted }}>›</Text>
                  <Pressable accessibilityRole="button" onPress={() => setFolder(crumbs.slice(0, i + 1).map((x) => x.id).join('/'))}><Text style={{ color: i === crumbs.length - 1 ? color.ink : color.brand, fontWeight: '700' }}>{depthLabel(c.id, c.name, i)}</Text></Pressable>
                </React.Fragment>
              ))}
            </View>
          ) : null}
          {!q && folder && (d.files.length > 0 || d.folders?.some((f) => f.count)) ? (
            <Button testID="zipBtn" kind="ghost" title={busy === 'zip' ? t('fm_saving') : t('fm_zip')} onPress={() => void zip()} busy={busy === 'zip'} disabled={!app.online} />
          ) : null}
          {!q && d.files.length > 1 ? <SortButton choices={SORTS.files} value={sort} onChange={setSort} /> : null}

          {!q ? (d.folders ?? []).map((f) => (
            <Row key={f.id} icon={depth === 0 ? 'box' : 'folder'} title={depthLabel(f.id, f.name, depth)}
              subtitle={f.count ? `${f.count === 1 ? t('fm_count1') : t('fm_count', { n: f.count })} · ${fileSize(f.size)}${f.at_iso ? ` · ${dateOnly(f.at_iso)}` : ''}` : t('fm_empty')}
              onPress={() => setFolder(folder ? `${folder}/${f.id}` : f.id)} />
          )) : null}

          {files.map((f) => (
            <Pressable key={f.ref} testID={`file-${f.ref}`} accessibilityRole="button" onPress={() => setOpen(f)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: 16, padding: space.md }}>
              {f.kind === 'image' ? <PrivateImage path={`files/file?ref=${encodeURIComponent(f.ref)}`} style={{ width: 44, height: 44, borderRadius: 10, overflow: 'hidden' }} /> : <Icon name={KIND_ICON[f.kind] ?? 'file'} size={24} />}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontWeight: '600', color: color.ink }}>{f.name}</Text>
                <Text style={{ color: color.muted, fontSize: 13 }}>{fileSize(f.size)} · {dateOnly(f.at)}{f.by ? ` · ${t('fm_by', { n: f.by })}` : ''}</Text>
                {q && f.where ? <Text style={{ color: color.muted, fontSize: 12 }}>{t('fm_where', { w: f.where })}</Text> : null}
              </View>
            </Pressable>
          ))}
          {files.length === 0 && !(d.folders ?? []).length ? <Empty text={q ? t('fm_none') : t('fm_empty')} /> : null}
          {!q && !folder ? <Body muted>{t('fm_readonly')}</Body> : null}
        </>
      )}
      {open ? <PreviewSheet f={open} onClose={() => setOpen(null)} /> : null}
      {backup ? <BackupSheet onClose={() => setBackup(false)} /> : null}
    </AppScroll>
  );
}

function PreviewSheet({ f, onClose }: { f: FileRow; onClose: () => void }) {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const [pic, setPic] = useState(false);
  async function save(openAfter: boolean) {
    setBusy(true);
    try { const d = await app.download(`files/file?ref=${encodeURIComponent(f.ref)}&download=1`, { fallbackName: f.name }); toast(t('fm_saved')); if (openAfter) await app.openFile(d); }
    catch (e: any) { toast(e?.offline ? t('fm_offline') : e?.message ?? ''); } finally { setBusy(false); }
  }
  return (
    <Sheet visible title={f.name} onClose={onClose}>
      {f.kind === 'image' ? <Pressable testID="filePic" accessibilityRole="button" accessibilityLabel={t('gv_title')} onPress={() => setPic(true)}><PrivateImage path={`files/file?ref=${encodeURIComponent(f.ref)}`} style={{ height: 260, borderRadius: 16, overflow: 'hidden', marginBottom: space.md }} /></Pressable> : null}
      {pic ? <Gallery items={[{ key: f.ref, path: `files/file?ref=${encodeURIComponent(f.ref)}` }]} title={f.name} onClose={() => setPic(false)} /> : null}
      <Body muted>{fileSize(f.size)} · {dateOnly(f.at)}{f.by ? ` · ${t('fm_by', { n: f.by })}` : ''}{f.where ? `\n${t('fm_where', { w: f.where })}` : ''}</Body>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <View style={{ flex: 1 }}><Button testID="fileSave" title={t('fm_save')} onPress={() => void save(false)} busy={busy} disabled={!app.online} /></View>
        <View style={{ flex: 1 }}><Button testID="fileOpen" kind="ghost" title={t('fm_open')} onPress={() => void save(true)} disabled={busy || !app.online} /></View>
      </View>
    </Sheet>
  );
}

/** The backup: every file and every record, after you type your own password. It comes as ZIP parts, each saved on the phone; keep them together. */
function BackupSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [prog, setProg] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setErr('');
    if (!pass) { setErr(t('fm_bk_pass_hint')); return; }
    setBusy(true);
    try {
      let n = 1, saved = 0;
      for (let p = 1; p <= n; p++) {
        setProg(t('fm_part', { p, n }));
        const f = await app.download(`files/backup?part=${p}`, { method: 'POST', body: { confirm_password: pass }, fallbackName: 'backup.zip' });
        n = f.parts; saved++;
      }
      setPass(''); toast(saved > 1 ? t('fm_bk_done', { n: saved }) : t('fm_bk_done1')); onClose();
    } catch (e: any) { setProg(''); setErr(e?.errors?.confirm_password?.[0] ?? (e?.offline ? t('fm_offline') : e?.message ?? '')); } finally { setBusy(false); }
  }
  return (
    <Sheet visible title={t('fm_bk_title')} onClose={onClose}>
      <View>
        <Body muted>{t('fm_bk_sub')}</Body>
        <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.sm }}>{t('fm_bk_what')}</Text>
        <Body>• {t('fm_bk_files')}</Body>
        <Body>• {t('fm_bk_data')}</Body>
        <Body muted>{t('fm_bk_not')}</Body>
        <Banner text={t('fm_bk_safe')} />
        <PasswordField label={t('fm_bk_pass')} value={pass} onChangeText={setPass} testID="fmPass" />
        {err ? <Banner kind="bad" text={err} /> : <Body muted>{t('fm_bk_pass_hint')}</Body>}
        {prog ? <Text accessibilityLiveRegion="polite" style={{ color: color.muted }}>{prog}</Text> : null}
      </View>
      <Button testID="backupGo" title={t('fm_bk_go')} onPress={() => void go()} busy={busy} disabled={!app.online} />
    </Sheet>
  );
}
