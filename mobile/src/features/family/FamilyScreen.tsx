import React from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useResource } from '../../data/useResource';
import { personName, t } from '../../i18n';
import { Empty, Loading, StaleNote } from '../../ui/extra';
import { Body, Card, Chip, H1, Row } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';

interface Kid { id: number; ref: string; external_no?: string | null; name_en: string; name_ar?: string | null; grade?: string | null; age?: number | null; is_self?: boolean; documents: { type: string; on_file: boolean }[] }

/** What an orphan or family account sees: their own record and which papers are on file. */
export function FamilyScreen() {
  const r = useResource<Kid[]>('my/family');
  const list = r.data;
  const me = !!list?.some((c) => c.is_self);
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
      <View><H1>{t(me ? 'fam_me' : 'fam_title')}</H1>{me ? <Body muted>{t('fam_tip')}</Body> : null}</View>
      <StaleNote stale={r.stale} />
      {!list ? (r.loading ? <Loading /> : <StatusScreen text={r.error} onRetry={r.reload} />) : list.length === 0 ? <Empty text={t('fam_none')} /> : list.map((c) => (
        <Card key={c.id}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{personName(c)}</Text>
          <Text style={{ color: color.muted }}>{[c.ref, c.external_no ? `#${c.external_no}` : '', c.age != null ? t('fam_age', { n: c.age }) : '', c.grade].filter(Boolean).join(' · ')}</Text>
          <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.md }}>{t('fam_docs')}</Text>
          {c.documents.map((d) => <Row key={d.type} title={t(`d_${d.type}`)} trailing={<Chip text={t(d.on_file ? 'doc_on' : 'doc_missing')} kind={d.on_file ? 'ok' : 'bad'} />} />)}
        </Card>
      ))}
    </ScrollView>
  );
}
