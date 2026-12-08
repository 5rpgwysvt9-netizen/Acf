import React from 'react';
import {  } from 'react-native';
import { Text } from '../ui/AppText';
import { useApp } from '../app/runtime';
import { MENU } from '../auth/menu';
import { t } from '../i18n';
import { Body, Card, H1, Row } from '../ui/kit';
import { color, space } from '../ui/theme';
import { PullRefresh } from '../ui/PullRefresh';
import { AppScroll } from '../ui/AppScroll';

/** Phase 1 placeholder for every section: real screens arrive phase by phase (see handoff/docs/09-build-plan.md). */
export function HomeScreen({ section, onOpen }: { section: string; onOpen: (id: string) => void }) {
  const app = useApp();
  const item = MENU.find((m) => m.id === section);
  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 120 }}>
      <H1>{item ? t(item.label) : t('n_home')}</H1>
      {section === 'dashboard' ? (
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 18, color: color.ink }}>{app.user?.name}</Text>
          <Body muted>{app.user?.role}</Body>
          {(app.user?.permissions ?? []).length === 0 ? <Body muted>{t('none')}</Body> : null}
          {MENU.filter((m) => m.id !== 'dashboard' && (!m.perm || m.perm.split('|').some(app.can))).map((m) => <Row key={m.id} icon={m.icon} title={t(m.label)} onPress={() => onOpen(m.id)} />)}
        </Card>
      ) : (
        <Card><Body muted>{t('loading')}</Body></Card>
      )}
    </AppScroll>
  );
}
