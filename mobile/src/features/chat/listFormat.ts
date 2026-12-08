import { normalize } from '../orphans/form';

export interface ListConv { id: number; type: 'general' | 'group' | 'direct'; title: string; other?: { name: string } | null; last?: string | null; last_by?: string | null; last_at?: string | null; unread?: number; favourite?: boolean }
export type ListFilter = 'all' | 'unread' | 'fav' | 'groups';

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * The time at the end of a chat row: today the time, yesterday the word, within the last week the weekday, older the date.
 * `labels.yesterday` is the translated word; `locale` the language of the weekday and date names.
 */
export function listTime(iso: string | null | undefined, now: Date, locale: string, labels: { yesterday: string }): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const days = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
  if (days <= 0) return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: true });
  if (days === 1) return labels.yesterday;
  if (days < 7) return d.toLocaleDateString(locale, { weekday: 'long' });
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'numeric', year: '2-digit' });
}

/** What the last message was, to show a camera or microphone before its text (the server sends "[photo]", "[voice]" or "[card_kind]"). */
export function lastKind(last: string | null | undefined): 'photo' | 'voice' | 'card' | 'text' | 'none' {
  if (!last) return 'none';
  const m = /^\[(\w+)\]$/.exec(last);
  if (!m) return 'text';
  return m[1] === 'photo' || m[1] === 'image' ? 'photo' : m[1] === 'voice' || m[1] === 'audio' ? 'voice' : 'card';
}

/** The chats that match the filter chip and the search words (any order; names in either language, vowel marks ignored). */
export function filterConvs<T extends ListConv>(list: T[], q: string, filter: ListFilter, general = 'General'): T[] {
  const words = normalize(q).split(' ').filter(Boolean);
  return list.filter((c) => {
    if (filter === 'unread' && !(c.unread && c.unread > 0)) return false;
    if (filter === 'groups' && c.type === 'direct') return false;
    if (filter === 'fav' && !c.favourite) return false;
    if (!words.length) return true;
    const hay = normalize(`${c.type === 'general' ? general : c.title} ${c.other?.name ?? ''} ${c.last_by ?? ''} ${/^\[/.test(c.last ?? '') ? '' : c.last ?? ''}`);
    return words.every((w) => hay.includes(w));
  });
}

export const unreadTotal = (list: ListConv[]) => list.reduce((n, c) => n + (c.unread && c.unread > 0 ? 1 : 0), 0);
