import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import { pickImage } from '../../ui/pickers';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, locale, t } from '../../i18n';
import { Empty, Loading, SelectField } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Chip, Field, H1, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, radius, space } from '../../ui/theme';
import { emptyItem, errorMap, fieldLabel, getIn, imageMap, isVisible, itemTitle, moveItem, removeItem, setIn, type Content, type ListName } from './website';
import { PullRefresh } from '../../ui/PullRefresh';
import { DateField } from '../../ui/DateField';

const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };
const msg = (e: any) => (e?.offline ? t('need_conn') : e?.message ?? '');

/** Website editor (President): the public landing page's texts, numbers, contact, projects, team and news. Changes stay in a draft until Publish. Needs a connection. */
export function WebsiteScreen() {
  const app = useApp();
  const r = useResource<any>('site', { cache: false });
  const staff = useResource<any[]>('chat/people', { cache: false });
  const [epoch, setEpoch] = useState(0);
  if (!r.data) return <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg }}><H1>{t('ws_title')}</H1>{r.loading ? <Loading /> : <Empty text={app.online ? r.error ?? '' : t('need_conn')} />}</ScrollView>;
  const me = app.user ? [{ id: app.user.id, name: app.user.name ?? '', role_label: t('f_you') }] : [];
  return <Editor key={`${r.data.version}-${epoch}`} site={r.data} people={[...me, ...(staff.data ?? [])]} reload={() => { setEpoch((x) => x + 1); r.reload(); }} />;
}

