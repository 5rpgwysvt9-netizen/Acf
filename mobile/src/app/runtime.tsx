import * as SecureStore from 'expo-secure-store';
import * as Updates from 'expo-updates';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createRequest } from '../api/client';
import { API_BASE, DEFAULT_PARTNER, DEVICE_NAME } from '../config';
import { Connectivity } from '../data/connectivity';
import { Engine, failOf } from '../data/engine';
import { Session, type SecretStore } from '../data/session';
import { SqliteStore } from '../data/sqliteStore';
import { ApiError, type SyncState, type User } from '../data/types';
import { getLang, onLangChange, setLang, t, type Lang } from '../i18n';

const secure: SecretStore = {
  get: (k) => SecureStore.getItemAsync(k),
  set: (k, v) => SecureStore.setItemAsync(k, v),
  del: (k) => SecureStore.deleteItemAsync(k),
};

export interface NewDevice { system?: string; browser?: string; ip?: string; time?: string; [k: string]: unknown }

export interface AppApi {
  ready: boolean;
  lang: Lang;
  user: User | null;
  online: boolean;
  sync: SyncState;
  newDevice: NewDevice | null;
  engine: Engine;
  can: (p: string) => boolean;
  signIn: (login: string, password: string, remember: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  changeLanguage: (l: Lang) => Promise<void>;
  trustThisDevice: () => Promise<void>;
  dismissNewDevice: () => void;
  refreshMe: () => Promise<void>;
  partner: string;
}

const Ctx = createContext<AppApi | null>(null);
export const useApp = () => { const v = useContext(Ctx); if (!v) throw new Error('AppProvider missing'); return v; };

const EMPTY: SyncState = { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false };

function uid() {
  const a = new Uint8Array(16);
  for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);   // replaced by expo-crypto below when available
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const bump = useCallback((_f?: (n: number) => number) => setVersion((n) => n + 1), []);
  const [sync, setSync] = useState<SyncState>(EMPTY);
  const [online, setOnline] = useState(true);
  const [newDevice, setNewDevice] = useState<NewDevice | null>(null);
  const ref = useRef<{ store: SqliteStore; session: Session; engine: Engine; net: Connectivity } | null>(null);

  useEffect(() => {
    let off: (() => void)[] = [];
    (async () => {
      const store = await SqliteStore.open();
      const session = new Session(secure, store);
      await session.load();
      const lg = await store.metaGet<Lang>('lang');
      if (lg) setLang(lg);
      const request = createRequest({ base: () => API_BASE, token: () => session.token, deviceToken: () => session.deviceToken, partner: () => session.partner });
      const net = new Connectivity(request);
      const engine = new Engine({ store, request, getUser: () => session.user, getPartner: () => session.partner || DEFAULT_PARTNER, isOnline: () => net.online, uid });
      ref.current = { store, session, engine, net };
      off.push(engine.onChange(setSync));
      off.push(net.onChange((v) => { setOnline(v); void engine.emit(); if (v) { void engine.sync(); void refreshMeInternal(); } }));
      off.push(onLangChange(() => bump()));
      const app = AppState.addEventListener('change', (st) => { if (st === 'active') void engine.sync(); });
      off.push(() => app.remove());
      const timer = setInterval(() => { void engine.state().then((s) => { if (s.waiting > 0) void engine.sync(); }); }, 30000);
      off.push(() => clearInterval(timer));
      net.start();
      off.push(() => net.stop());
      setSync(await engine.state());
      setReady(true);
      setTimeout(() => { void engine.sync(); }, 600);
    })();
    return () => { off.forEach((f) => f()); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshMeInternal() {
    const r = ref.current; if (!r?.session.token || !r.net.online) return;
    try {
      const res = await createRequest({ base: () => API_BASE, token: () => r.session.token, deviceToken: () => r.session.deviceToken, partner: () => r.session.partner })('GET', 'me');
      if (res.ok && res.json?.data) { await r.session.updateUser(res.json.data); await r.engine.markExpired(false); bump(); }
      else if (res.status === 401) await r.engine.markExpired(true);
    } catch { /* offline: keep what we have */ }
  }

  const api = useMemo<AppApi | null>(() => {
    const r = ref.current;
    if (!r) return null;
    const { session, engine, net, store } = r;
    const request = createRequest({ base: () => API_BASE, token: () => session.token, deviceToken: () => session.deviceToken, partner: () => session.partner });
    return {
      ready, lang: getLang(), user: session.user, online, sync, newDevice, engine, partner: session.partner || DEFAULT_PARTNER,
      can: (p) => session.can(p),
      async signIn(login, password, remember) {
        if (!net.online && !(await net.probe())) throw new ApiError(t('login_offline'));
        let res;
        try { res = await request('POST', 'login', { login, password, device_name: DEVICE_NAME, remember }); }
        catch { throw new ApiError(t('login_offline')); }
        if (res.status === 429) throw new ApiError(t('login_locked'));
        if (!res.ok) { const e = failOf(res); if (res.status === 401 || res.status === 422) e.message = t('login_fail'); throw e; }
        const d = res.json.data;
        if (d.device_token) await session.setDeviceToken(d.device_token);
        const different = await session.signIn(d.token, d.user, remember);
        if (different) await engine.wipeAll();
        await engine.markExpired(false);
        setNewDevice(d.device && !d.device.trusted ? d.device : null);
        void engine.sync();
        bump();
      },
      async signOut() {
        if (net.online && session.token) { try { await request('POST', 'logout', undefined, { timeout: 4000 }); } catch { /* sign out locally anyway */ } }
        await engine.wipeAll();
        await session.clear();
        setNewDevice(null);
        bump();
      },
      async changeLanguage(l) {
        const rtlChanged = setLang(l);
        await store.metaSet('lang', l);
        if (rtlChanged) { try { await Updates.reloadAsync(); } catch { /* dev client: the user restarts the app */ } }
      },
      async trustThisDevice() {
        const res = await engine.write('POST', 'me/devices/new', {}, { online: true });
        const tok = res.data?.device_token;
        if (tok) await session.setDeviceToken(tok);
        setNewDevice(null);
      },
      dismissNewDevice: () => setNewDevice(null),
      async refreshMe() { await refreshMeInternal(); },
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, online, sync, newDevice, version]);

  if (!ready || !api) return null;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
