import type { Store } from './store';
import type { User } from './types';

/** Where secrets live: expo-secure-store in the app, memory in tests. */
export interface SecretStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
}

export class MemorySecrets implements SecretStore {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async set(k: string, v: string) { this.m.set(k, v); }
  async del(k: string) { this.m.delete(k); }
}

const TOKEN = 'acf_token';
const DEVICE = 'acf_device';

/**
 * Who is signed in. Token + device secret are in secure storage; the user (with permissions) is in the local database.
 * "Remember me" off: the token is dropped when the app is closed, but unsent changes stay and are sent after the same person signs in again.
 */
export class Session {
  token: string | null = null;
  user: User | null = null;
  deviceToken = '';
  partner = '';
  remember = false;

  constructor(private secrets: SecretStore, private store: Store) {}

  async load() {
    this.deviceToken = (await this.secrets.get(DEVICE)) ?? '';
    const meta = await this.store.metaGet<{ remember?: boolean; user?: User; partner?: string }>('session');
    this.partner = meta?.partner ?? '';
    this.remember = !!meta?.remember;
    if (meta?.user && this.remember) {
      this.token = await this.secrets.get(TOKEN);
      this.user = this.token ? meta.user : null;
    } else {
      this.token = null;
      this.user = null;
      await this.secrets.del(TOKEN);
    }
  }

  can(p: string) { return !!this.user?.permissions?.includes(p); }
  canAny(spec: string | null) { return !spec || spec.split('|').some((p) => this.can(p)); }

  /** Returns true if a different person was signed in before (caller must wipe cache + outbox). */
  async signIn(token: string, user: User, remember: boolean): Promise<boolean> {
    const last = await this.store.metaGet<number>('lastUserId');
    const different = last !== null && last !== user.id;
    this.token = token; this.user = user; this.remember = remember;
    await this.secrets.set(TOKEN, token);
    await this.store.metaSet('lastUserId', user.id);
    await this.persist();
    return different;
  }

  async updateUser(user: User) { this.user = user; await this.persist(); }
  async setPartner(code: string) { this.partner = code; await this.persist(); }
  async setDeviceToken(v: string) {
    this.deviceToken = v;
    if (v) await this.secrets.set(DEVICE, v); else await this.secrets.del(DEVICE);
  }

  /** Sign out: token and user go. Callers wipe cache and outbox too (sign-out must not leave data behind). */
  async clear() {
    this.token = null; this.user = null; this.remember = false;
    await this.secrets.del(TOKEN);
    await this.store.metaSet('session', { partner: this.partner });
    await this.store.metaSet('lastUserId', null);
  }

  private async persist() {
    await this.store.metaSet('session', { remember: this.remember, user: this.user, partner: this.partner });
  }
}
