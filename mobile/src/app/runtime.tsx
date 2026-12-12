import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { clearSaved, clearTmp, downloadFile, mimeOf, removeFile, type Downloaded, type DownloadOptions } from '../data/download';
import { addSaved, clearSavedList, listSaved, removeSavedEntry, type SavedFile } from '../data/saved';
import * as Updates from 'expo-updates';
import { adoptA11y, initA11y, type A11y } from '../ui/a11y';
import { applyBrand, cleanBrand, getBrand, pickLang } from '../ui/brand';
import { asDesign, setDesign } from '../ui/design';
import { clearSavedAvatars } from '../ui/TopAvatar';
import { unregisterPush } from '../features/notifications/push';
import { serverBusy } from '../api/retry';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { createRequest } from '../api/client';
import { API_BASE, DEFAULT_PARTNER, DEVICE_NAME } from '../config';
import { Connectivity } from '../data/connectivity';
import { Engine, failOf } from '../data/engine';
import { Session, type SecretStore } from '../data/session';
import { SqliteStore } from '../data/sqliteStore';
import { choosePartner, type Partner } from '../data/partners';
import { prepareOffline } from '../data/prefetch';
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
  /** Changes one of this person's switches (monthly reminders, show amounts, sounds): shown at once, sent to the server (queued when offline). */
  setPreference: (key: string, value: boolean | string) => Promise<void>;
  partner: string;
  partners: Partner[];
  /** Unread chat messages and unread notices (polled while the app is open). */
  unread: number;
  notices: number;
  /** Sets the bell's number (after reading notices). */
  setNotices: (n: number) => void;
  selectPartner: (code: string) => Promise<void>;
  /** A small choice kept on this phone only (for example the sort of a list). */
  getPref: <T>(key: string) => Promise<T | null>;
  setPref: (key: string, value: unknown) => Promise<void>;
  /** Saves the pages this person needs so they open offline. Returns false when it had to stop early (offline / rate limit). */
  downloadForOffline: (onProgress?: (done: number, total: number) => void) => Promise<boolean>;
  lastDownload: number | null;
  /** Full URL + auth headers for a private image/file (fetched with the token, never saved to the gallery). */
  privateSource: (path: string) => { uri: string; headers: Record<string, string> };
  /** Private copy of a picked/captured file, kept until it is sent. */
  keepFile: (uri: string, name: string) => Promise<string>;
  /** Streams a private file to the app's own storage. Files saved on purpose are listed under Settings and open without a connection. */
  download: (path: string, o: DownloadOptions) => Promise<Downloaded>;
  savedFiles: () => Promise<SavedFile[]>;
  deleteSaved: (uri: string) => Promise<void>;
  /** Hands a file on the phone to the system's share / "Open in" sheet (the person's own choice to take it out of the app). */
  openFile: (f: { uri: string; name: string }) => Promise<void>;
}

const Ctx = createContext<AppApi | null>(null);
export const useApp = () => { const v = useContext(Ctx); if (!v) throw new Error('AppProvider missing'); return v; };

/** Starts the quiet "make this phone ready for offline" run if it is due (set at startup; also called after a sign-in). */
let prepareSoon: (() => void) | null = null;

const EMPTY: SyncState = { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false };

function uid() {
  const a = new Uint8Array(16);
  for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);   // replaced by expo-crypto below when available
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

