import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { SCHEMA } from './fields';
import { FieldRows, useDyn } from './kit';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

/** A curriculum: its details (tap to edit), its units (add, rename, remove) and the teachers following it. Needs a connection. */
export function CurriculumScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const lang = getLang();
  const dyn = useDyn();
  const r = useResource<any>(`edu/curricula/${id}`);
  const [unit, setUnit] = useState<{ id?: number; en: string; ar: string } | null>(null);
  const d = r.data;
  const can = app.can('education.manage');
  if (!d) return <View style={{ flex: 1 }}><BackBar title={t('cu_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={app.online ? r.error ?? '' : t('edu_conn')} />}</View>;
  const title = lang === 'ar' && d.title_ar ? d.title_ar : d.title_en;
  const fail = (e: any) => toast(e?.offline ? t('edu_conn') : e?.message ?? '');
  function remove(uid: number) {
    Alert.alert(t('cu_rm_q'), '', [{ text: t('p_cancel'), style: 'cancel' }, { text: t('discard'), style: 'destructive', onPress: () => { app.engine.write('DELETE', `edu/units/${uid}`, undefined, { online: true }).then(r.reload, fail); } }]);
  }
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={title} onBack={nav.pop} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <Card><Text style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{title}</Text><Text style={{ color: color.muted }}>{d.source || ''}{d.level ? ` · ${d.level}` : ''}</Text></Card>
        <Card><Text style={H}>{t('cu_title')}</Text><FieldRows fields={SCHEMA.curriculum} data={d} path={`edu/curricula/${id}`} canEdit={can} dyn={dyn} onSaved={r.reload} /></Card>
        <Card>
          <Text style={H}>{t('cu_units')} · {d.units.length}</Text>
          {d.units.length === 0 ? <Body muted>{t('cu_none_u')}</Body> : d.units.map((u: any, i: number) => (
            <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}><Row title={`${i + 1}. ${lang === 'ar' && u.title_ar ? u.title_ar : u.title_en}`} /></View>
              {can ? (
                <>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('cu_edit_unit')} onPress={() => setUnit({ id: u.id, en: u.title_en, ar: u.title_ar ?? '' })} style={{ padding: 8 }}><Icon name="edit" size={20} /></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="×" onPress={() => remove(u.id)} style={{ padding: 8 }}><Icon name="trash" size={20} /></Pressable>
                </>
              ) : null}
            </View>
          ))}
          {can ? <Button testID="addUnit" kind="ghost" title={`+ ${t('cu_add')}`} onPress={() => setUnit({ en: '', ar: '' })} /> : null}
        </Card>
        <Card>
          <Text style={H}>{t('cu_teachers')} · {d.teachers.length}</Text>
          {d.teachers.length === 0 ? <Body muted>{t('cu_none_t')}</Body> : d.teachers.map((x: any) => <Row key={x.id} title={lang === 'ar' && x.name_ar ? x.name_ar : x.name_en} onPress={() => nav.push({ name: 'teacher', id: x.id })} />)}
        </Card>
      </AppScroll>
      {unit ? <UnitSheet unit={unit} curriculumId={id} onClose={() => setUnit(null)} onSaved={() => { setUnit(null); r.reload(); }} /> : null}
    </View>
  );
}
const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };

function UnitSheet({ unit, curriculumId, onClose, onSaved }: { unit: { id?: number; en: string; ar: string }; curriculumId: number; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [en, setEn] = useState(unit.en);
  const [ar, setAr] = useState(unit.ar);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!en.trim()) { setMsg(t('required')); return; }
    setBusy(true); setMsg('');
    try {
      if (unit.id) await app.engine.write('PATCH', `edu/units/${unit.id}`, { title_en: en.trim(), title_ar: ar.trim() || null }, { online: true });
      else await app.engine.write('POST', `edu/curricula/${curriculumId}/units`, { title_en: en.trim() }, { online: true });
      onSaved();
    } catch (e: any) { setBusy(false); setMsg(e?.offline ? t('edu_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t(unit.id ? 'cu_edit_unit' : 'cu_add')} onClose={onClose}>
      <Field label={t('f_title_en')} value={en} onChangeText={setEn} placeholder={t('cu_unit_ph')} testID="u_en" />
      {unit.id ? <Field label={t('f_title_ar')} value={ar} onChangeText={setAr} /> : null}
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('p_cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveUnit" title={t('p_save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
