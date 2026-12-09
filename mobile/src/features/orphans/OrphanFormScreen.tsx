import { Progress, ProgressFilledTrack } from '../../components/ui/progress';
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import type { FileRef } from '../../data/types';
import { getLang, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, SelectField } from '../../ui/extra';
import { Banner, Body, Button, Card, BigText, FormHead } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { FormFields, groupNote } from './FormFields';
import { PhotoPicker } from './PhotoPicker';
import { buildBody, firstStepWith, fieldLabel, fullName, GROUPS, mapErrors, STATUSES, valuesFrom, type Values } from './form';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

let tmp = 0;

/** Add an orphan (queued offline) or edit all of one (needs a connection, as in the PWA): one step per group of the Dar Al Ber form. */
export function OrphanFormScreen({ id }: { id?: number }) {
  const nav = useNav();
  const edit = id !== undefined;
  const r = useResource<any>(edit ? `children/${id}` : null);
  if (edit && !r.data) return <View style={{ flex: 1 }}><BackBar title={t('o_edit')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? ''} />}</View>;
  return <Wizard id={id} initial={edit ? valuesFrom(r.data.details) : valuesFrom(undefined)} status={edit ? r.data.status : undefined} />;
}

function Wizard({ id, initial, status: initialStatus }: { id?: number; initial: Values; status?: string }) {
  const app = useApp();
  const nav = useNav();
  const lang = getLang();
  const edit = id !== undefined;
  const [values, setValues] = useState<Values>(initial);
  const [status, setStatus] = useState(initialStatus ?? 'active');
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<FileRef | null>(null);
  const [picker, setPicker] = useState(false);
  const last = GROUPS.length - 1;
  const group = GROUPS[step];
  const set = (k: string, v: string) => { setValues((p) => ({ ...p, [k]: v })); if (errors[k]) setErrors((e) => { const n = { ...e }; delete n[k]; return n; }); };
  const title = t(edit ? 'o_edit' : 'add_title');

  function next() {
    // the first step needs a first name in Arabic or English
    if (step === 0 && !values.child_first_en?.trim() && !values.child_first_ar?.trim()) { setErrors({ child_first_en: t('required') }); return; }
    setStep(step + 1);
  }

  async function save() {
    setFormErr(''); setErrors({});
    const res = buildBody(values, edit, edit ? status : undefined);
    if ('error' in res) {
      setErrors({ [res.error.field]: res.error.message });
      if (res.error.field === 'bank_holder') { setStep(GROUPS.findIndex((g) => g.id === 'bank')); setFormErr(res.error.message); } else setStep(0);
      return;
    }
    setBusy(true);
    try {
      if (edit) {
        await app.engine.write('PATCH', `children/${id}`, res.body, { online: true });
        toast(t('p_saved'));
        nav.pop();
        return;
      }
      const nameEn = fullName(values, 'child', 'en'); const nameAr = fullName(values, 'child', 'ar');
      const created = await app.engine.write('POST', 'children', res.body, {
        label: `${t('add_child')}: ${nameEn || nameAr}`,
        optimistic: () => app.engine.patchCache('children?', (p, path) => {
          if (/[?&]page=/.test(path) || !Array.isArray(p.data)) return undefined;
          const item = { id: -(++tmp) - (Date.now() % 100000), ref: '…', name_en: nameEn || nameAr, name_ar: nameAr || null, guardian: null, pay_type: (res.body as any).pay_type, monthly_amount: 0, bank_verified: null, status: 'pending', _pending: true };
          return { ...p, data: p.data.concat([item]) };
        }),
      });
      let photoFailed = '';
      if (photo) {
        try {
          if (created.queued) await app.engine.write('POST', 'children/{id}/photos', {}, { label: `${t('p_add_photo')}: ${nameEn || nameAr}`, files: [photo], after: created.itemId });
          else await app.engine.write('POST', `children/${created.data.id}/photos`, {}, { label: `${t('p_add_photo')}: ${nameEn || nameAr}`, files: [photo] });
        } catch (e: any) { photoFailed = e?.message || ''; }
      }
      toast(photoFailed ? `${t('child_saved')}. ${photoFailed}` : created.queued ? t('phone_saved') : t('child_saved'));
      nav.pop();
    } catch (e: any) {
      setBusy(false);
      if (e?.offline) { setFormErr(t('p_conn')); return; }
      const m = mapErrors(e?.errors);
      if (Object.keys(m).length) { setErrors(m); const i = firstStepWith(Object.keys(m)); if (i >= 0) setStep(i); } else setFormErr(e?.message ?? '');
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={title} onBack={() => (step > 0 ? setStep(step - 1) : nav.pop())} />
      <BigText.Provider value>
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <FormHead />
        <View className="flex-row items-center gap-3">
          <Progress value={((step + 1) / GROUPS.length) * 100} size="sm" className="flex-1 bg-fill rounded-full"><ProgressFilledTrack className="bg-accent rounded-full" /></Progress>
          <Text style={{ color: color.muted, fontSize: 15, fontWeight: '600' }}>{step + 1} / {GROUPS.length}</Text>
        </View>
        <Card>
          <Text accessibilityRole="header" style={{ fontSize: 24, lineHeight: 31, fontWeight: '700', color: color.ink, marginBottom: space.md }}>{fieldLabel(group, lang)}</Text>
          {edit && step === 0 ? (
            <SelectField label={t('f_status')} value={status} options={STATUSES.map((s) => ({ value: s[0], label: lang === 'ar' ? s[2] : s[1] }))} onChange={setStatus} />
          ) : null}
          {groupNote(group, lang) ? <Body muted style={{ fontSize: 17, lineHeight: 25 }}>{groupNote(group, lang)}</Body> : null}
          <FormFields group={group} values={values} onChange={set} errors={errors} />
          {!edit && step === last ? (
            <View style={{ marginTop: space.sm, gap: space.sm }}>
              <Text style={{ fontWeight: '700', color: color.ink }}>{t('sec_photos')}</Text>
              {photo ? <Image source={{ uri: photo.uri }} style={{ width: 120, height: 160, borderRadius: 12 }} contentFit="cover" accessibilityLabel={t('ws_photo')} /> : null}
              <Button kind="ghost" testID="addPhoto" title={t('p_add_photo')} onPress={() => setPicker(true)} />
            </View>
          ) : null}
        </Card>
        {formErr ? <Banner kind="bad" text={formErr} /> : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Button kind="ghost" title={step === 0 ? t('cancel') : t('p_back')} onPress={() => (step === 0 ? nav.pop() : setStep(step - 1))} /></View>
          <View style={{ flex: 1 }}>
            {step < last ? <Button testID="next" title={t('wz_next')} onPress={next} /> : <Button testID="save" title={t('save')} onPress={save} busy={busy} />}
          </View>
        </View>
      </AppScroll>
      </BigText.Provider>
      <PhotoPicker visible={picker} onClose={() => setPicker(false)} onUse={(f) => { setPhoto(f); }} />
    </View>
  );
}