let brandAt = 0;   // when the branding was last asked for

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const bump = useCallback((_f?: (n: number) => number) => setVersion((n) => n + 1), []);
  const [sync, setSync] = useState<SyncState>(EMPTY);
  const [online, setOnline] = useState(true);
  const [newDevice, setNewDevice] = useState<NewDevice | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [unread, setUnread] = useState(0);
  const [notices, setNotices] = useState(0);
  const [lastDownload, setLastDownload] = useState<number | null>(null);
  const ref = useRef<{ store: SqliteStore; session: Session; engine: Engine; net: Connectivity } | null>(null);

  useEffect(() => {
    let off: (() => void)[] = [];
    (async () => {
      const store = await SqliteStore.open();
      const session = new Session(secure, store);
      await session.load();
      applyBrand(cleanBrand(await store.metaGet('brand')));   // the last branding seen, before anything is drawn (no flash of the old look)
      setDesign(asDesign(await store.metaGet('design')));   // the look of the last start, before the first screen (no flash of the other look)
      const lg = await store.metaGet<Lang>('lang');
      const want = pickLang(lg);   // the person's own choice if that language is on, else the foundation's default
      if ((lg || want !== getLang()) && setLang(want) && lg !== want) {
        // the System Admin switched off the language this phone used: the screens flip direction only after a restart (once a minute at most)
        const last = (await store.metaGet<number>('rtlReload')) ?? 0;
        if (Date.now() - last > 60e3) { await store.metaSet('lang', want); await store.metaSet('rtlReload', Date.now()); try { await Updates.reloadAsync(); } catch { /* next open */ } }
      }
      initA11y(await store.metaGet<Partial<A11y>>('a11y'), (a) => { void store.metaSet('a11y', a); });   // accessibility choices belong to this phone and survive sign-out
      const request = createRequest({ base: () => API_BASE, token: () => session.token, deviceToken: () => session.deviceToken, partner: () => session.partner });
      const net = new Connectivity(request);
      const engine = new Engine({ dropFiles: async (files) => { for (const f of files) await FileSystem.deleteAsync(f.uri, { idempotent: true }); }, store, request, getUser: () => session.user, getPartner: () => session.partner || DEFAULT_PARTNER, isOnline: () => net.online, uid });
      ref.current = { store, session, engine, net };
      off.push(engine.onChange(setSync));
      // back online: send waiting changes; the profile, partners and branding only if not refreshed lately (a flapping connection must not repeat them)
      let backAt = 0;
      off.push(net.onChange((v) => { setOnline(v); void engine.emit(); if (v) { void engine.sync(); if (Date.now() - backAt > 5 * 60e3 && !serverBusy.blocked()) { backAt = Date.now(); void refreshMeInternal(); void refreshPartnersInternal(); void refreshBrandInternal(); } } }));
      off.push(onLangChange(() => bump()));
      const app = AppState.addEventListener('change', (st) => { if (st === 'active') void engine.sync(); });
      off.push(() => app.remove());
      const timer = setInterval(() => { if (AppState.currentState === 'active' && !serverBusy.blocked()) void engine.state().then((s) => { if (s.waiting > 0) void engine.sync(); }); }, 30000);
      off.push(() => clearInterval(timer));
      const cached = await store.metaGet<Partner[]>('partners');
      if (cached) setPartners(cached);
      setLastDownload((await store.metaGet<number>('lastDownload')) ?? null);
      // Unread chat every 45 s and notices every 20 s, only while the app is open and the server is reachable (as the PWA does).
      const poll = (path: string, set: (n: number) => void, pick: (d: any) => number, perm?: string[]) => async () => {
        if (AppState.currentState !== 'active' || !net.online || !session.user || serverBusy.blocked()) return;   // foreground only; skipped while the server said "busy"
        if (perm && !perm.some((x) => session.can(x))) return;
        try { set(pick((await engine.get(path, { cache: false })).data) || 0); } catch { /* keep the last number */ }
      };
      const pollUnread = poll('chat/unread', setUnread, (d) => d?.unread, ['chat.use', 'chat.guest']);
      const pollNotices = poll('notices/count', setNotices, (d) => d?.total);
      const t1 = setInterval(() => { void pollUnread(); }, 45000);
      const t2 = setInterval(() => { void pollNotices(); }, 20000);
      off.push(() => { clearInterval(t1); clearInterval(t2); });
      off.push(net.onChange((v) => { if (v) { void pollUnread(); void pollNotices(); } }));
      const fg = AppState.addEventListener('change', (st) => { if (st === 'active') { void pollUnread(); void pollNotices(); } });
      off.push(() => fg.remove());
      setTimeout(() => { void pollUnread(); void pollNotices(); void refreshPartnersInternal(); void refreshBrandInternal(); void refreshMeInternal(); }, 800);
      // the profile (name, picture, preferences) follows changes made on the website or another phone
      let meAt = Date.now();
      const fgMe = AppState.addEventListener('change', (st) => { if (st === 'active' && Date.now() - meAt > 10 * 60e3 && !serverBusy.blocked()) { meAt = Date.now(); void refreshMeInternal(); } });
      off.push(() => fgMe.remove());
      const fgBrand = AppState.addEventListener('change', (st) => { if (st === 'active' && Date.now() - brandAt > 3 * 3600e3 && !serverBusy.blocked()) void refreshBrandInternal(); });
      off.push(() => fgBrand.remove());
      net.start();
      off.push(() => net.stop());
      // Make the phone ready for offline work by itself: shortly after opening, when the connection returns and when the app comes to the front,
      // if the last full download is more than 12 hours old. Quiet, gentle (the same run as the Settings button), never twice at once.
      let preparing = false;
      const prepare = async () => {
        if (preparing || AppState.currentState !== 'active' || !net.online || !session.user || serverBusy.blocked()) return;
        const last = (await store.metaGet<number>('lastDownload')) ?? 0;
        if (Date.now() - last < 12 * 3600e3) return;
        preparing = true;
        try {
          const finished = await prepareOffline(engine, { can: (p) => session.can(p) });
          if (finished) { const at = Date.now(); await store.metaSet('lastDownload', at); setLastDownload(at); }
        } catch { /* the next open tries again */ } finally { preparing = false; }
      };
      prepareSoon = () => { setTimeout(() => { void prepare(); }, 4000); };
      setTimeout(() => { void prepare(); }, 20000);
      off.push(net.onChange((v) => { if (v) setTimeout(() => { void prepare(); }, 5000); }));
      const fgPrepare = AppState.addEventListener('change', (st) => { if (st === 'active') setTimeout(() => { void prepare(); }, 5000); });
      off.push(() => fgPrepare.remove());
      setSync(await engine.state());
      setReady(true);
      setTimeout(() => { void engine.sync(); }, 600);
    })();
    return () => { off.forEach((f) => f()); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The newest branding (GET public/branding, no sign-in). Kept on the phone; when it changed, every screen is drawn again in the new look. */
  async function refreshBrandInternal() {
    const r = ref.current; if (!r?.net.online || !API_BASE) return;
    brandAt = Date.now();
    const stop = new AbortController(); const timer = setTimeout(() => stop.abort(), 15000);
    try {
      const res = await fetch(`${API_BASE.replace(/\/?$/, '/')}public/branding`, { headers: { Accept: 'application/json' }, signal: stop.signal });
      if (!res.ok) return;
      const raw = (await res.json())?.data;
      const b = cleanBrand(raw); if (!b) return;
      await r.store.metaSet('brand', raw);
      if (JSON.stringify(b) !== JSON.stringify(getBrand())) { applyBrand(b); bump(); }
    } catch { /* offline or an older server: keep the last look */ } finally { clearTimeout(timer); }
  }

  async function refreshMeInternal() {
    const r = ref.current; if (!r?.session.token || !r.net.online) return;
    try {
      const res = await createRequest({ base: () => API_BASE, token: () => r.session.token, deviceToken: () => r.session.deviceToken, partner: () => r.session.partner })('GET', 'me');
      if (res.ok && res.json?.data) {
        await r.session.updateUser(res.json.data); await r.engine.markExpired(false);
        const d = asDesign(res.json.data?.preferences?.design); setDesign(d); await r.store.metaSet('design', d);   // the account's choice follows the person to every device
        adoptA11y(res.json.data?.preferences);
        bump();
      }
      else if (res.status === 401) await r.engine.markExpired(true);
    } catch { /* offline: keep what we have */ }
  }

  async function refreshPartnersInternal() {
    const r = ref.current; if (!r?.session.token || !r.net.online) return;
    try {
      const list: Partner[] = (await r.engine.get('partners', { cache: false })).data ?? [];
      const pick = choosePartner(list, r.session.partner, r.session.can('partners.manage'));
      if (pick && pick.code !== r.session.partner) await r.session.setPartner(pick.code);
      await r.store.metaSet('partners', list);
      setPartners(list);
      bump();
    } catch { /* offline: keep the saved list */ }
  }

  const api = useMemo<AppApi | null>(() => {
    const r = ref.current;
    if (!r) return null;
    const { session, engine, net, store } = r;
    const request = createRequest({ base: () => API_BASE, token: () => session.token, deviceToken: () => session.deviceToken, partner: () => session.partner });
    return {
      ready, lang: getLang(), user: session.user, online, sync, newDevice, engine, partner: session.partner || DEFAULT_PARTNER,
      partners, unread, notices, setNotices, lastDownload,
      privateSource: (path) => ({
        uri: API_BASE.replace(/\/?$/, '/') + path.replace(/^\//, ''),
        headers: { Accept: '*/*', ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}), ...(session.deviceToken ? { 'X-Device-Token': session.deviceToken } : {}), 'X-Partner': session.partner || DEFAULT_PARTNER },
      }),
      async download(path, o) {
        const src = { uri: API_BASE.replace(/\/?$/, '/') + path.replace(/^\//, ''), headers: { Accept: '*/*', ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}), ...(session.deviceToken ? { 'X-Device-Token': session.deviceToken } : {}), 'X-Partner': session.partner || DEFAULT_PARTNER } };
        const d = await downloadFile(src, o);
        if ((o.where ?? 'saved') === 'saved') await addSaved(store, { uri: d.uri, name: d.name, at: Date.now(), size: d.size, mime: d.mime });
        return d;
      },
      getPref: (key) => store.metaGet(`pref:${key}`),
      setPref: async (key, value) => { await store.metaSet(`pref:${key}`, value); },
      savedFiles: () => listSaved(store),
      async deleteSaved(uri) { removeFile(uri); await removeSavedEntry(store, uri); },
      async openFile(f) { if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: mimeOf(f.name), dialogTitle: f.name }); },
      async keepFile(uri, name) {
        const dir = `${FileSystem.documentDirectory}outbox/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
        const to = `${dir}${Date.now()}-${name}`;
        await FileSystem.copyAsync({ from: uri, to });
        return to;
      },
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
        if (different) { await engine.wipeAll(); clearSaved(); clearTmp(); await clearSavedList(store); }
        await engine.markExpired(false);
        setNewDevice(d.device && !d.device.trusted ? d.device : null);
        { const ds = asDesign(d.user?.preferences?.design); setDesign(ds); await store.metaSet('design', ds); adoptA11y(d.user?.preferences); }   // the account's look and accessibility, at once
        void engine.sync();
        bump();
        void refreshPartnersInternal();
        prepareSoon?.();   // a new person's phone gets ready for offline work right away
      },
      async signOut() {
        if (session.token) { await unregisterPush(engine, { get: (k) => store.metaGet(`pref:${k}`), set: (k, v) => store.metaSet(`pref:${k}`, v) }); }   // one DELETE, then the saved record is cleared
        if (net.online && session.token) { try { await request('POST', 'logout', undefined, { timeout: 4000 }); } catch { /* sign out locally anyway */ } }
        await engine.wipeAll();
        clearSaved(); clearTmp(); await clearSavedList(store);   // reports, ZIPs and backups saved on this phone go with the sign-out
        await session.clear();
        setNewDevice(null);
        setUnread(0); setNotices(0); setPartners([]); setLastDownload(null);
        await store.metaSet('partners', null); await store.metaSet('lastDownload', null);
        setDesign('classic'); await store.metaSet('design', null);   // sign-out removes the saved design and the saved top-bar picture
        await clearSavedAvatars();
        bump();
      },
      async setPreference(key, value) {
        const u = session.user; if (!u) return;
        await session.updateUser({ ...u, preferences: { ...(u.preferences ?? {}), [key]: value } });   // shown at once
        if (key === 'design') { const d = asDesign(value); setDesign(d); await store.metaSet('design', d); }
        bump();
        try { await engine.write('PATCH', 'me/preferences', { [key]: value }, { label: t('set_title') }); } catch { /* kept on the phone; the server copy follows at the next sync */ }
      },
      async changeLanguage(l) {
        const rtlChanged = setLang(l);
        await store.metaSet('lang', l);
        if (rtlChanged) { try { await Updates.reloadAsync(); } catch { Alert.alert(t('lang_reopen')); } }   // the screens flip direction only after a restart
      },
      async trustThisDevice() {
        const res = await engine.write('POST', 'me/devices/new', {}, { online: true });
        const tok = res.data?.device_token;
        if (tok) await session.setDeviceToken(tok);
        setNewDevice(null);
      },
      dismissNewDevice: () => setNewDevice(null),
      async selectPartner(code) {
        const p = partners.find((x) => x.code === code);
        if (!p || (p.status !== 'active' && !(p.status === 'paused' && session.can('partners.manage')))) return;
        await session.setPartner(code);
        bump();
      },
      async downloadForOffline(onProgress) {
        const finished = await prepareOffline(engine, { can: (p) => session.can(p) }, onProgress);
        if (finished) { const at = Date.now(); await store.metaSet('lastDownload', at); setLastDownload(at); }
        return finished;
      },
      async refreshMe() { await refreshMeInternal(); },
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, online, sync, newDevice, version, partners, unread, notices, lastDownload]);

  if (!ready || !api) return null;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
