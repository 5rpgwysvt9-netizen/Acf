import React, { useEffect } from 'react';
import { useApp } from '../app/runtime';
import { LoginScreen } from '../features/LoginScreen';
import { NewDeviceSheet } from '../features/NewDeviceSheet';
import { WelcomeScreen } from '../features/WelcomeScreen';
import { listenForNewToken, listenForTaps, registerPush, setBadge, setupForeground } from '../features/notifications/push';
import { Shell } from './Shell';

/** Signed in and past the welcome step: ask for push permission, send this phone's token, and open the link of a tapped push. */
function PushSetup() {
  const app = useApp();
  const { engine, setNotices } = app;
  useEffect(() => {
    // a push means "something changed": refresh the bell's number
    const offFg = setupForeground(() => { engine.get<{ total?: number }>('notices/count', { cache: false }).then((r) => setNotices(r.data?.total ?? 0), () => undefined); });
    const offTap = listenForTaps();
    const offTok = listenForNewToken(engine);
    return () => { offFg(); offTap(); offTok(); };
  }, [engine, setNotices]);
  useEffect(() => { if (app.online) void registerPush(app.engine); }, [app.online, app.engine, app.user?.id]);
  useEffect(() => { setBadge(app.notices); }, [app.notices]);
  return null;
}

export function Root() {
  const app = useApp();
  if (!app.user) return <LoginScreen />;
  if (app.user.must_change_password) return <WelcomeScreen />;
  return (<><Shell /><NewDeviceSheet /><PushSetup /></>);
}
