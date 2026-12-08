import type { OutboxItem } from '../../data/types';

export interface Msg {
  id: number;
  user_id: number;
  user?: string;
  mine: boolean;
  av?: string | null;
  body: string | null;
  at: string;
  guest?: boolean;
  card?: { kind: string; access?: boolean; gone?: boolean; label?: string; sub?: string; href?: string } | null;
  file?: { kind: 'image' | 'audio'; ms?: number | null; size?: number; peaks?: string | null } | null;
  /** Imported chats (later server): a note such as "X joined", shown as a small centred pill with no sender. */
  is_system?: boolean;
  /** Imported chats: the sender's WhatsApp name when that person has no account. */
  external_name?: string | null;
  /** Message actions (web UPDATE-87+): reactions, star, delete for everyone, forwarded mark and the quoted message of a reply. */
  reactions?: { emoji: string; count: number; mine?: boolean }[];
  starred?: boolean;
  deleted?: boolean;
  forwarded?: boolean;
  reply?: { id: number; user?: string | null; body?: string | null; kind?: string | null; deleted?: boolean } | null;
}

/** A message that is still on the phone, waiting for the connection. */
export interface Pending {
  key: string;
  id: string;
  status: 'waiting' | 'failed';
  error?: string;
  body?: string | null;
  kind: 'text' | 'image' | 'audio' | 'card';
  ms?: number;
  peaks?: string;
  uri?: string;
  at: number;
}

/** New messages joined to the ones we have, by id, oldest first. */
export function mergeById(have: Msg[], incoming: Msg[]): Msg[] {
  const seen = new Map<number, Msg>();
  for (const m of have) seen.set(m.id, m);
  for (const m of incoming) if (!seen.has(m.id)) seen.set(m.id, m);
  return [...seen.values()].sort((a, b) => a.id - b.id);
}

/** A pause of 20 minutes, or a new day, starts a new run with a centred time. */
export function needsSeparator(prev: Msg | undefined, cur: Msg): boolean {
  return !prev || new Date(prev.at).toDateString() !== new Date(cur.at).toDateString() || new Date(cur.at).getTime() - new Date(prev.at).getTime() > 20 * 60000;
}

export interface Run { time: string | null; /** a new day starts here: a day divider goes above */ day: boolean; /** a system note, drawn as a pill */ system: boolean; userId: number; mine: boolean; user?: string; av?: string | null; guest?: boolean; items: Msg[] }

/** Messenger style: runs of messages from the same person, with a time shown when the talk pauses. */
export function groupRuns(list: Msg[]): Run[] {
  const runs: Run[] = [];
  list.forEach((m, i) => {
    const prev = list[i - 1];
    const sep = needsSeparator(prev, m);
    const day = !prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString();
    const last = runs[runs.length - 1];
    const sys = !!m.is_system;
    if (!sys && !sep && last && !last.system && last.userId === m.user_id) { last.items.push(m); return; }
    runs.push({ time: sep ? m.at : null, day, system: sys, userId: sys ? -1 : m.user_id, mine: sys ? false : m.mine, user: m.user ?? m.external_name ?? undefined, av: m.av, guest: m.guest, items: [m] });
  });
  return runs;
}

/** "Hello" / "Photo" / "Voice message" for the chat list; the server sends "[image]" style markers for files and cards. */
export function previewOf(last: string | null | undefined, lastBy: string | null | undefined, kindText: (k: string) => string, emptyText: string): string {
  if (!last) return emptyText;
  const m = /^\[(\w+)\]$/.exec(last);
  const txt = m ? kindText(m[1]) : last;
  return `${lastBy ? `${lastBy.split(' ')[0]}: ` : ''}${txt}`;
}

const MSG_PATH = (cid: number) => `chat/conversations/${cid}/messages`;
const FILE_PATH = (cid: number) => `chat/conversations/${cid}/files`;

/** The waiting items of this person for one conversation, as bubbles, in the order they will be sent. */
export function pendingFor(items: OutboxItem[], cid: number): Pending[] {
  const out: Pending[] = [];
  for (const o of items) {
    if (o.method !== 'POST') continue;
    const body = (o.body ?? {}) as Record<string, unknown>;
    if (o.path === MSG_PATH(cid)) {
      out.push({ key: o.key, id: o.id, status: o.status, error: o.error, kind: body.card ? 'card' : 'text', body: (body.body as string) ?? null, at: o.at });
    } else if (o.path === FILE_PATH(cid)) {
      out.push({ key: o.key, id: o.id, status: o.status, error: o.error, kind: body.kind === 'audio' ? 'audio' : 'image', body: (body.body as string) ?? null, ms: body.ms ? Number(body.ms) : undefined, peaks: body.peaks as string | undefined, uri: o.files?.[0]?.uri, at: o.at });
    }
  }
  return out;
}

/** The page a card opens in the app, or null when there is none yet (the card shows its label only). */
export function cardTarget(c: { kind: string; href?: string }): { route: 'person' | 'application'; id: number } | { section: string } | null {
  const id = Number(/[?&]id=(\d+)/.exec(c.href ?? '')?.[1]);
  if (c.kind === 'child' && id) return { route: 'person', id };
  if (c.kind === 'application' && id) return { route: 'application', id };
  if (c.kind === 'project') return { section: 'projects' };
  if (c.kind === 'payment') return { section: 'payments' };
  if (c.kind === 'report') return { section: 'reports' };
  return null;
}

/** The centred day divider: "Today", "Yesterday", or the date ("14 November", with the year when it is not this year). */
export function dayDivider(iso: string, now: Date, locale: string, labels: { today: string; yesterday: string }): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  if (days === 0) return labels.today;
  if (days === 1) return labels.yesterday;
  return d.toLocaleDateString(locale, d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The time shown inside a bubble. */
export const clockTime = (iso: string, locale: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: true }); };
