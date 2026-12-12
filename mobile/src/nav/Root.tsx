import React, { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useApp } from '../app/runtime';
import { LoginScreen } from '../features/LoginScreen';
import { NewDeviceSheet } from '../features/NewDeviceSheet';
import { WelcomeScreen } from '../features/WelcomeScreen';
import { listenForNewToken, listenForTaps, registerPush, setBadge, setupForeground, type PushDeps } from '../features/notifications/push';
import { Shell } from './Shell';

/** Signed in and past the welcome step: ask for push permission, send this phone's token, and open the link of a tapped push. */
function PushSetup() {
  const app = useApp();
  const { engine, setNotices } = app;
  const deps = useRef<PushDeps>({ engine, userId: app.user?.id, kv: { get: (k) => app.getPref(k), set: (k, v) => app.setPref(k, v) } });
  useEffect(() => {
    // a push means "something changed": refresh the bell's number
    const offFg = setupForeground(() => { engine.get<{ total?: number }>('notices/count', { cache: false }).then((r) => setNotices(r.data?.total ?? 0), () => undefined); });
    const offTap = listenForTaps();
    const offTok = listenForNewToken(() => deps.current);
    return () => { offFg(); offTap(); offTok(); };
  }, [engine, setNotices]);
  // Register after sign-in and when the app comes to the front. Not on every online/offline change: that flooded the server.
  // registerPush itself sends only when something changed (or after 24 h), at most 3 times per session, never while blocked.
  useEffect(() => { deps.current = { engine, userId: app.user?.id, kv: { get: (k) => app.getPref(k), set: (k, v) => app.setPref(k, v) } }; });
  const uid = app.user?.id;
  useEffect(() => {
    if (!uid) return;
    const go = () => { void registerPush(deps.current); };
    const t = setTimeout(go, 3000);
    const fg = AppState.addEventListener('change', (st) => { if (st === 'active') go(); });
    return () => { clearTimeout(t); fg.remove(); };
  }, [uid]);
  useEffect(() => { setBadge(app.notices); }, [app.notices]);
  return null;
}

export function Root() {
  const app = useApp();
  if (!app.user) return <LoginScreen />;
  if (app.user.must_change_password) return <WelcomeScreen />;
  return (<><Shell /><NewDeviceSheet /><PushSetup /></>);
}
