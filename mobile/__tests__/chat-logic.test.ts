import { BARS, fmtMs, levelFromDb, levelsOf, peaksOf } from '../src/features/chat/voice';
import { cardTarget, groupRuns, mergeById, pendingFor, previewOf, type Msg } from '../src/features/chat/messages';
import type { OutboxItem } from '../src/data/types';

const m = (id: number, user_id: number, at: string, extra: Partial<Msg> = {}): Msg => ({ id, user_id, mine: user_id === 1, body: `m${id}`, at, ...extra });

describe('voice peaks', () => {
  it('quiet is 0, loud is 1, unknown is 0', () => { expect(levelFromDb(-60)).toBe(0); expect(levelFromDb(0)).toBe(1); expect(levelFromDb(-27.5)).toBeCloseTo(0.5, 2); expect(levelFromDb(undefined)).toBe(0); expect(levelFromDb(-Infinity)).toBe(0); });
  it('always 32 signs of 0-v, the loudest of each slice', () => {
    const p = peaksOf(Array.from({ length: 200 }, (_, i) => (i % 50 === 0 ? 1 : 0.1)));
    expect(p).toHaveLength(BARS); expect(p).toMatch(/^[0-9a-v]{32}$/);
    expect(peaksOf([])).toBe('');
    expect(peaksOf([1])).toBe('v'.repeat(BARS));            // 31 -> "v"
    expect(peaksOf([0])).toBe('0'.repeat(BARS));
  });
  it('peaks come back as bar heights; no peaks draws a soft wave', () => {
    expect(levelsOf('v'.repeat(32))).toEqual(Array(32).fill(1));
    expect(levelsOf('0'.repeat(32))).toEqual(Array(32).fill(0));
    expect(levelsOf(null)).toHaveLength(32);
    expect(Math.max(...levelsOf(null))).toBeLessThanOrEqual(0.55);
  });
  it('formats time', () => { expect(fmtMs(83000)).toBe('1:23'); expect(fmtMs(0)).toBe('0:00'); expect(fmtMs(-5)).toBe('0:00'); });
});

describe('messages', () => {
  it('merge: no duplicates, oldest first', () => expect(mergeById([m(1, 1, 'a'), m(3, 1, 'a')], [m(2, 2, 'a'), m(3, 1, 'a')]).map((x) => x.id)).toEqual([1, 2, 3]));
  it('runs: same person together, a pause or a new person starts a run', () => {
    const t0 = '2026-11-24T10:00:00Z';
    const runs = groupRuns([m(1, 1, t0), m(2, 1, '2026-11-24T10:05:00Z'), m(3, 2, '2026-11-24T10:06:00Z'), m(4, 2, '2026-11-24T10:40:00Z'), m(5, 2, '2026-11-25T10:41:00Z')]);
    expect(runs.map((r) => r.items.map((x) => x.id))).toEqual([[1, 2], [3], [4], [5]]);
    expect(runs[0].time).toBe(t0); expect(runs[1].time).toBeNull(); expect(runs[2].time).not.toBeNull(); expect(runs[3].time).not.toBeNull();
  });
  it('preview: names, markers for files', () => {
    const kind = (k: string) => ({ photo: 'Photo', voice: 'Voice message' } as Record<string, string>)[k] ?? k;
    expect(previewOf(null, null, kind, 'No messages yet')).toBe('No messages yet');
    expect(previewOf('Hello', 'Aisha Ali', kind, '')).toBe('Aisha: Hello');
    expect(previewOf('[voice]', 'Aisha Ali', kind, '')).toBe('Aisha: Voice message');
    expect(previewOf('[photo]', null, kind, '')).toBe('Photo');
  });
  it('cards open the right page', () => {
    expect(cardTarget({ kind: 'child', href: 'person.html?id=7' })).toEqual({ route: 'person', id: 7 });
    expect(cardTarget({ kind: 'application', href: 'application.html?id=3' })).toEqual({ route: 'application', id: 3 });
    expect(cardTarget({ kind: 'payment', href: 'payments.html?month=2026-11' })).toEqual({ section: 'payments' });
    expect(cardTarget({ kind: 'site' })).toBeNull();
  });
});

describe('waiting messages come from the outbox', () => {
  const o = (id: string, path: string, body: unknown, status: 'waiting' | 'failed' = 'waiting', files?: OutboxItem['files']): OutboxItem => ({ id, key: `k${id}`, userId: 1, method: 'POST', path, body, files, label: '', status, tries: 0, at: Number(id) });
  it('only this conversation, in order: text, voice, photo, card', () => {
    const items = [
      o('1', 'chat/conversations/5/messages', { body: 'hi' }),
      o('2', 'chat/conversations/5/files', { kind: 'audio', ms: 4000, peaks: 'abc' }, 'waiting', [{ field: 'file', uri: 'file:///v.m4a', name: 'v.m4a', type: 'audio/mp4' }]),
      o('3', 'chat/conversations/9/messages', { body: 'other room' }),
      o('4', 'chat/conversations/5/files', { kind: 'image', body: 'look' }, 'failed', [{ field: 'file', uri: 'file:///p.jpg', name: 'p.jpg', type: 'image/jpeg' }]),
      o('5', 'chat/conversations/5/messages', { card: { kind: 'child', id: 1 } }),
      o('6', 'projects', { name_en: 'x' }),
    ];
    const p = pendingFor(items, 5);
    expect(p.map((x) => x.kind)).toEqual(['text', 'audio', 'image', 'card']);
    expect(p[1]).toMatchObject({ ms: 4000, peaks: 'abc', uri: 'file:///v.m4a' });
    expect(p[2]).toMatchObject({ status: 'failed', body: 'look' });
  });
});
