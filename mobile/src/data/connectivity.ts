import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import type { RequestFn } from './types';

/**
 * "Connected to Wi-Fi" is not "server reachable": NetInfo says whether there is a network, and a cheap probe
 * (any HTTP answer, even 401) says whether the server answers. Timeouts count as offline.
 */
export class Connectivity {
  online = true;
  private netUp = true;
  private listeners: ((online: boolean) => void)[] = [];
  private subs: (() => void)[] = [];

  constructor(private request: RequestFn, private probePath = 'notices/count') {}

  onChange(f: (online: boolean) => void) {
    this.listeners.push(f);
    return () => { this.listeners = this.listeners.filter((x) => x !== f); };
  }
  private set(v: boolean) {
    if (v === this.online) return;
    this.online = v;
    this.listeners.forEach((f) => f(v));
  }
  async probe(): Promise<boolean> {
    if (!this.netUp) { this.set(false); return false; }
    // one slow answer is not "offline": try twice (8 s each) before saying so
    for (let i = 0; i < 2; i++) {
      try { await this.request('GET', this.probePath, undefined, { timeout: 8000 }); this.set(true); return true; }
      catch { /* try again */ }
      if (!this.netUp) break;
    }
    this.set(false); return false;
  }
  /** Marks the server unreachable after a failed call, so screens switch to saved copies at once. */
  markOffline() { this.set(false); }

  start() {
    this.subs.push(NetInfo.addEventListener((s) => {
      this.netUp = s.isConnected !== false;
      if (!this.netUp) this.set(false); else void this.probe();
    }));
    const app = AppState.addEventListener('change', (st) => { if (st === 'active') void this.probe(); });
    this.subs.push(() => app.remove());
    // while marked offline on a working network, look again every 15 s so the app comes back by itself
    const again = setInterval(() => { if (!this.online && this.netUp && AppState.currentState === 'active') void this.probe(); }, 15000);
    this.subs.push(() => clearInterval(again));
    void this.probe();
  }
  stop() { this.subs.forEach((u) => u()); this.subs = []; }
}
