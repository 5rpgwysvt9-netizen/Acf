import React, { useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';
import { useApp } from '../app/runtime';
import { refreshAll } from '../data/refresh';
import { color } from './theme';

/** What a pull does: load every screen part again from the server, and send anything waiting. */
export function usePullRefresh() {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await Promise.all([refreshAll(), app.online ? app.engine.sync() : Promise.resolve()]); } finally { setBusy(false); }
  }
  return { busy, go };
}

/**
 * Pull down on a screen to load it again. Use as `refreshControl={<PullRefresh />}`.
 * The props the scroll view passes in (on Android it wraps the list) are handed on.
 */
export function PullRefresh(props: Partial<RefreshControlProps>) {
  const { busy, go } = usePullRefresh();
  return <RefreshControl {...props} refreshing={busy} onRefresh={() => void go()} tintColor={color.brand} colors={[color.brand]} />;
}