function Editor({ site, people, reload }: { site: any; people: { id: number; name: string; role_label?: string }[]; reload: () => void }) {
  const app = useApp();
  const lang = getLang();
  const [content, setContent] = useState<Content>(site.content);
  const [images, setImages] = useState<Record<string, { url: string }>>(imageMap(site.images));
  const [meta, setMeta] = useState({ unpublished: !!site.unpublished_changes, version: site.version as number | null, at: site.published_at as string | null });
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string> | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const [post, setPost] = useState(false);
  const sc = site.schema;
  const val = (path: string) => { const v = getIn(content, path); return v === null || v === undefined ? '' : String(v); };
  const edit = (path: string, v: unknown) => { setContent((c) => setIn(c, path, v)); setDirty(true); };
  const err = (path: string) => errors?.[path];

  async function save(): Promise<boolean> {
    setBusy('save'); setErrors(null);
    try {
      const res = await app.engine.write('PUT', 'site', { content }, { online: true });
      setContent(res.data.content); setImages(imageMap(res.data.images)); setMeta((m) => ({ ...m, unpublished: !!res.data.unpublished_changes })); setDirty(false);
      return true;
    } catch (e: any) {
      if (e?.errors) { setErrors(errorMap(e.errors)); toast(e.message); } else toast(msg(e));
      return false;
    } finally { setBusy(''); }
  }
  async function onSave() { if (await save()) toast(t('ws_saved')); }
  function publish() {
    Alert.alert(t('ws_publish_q'), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('ws_publish'), onPress: () => { void (async () => {
      if (dirty && !(await save())) return;
      setBusy('publish');
      try { await app.engine.write('POST', 'site/publish', {}, { online: true }); toast(t('ws_published')); reload(); } catch (e) { toast(msg(e)); } finally { setBusy(''); }
    })(); } }]);
  }
  function restore(n: number) {
    Alert.alert(t('ws_restore_q', { n }), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('ws_restore'), onPress: () => { app.engine.write('POST', `site/revert/${n}`, {}, { online: true }).then(() => { toast(t('ws_restored')); reload(); }, (e) => toast(msg(e))); } }]);
  }
  async function choosePhoto(path: string) {
    try {
      const a = await pickImage();
      if (!a) return;
      toast(t('ws_uploading'));
      const ctx = ImageManipulator.ImageManipulator.manipulate(a.uri);
      const big = Math.max(a.width, a.height) > 1600;
      const img = await (big ? (a.width >= a.height ? ctx.resize({ width: 1600 }) : ctx.resize({ height: 1600 })) : ctx).renderAsync();
      const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
      const res = await app.engine.write('POST', 'site/images', {}, { online: true, files: [{ field: 'image', uri: out.uri, name: 'photo.jpg', type: 'image/jpeg' }] });
      setImages((m) => ({ ...m, [res.data.id]: { url: res.data.url } })); edit(path, res.data.id);
    } catch (e) { toast(msg(e)); }
  }
  const photoOf = (id: unknown) => (id ? images[String(id)]?.url : undefined);

  const textField = (k: string, f: any) => (
    <View key={k} style={{ gap: 2 }}>
      <Text style={{ fontWeight: '700', color: color.ink }}>{fieldLabel(k, f.label, lang)}</Text>
      <Field label={t('ws_en')} value={val(`texts.${k}.en`)} onChangeText={(v) => edit(`texts.${k}.en`, v)} multiline={f.long} numberOfLines={f.long ? 4 : 1} maxLength={f.max} error={err(`texts.${k}.en`)} testID={`w_texts_${k}_en`} />
      <Field label={t('ws_ar')} value={val(`texts.${k}.ar`)} onChangeText={(v) => edit(`texts.${k}.ar`, v)} multiline={f.long} numberOfLines={f.long ? 4 : 1} maxLength={f.max} error={err(`texts.${k}.ar`)} />
    </View>
  );
  const photoBox = (path: string, label: string) => {
    const url = photoOf(getIn(content, path));
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.sm }}>
        {url ? <Image source={{ uri: url }} style={{ width: 64, height: 64, borderRadius: 12 }} contentFit="cover" accessibilityLabel={label} /> : <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' }}><Icon name="file" size={22} tint={color.muted} /></View>}
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{label}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button testID={`photo-${path}`} kind="ghost" title={t('ws_choose')} onPress={() => void choosePhoto(path)} disabled={!app.online} />
            {getIn(content, path) ? <Button kind="ghost" title={t('ws_remove')} onPress={() => edit(path, null)} /> : null}
          </View>
        </View>
      </View>
    );
  };
  const pair = (base: string, en: string, ar: string, o: { long?: boolean; max?: number } = {}) => (
    <>
      <Field label={t(en)} value={val(`${base}_en`)} onChangeText={(v) => edit(`${base}_en`, v)} multiline={o.long} numberOfLines={o.long ? 3 : 1} maxLength={o.max} error={err(`${base}_en`)} />
      <Field label={t(ar)} value={val(`${base}_ar`)} onChangeText={(v) => edit(`${base}_ar`, v)} multiline={o.long} numberOfLines={o.long ? 3 : 1} maxLength={o.max} error={err(`${base}_ar`)} />
    </>
  );
  const fieldsOf: Record<ListName, (b: string) => React.ReactNode> = {
    projects: (b) => (
      <>
        {pair(`${b}.title`, 'f_title_en', 'f_title_ar', { max: 150 })}
        <SelectField label={t('f_category')} value={val(`${b}.category`)} options={sc.categories.map((c: string) => ({ value: c, label: t(`cat_${c}`) }))} onChange={(v) => edit(`${b}.category`, v)} />
        {pair(`${b}.location`, 'f_location_en', 'f_location_ar', { max: 150 })}
        <Field label={t('f_year')} value={val(`${b}.year`)} onChangeText={(v) => edit(`${b}.year`, v.replace(/\D/g, ''))} maxLength={4} keyboardType="number-pad" error={err(`${b}.year`)} />
        <Field label={t('f_ben')} value={val(`${b}.beneficiaries`)} onChangeText={(v) => edit(`${b}.beneficiaries`, v.replace(/\D/g, ''))} maxLength={9} keyboardType="number-pad" error={err(`${b}.beneficiaries`)} />
        {pair(`${b}.sponsor`, 'f_sponsor_en', 'f_sponsor_ar', { max: 100 })}
      </>
    ),
    team: (b) => (
      <>
        {pair(`${b}.name`, 'f_name_en', 'f_name_ar', { max: 100 })}
        {pair(`${b}.role`, 'f_role_en', 'f_role_ar', { max: 100 })}
        {pair(`${b}.bio`, 'f_bio_en', 'f_bio_ar', { long: true, max: 400 })}
        <SelectField label={t('f_who')} value={val(`${b}.user_id`)} options={[{ value: '', label: t('f_who_none') }, ...people.map((p) => ({ value: String(p.id), label: `${p.name}${p.role_label ? ` · ${p.role_label}` : ''}` }))]} onChange={(v) => edit(`${b}.user_id`, v ? Number(v) : null)} />
        <Body muted>{t('f_who_note')}</Body>
      </>
    ),
    news: (b) => (
      <>
        {pair(`${b}.title`, 'f_title_en', 'f_title_ar', { max: 150 })}
        {pair(`${b}.summary`, 'f_summary_en', 'f_summary_ar', { long: true, max: 600 })}
        <DateField label={t('f_date')} value={val(`${b}.date`)} onChange={(v) => edit(`${b}.date`, v)} error={err(`${b}.date`)} required />
      </>
    ),
  };
  const list = (name: ListName, title: string) => {
    const arr: any[] = (content as any)[name] ?? [];
    return (
      <Card key={name}>
        <Text style={H}>{title}</Text>
        {arr.length === 0 ? <Body muted>{t('ws_empty')}</Body> : arr.map((it, i) => {
          const base = `${name}.${i}`;
          return (
            <View key={base} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: color.line, paddingTop: i ? space.sm : 0 }}>
              <Pressable testID={`item-${base}`} accessibilityRole="button" accessibilityState={{ expanded: !!open[base] }} onPress={() => setOpen((o) => ({ ...o, [base]: !o[base] }))} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 }}>
                {photoOf(it.photo) ? <Image source={{ uri: photoOf(it.photo) }} style={{ width: 36, height: 36, borderRadius: 8 }} contentFit="cover" accessibilityLabel={t('ws_photo')} /> : null}
                <Text style={{ flex: 1, fontWeight: '600', color: color.ink }}>{itemTitle(it, lang) || t('ws_untitled')}</Text>
                {!isVisible(it) ? <Chip text="·" /> : null}
                <View style={{ transform: [{ rotate: open[base] ? '90deg' : '0deg' }] }}><Icon name="chev" size={16} tint={color.muted} /></View>
              </Pressable>
              {open[base] ? (
                <View>
                  {fieldsOf[name](base)}
                  {photoBox(`${base}.photo`, t('ws_photo'))}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '600', color: color.ink }}>{t('ws_visible')}</Text>
                    <Switch accessibilityLabel={t('ws_visible')} value={isVisible(it)} onValueChange={(v) => edit(`${base}.visible`, v)} trackColor={{ true: color.lime }} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
                    <View style={{ flex: 1 }}><Button kind="ghost" title={t('ws_up')} disabled={i === 0} onPress={() => { setContent((c) => ({ ...c, [name]: moveItem((c as any)[name], i, -1) })); setOpen({ [`${name}.${i - 1}`]: true }); setDirty(true); }} /></View>
                    <View style={{ flex: 1 }}><Button kind="ghost" title={t('ws_down')} disabled={i === arr.length - 1} onPress={() => { setContent((c) => ({ ...c, [name]: moveItem((c as any)[name], i, 1) })); setOpen({ [`${name}.${i + 1}`]: true }); setDirty(true); }} /></View>
                    <View style={{ flex: 1 }}><Button testID={`del-${base}`} kind="ghost" title={t('ws_remove')} onPress={() => { setContent((c) => ({ ...c, [name]: removeItem((c as any)[name], i) })); setOpen({}); setDirty(true); }} /></View>
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
        <Button testID={`add-${name}`} title={`+ ${t('ws_add')}`} onPress={() => { setContent((c) => ({ ...c, [name]: [...((c as any)[name] ?? []), emptyItem(name)] })); setOpen({ [`${name}.${arr.length}`]: true }); setDirty(true); }} />
      </Card>
    );
  };

  const pub = meta.version ? `${t('ws_pub', { n: meta.version })}${meta.at ? ` · ${t('ws_at', { d: new Date(meta.at).toLocaleString(locale()) })}` : ''}` : t('ws_never');
  const state = dirty ? t('ws_unsaved') : meta.unpublished ? t('ws_draft_changes') : t('ws_in_sync');
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }} keyboardShouldPersistTaps="handled">
      <H1>{t('ws_title')}</H1>
      <Body muted>{t('ws_note')}</Body>
      {errors ? <Card><Text style={{ fontWeight: '700', color: color.danger }}>{t('ws_fix')}</Text>{Object.entries(errors).map(([k, m]) => <Text key={k} style={{ color: color.text }}>{k}: {m}</Text>)}</Card> : null}
      {app.can('site.publish') ? <Card><Text style={H}>{t('wp_title')}</Text><Body muted>{t('wp_note')}</Body><Button testID="postOpen" title={`+ ${t('wp_btn')}`} onPress={() => setPost(true)} disabled={!app.online} /></Card> : null}
      <Card>
        <Text style={H}>{t('ws_status')}</Text>
        <Text style={{ fontWeight: '700', color: color.ink }}>{pub}</Text>
        <Text testID="wsState" style={{ color: dirty || meta.unpublished ? color.danger : color.muted }}>{state}</Text>
        <Button testID="saveDraft" title={t('ws_save')} onPress={() => void onSave()} busy={busy === 'save'} disabled={!app.online || !!busy} />
        {app.can('site.publish') ? <Button testID="publish" kind="ghost" title={t('ws_publish')} onPress={publish} busy={busy === 'publish'} disabled={!app.online || !!busy} /> : null}
      </Card>

      {Object.keys(sc.groups).map((g) => (
        <Card key={g}>
          <Text style={H}>{fieldLabel(g, sc.groups[g], lang)}</Text>
          {Object.keys(sc.texts).filter((k) => sc.texts[k].group === g).map((k) => textField(k, sc.texts[k]))}
          {g === 'president' ? photoBox('images.president_photo', t('ws_president_photo')) : null}
        </Card>
      ))}
      <Card>
        <Text style={H}>{t('ws_numbers')}</Text>
        {Object.keys(sc.numbers).map((k) => <Field key={k} label={fieldLabel(k, sc.numbers[k].label, lang)} value={val(`numbers.${k}`)} onChangeText={(v) => edit(`numbers.${k}`, v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={8} error={err(`numbers.${k}`)} testID={`w_numbers_${k}`} />)}
      </Card>
      <Card>
        <Text style={H}>{t('ws_contact')}</Text>
        {Object.keys(sc.singles).map((k) => { const f = sc.singles[k]; return <Field key={k} label={fieldLabel(k, f.label, lang)} value={val(`singles.${k}`)} onChangeText={(v) => edit(`singles.${k}`, v)} autoCapitalize="none" keyboardType={f.type === 'email' ? 'email-address' : f.type === 'url' ? 'url' : 'default'} maxLength={200} error={err(`singles.${k}`)} testID={`w_singles_${k}`} />; })}
      </Card>
      {list('projects', t('ws_projects'))}
      {list('team', t('ws_team'))}
      {list('news', t('ws_news'))}
      {site.versions?.length ? (
        <Card>
          <Text style={H}>{t('ws_versions')}</Text>
          {site.versions.map((v: any) => (
            <View key={v.version} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
              <View><Text style={{ fontWeight: '700', color: color.ink }}>#{v.version}</Text><Text style={{ color: color.muted, fontSize: 13 }}>{new Date(v.at).toLocaleString(locale())}</Text></View>
              <Button testID={`restore-${v.version}`} kind="ghost" title={t('ws_restore')} onPress={() => restore(v.version)} />
            </View>
          ))}
        </Card>
      ) : null}
      {post ? <PostSheet onClose={() => setPost(false)} onDone={() => { setPost(false); toast(t('wp_done')); reload(); }} /> : null}
    </ScrollView>
  );
}

function PostSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [f, setF] = useState({ te: '', ta: '', se: '', sa: '' });
  const [photo, setPhoto] = useState<{ id: number; url: string } | null>(null);
  const [m, setM] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  async function pick() {
    try {
      const a = await pickImage(0.85);
      if (!a) return;
      const res = await app.engine.write('POST', 'site/images', {}, { online: true, files: [{ field: 'image', uri: a.uri, name: 'photo.jpg', type: 'image/jpeg' }] });
      setPhoto({ id: res.data.id, url: res.data.url });
    } catch (e) { setM(msg(e)); }
  }
  async function go() {
    setM('');
    if (!f.te.trim() && !f.ta.trim()) { setM(t('wp_need')); return; }
    try { await app.engine.write('POST', 'site/posts', { title_en: f.te.trim(), title_ar: f.ta.trim(), summary_en: f.se.trim(), summary_ar: f.sa.trim(), photo: photo ? photo.id : null }, { online: true }); onDone(); } catch (e) { setM(msg(e)); }
  }
  return (
    <Sheet visible title={t('wp_title')} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
        <Field label={t('wp_t_en')} value={f.te} onChangeText={set('te')} maxLength={150} testID="pTe" />
        <Field label={t('wp_t_ar')} value={f.ta} onChangeText={set('ta')} maxLength={150} />
        <Field label={t('wp_s_en')} value={f.se} onChangeText={set('se')} multiline numberOfLines={3} maxLength={600} />
        <Field label={t('wp_s_ar')} value={f.sa} onChangeText={set('sa')} multiline numberOfLines={3} maxLength={600} />
        {photo ? <Image source={{ uri: photo.url }} style={{ width: 96, height: 96, borderRadius: radius.sm }} contentFit="cover" accessibilityLabel={t('ws_photo')} /> : null}
        <Button kind="ghost" title={t('wp_photo')} onPress={() => void pick()} />
        {m ? <Banner kind="bad" text={m} /> : null}
      </ScrollView>
      <Button testID="postGo" title={t('wp_post')} onPress={() => void go()} disabled={!app.online} />
    </Sheet>
  );
}
