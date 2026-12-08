import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar } from '../../ui/extra';
import { Body } from '../../ui/kit';
import { PullRefresh } from '../../ui/PullRefresh';
import { color, space } from '../../ui/theme';
import { IGroup, IRow } from '../settings/IosList';
import { AccountsSheet } from './AccountsSheet';
import { AppScroll } from '../../ui/AppScroll';

/** The permissions that make the gear on the Orphans list appear. */
export const ORPHAN_TOOL_PERMS = ['applications.review', 'updates.review', 'reports.view', 'orphans.accounts', 'children.create'];

/**
 * Orphans settings: the tools of the orphans department that used to sit in the menu (Applications, Photo updates, Reports) and the orphan accounts.
 * Only what the person may use is listed; the counts come from the dashboard and are left out when that request fails.
 * "Import from Excel" and "Update from the form sheets" are web sheets and stay on the website for now.
 */
export function OrphansSettingsScreen() {
  const app = useApp();
  const nav = useNav();
  const dash = useResource<{ applications?: { new: number }; photo_updates?: { pending: number; due: number } }>('dashboard');
  const [accts, setAccts] = useState(false);
  const d = dash.data;
  const places = [
    app.can('applications.review') ? { id: 'applications', icon: 'file', label: t('n_apps'), value: d?.applications ? t('os_new', { n: d.applications.new }) : undefined } : null,
    app.can('updates.review') ? { id: 'photoupdates', icon: 'camera', label: t('n_photoup'), value: d?.photo_updates ? t('os_pu', { p: d.photo_updates.pending, d: d.photo_updates.due }) : undefined } : null,
    app.can('reports.view') ? { id: 'reports', icon: 'file', label: t('n_rep'), value: undefined } : null,
  ].filter(Boolean) as { id: string; icon: string; label: string; value?: string }[];
  const tools = app.can('orphans.accounts');
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('os_title')} onBack={nav.pop} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <Body muted>{t('os_sub')}</Body>
        {places.length ? (
          <IGroup title={t('os_places')}>
            {places.map((p) => <IRow key={p.id} testID={`os-${p.id}`} label={p.label} icon={p.icon} value={p.value} chevron onPress={() => nav.openSection(p.id)} />)}
          </IGroup>
        ) : null}
        {tools ? <IGroup title={t('os_tools')}><IRow testID="os-accounts" label={t('acc_btn')} icon="users" chevron onPress={() => setAccts(true)} /></IGroup> : null}
        {!places.length && !tools ? <Text style={{ color: color.muted }}>{t('os_none')}</Text> : <Text style={{ color: color.muted, fontSize: 13 }}>{t('os_later')}</Text>}
      </AppScroll>
      {accts ? <AccountsSheet onClose={() => setAccts(false)} /> : null}
    </View>
  );
}
