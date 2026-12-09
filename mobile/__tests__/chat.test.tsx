import React from 'react';
import { AppState } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { FileRef, HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const mockCopy = jest.fn(async (_s: string) => true);
jest.mock('expo-clipboard', () => ({ setStringAsync: (x: string) => mockCopy(x) }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })) }));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///cache/', getInfoAsync: jest.fn(async () => ({ exists: true })), downloadAsync: jest.fn(async () => ({ status: 200 })), deleteAsync: jest.fn(async () => undefined) }));
const mockRec: any = { prepareToRecordAsync: jest.fn(async () => undefined), record: jest.fn(), stop: jest.fn(async () => undefined), uri: 'file:///cache/rec.m4a', getStatus: () => ({ durationMillis: 4200 }) };
const mockRecState: any = { durationMillis: 4200, metering: -20, isRecording: true };
const mockPlayer = { addListener: jest.fn(), play: jest.fn(), pause: jest.fn(), remove: jest.fn(), seekTo: jest.fn(async () => undefined) };
jest.mock('expo-audio', () => ({
  useAudioRecorder: () => mockRec, useAudioRecorderState: () => mockRecState, requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })), getRecordingPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })), setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlayer: () => mockPlayer, IOSOutputFormat: { MPEG4AAC: 'aac' }, AudioQuality: { MEDIUM: 64, HIGH: 96 },
}));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { ChatListScreen } from '../src/features/chat/ChatListScreen';   // eslint-disable-line import/first
import { RoomScreen } from '../src/features/chat/RoomScreen';   // eslint-disable-line import/first
import { NewGroupScreen } from '../src/features/chat/NewGroupScreen';   // eslint-disable-line import/first
import { ChatInfoScreen } from '../src/features/chat/ChatInfoScreen';   // eslint-disable-line import/first

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const conv = [
  { id: 1, type: 'general', title: 'General', last: 'Welcome all', last_by: 'President Admin', last_at: new Date().toISOString(), unread: 2 },
  { id: 2, type: 'group', title: 'Field team', last: '[voice]', last_by: 'Aisha Ali', last_at: '2026-11-20T08:00:00Z', unread: 0 },
];
const base = (id: number, extra: object = {}) => ({ id, user_id: 7, user: 'Aisha Ali', mine: false, body: `hello ${id}`, at: new Date(Date.now() - 3600000 + id * 1000).toISOString(), ...extra });
let msgs: any[] = [];
const meta = { conversation: { id: 2, type: 'group', title: 'Field team', other: null, is_group: true, theme: null, can_manage: true }, shareable: ['child', 'site'] };
const info = { id: 2, type: 'group', title: 'Field team', theme: null, cover: null, themes: ['lime', 'ocean'], can_manage: true, me: 4, owner_id: 4, members: [{ id: 4, name: 'President Admin', role_label: 'President Admin', owner: true }, { id: 5, name: 'Aytam Staff', role_label: 'Staff', owner: false }] };
const people = [{ id: 5, name: 'Aytam Staff', username: 'aytam', role_label: 'Staff', department: 'Aytam' }, { id: 6, name: 'Finance Staff', username: 'finance', role_label: 'Staff', department: 'Finance' }];
const calls: { method: string; path: string; body?: any; files?: FileRef[] }[] = [];
let netOn = true;
const request: RequestFn = async (method, path, rawBody, extra) => {
  const body = rawBody as any;
  calls.push({ method, path, body, files: extra?.files });
  if (method === 'GET') {
    if (path === 'chat/conversations') return ok(conv);
    if (path.startsWith('chat/conversations/2/messages?after_id=')) { const a = Number(path.split('=')[1]); return ok(msgs.filter((m) => m.id > a), meta); }
    if (path === 'chat/conversations/2/messages') return ok(msgs, meta);
    if (path === 'chat/conversations/2/info') return ok(info);
    if (path === 'chat/people') return ok(people);
    if (path.startsWith('chat/people?guests')) return ok([{ id: 20, name: 'Zayd (orphan)', role_label: 'Orphan', guest: true, kind: 'orphan' }]);
  }
  if (method === 'POST' && path === 'chat/conversations/2/messages') return ok(base(100 + calls.length, { user_id: 4, mine: true, user: 'President Admin', body: body.body ?? null, card: body.card ? { kind: 'child', access: true, label: 'Amina', sub: 'ACF-1', href: 'person.html?id=1' } : null }));
  if (method === 'POST' && path === 'chat/groups') return ok({ id: 9, title: body.title });
  { const mm = path.match(/^chat\/conversations\/2\/messages\/(\d+)(\/(reaction|star|forward))?$/); if (mm) { const m0 = msgs.find((x) => x.id === Number(mm[1])) ?? base(Number(mm[1]));
    if (mm[3] === 'reaction') return ok({ ...m0, reactions: method === 'PUT' ? [{ emoji: body.emoji, count: 1, mine: true }] : [] });
    if (mm[3] === 'star') return ok({ ...m0, starred: method === 'PUT' });
    if (mm[3] === 'forward') return ok({ forwarded: 1 });
    if (method === 'DELETE') return ok({ ...m0, body: null, deleted: true }); } }
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const perms = ['chat.use', 'children.view'];
const engines: Engine[] = [];
const stores: MemoryStore[] = [];
function setup(online = true, lang: 'en' | 'ar' = 'en') {
  calls.length = 0; netOn = online; let n = 0;
  const user = { id: 4, name: 'President Admin', permissions: perms };
  const store = new MemoryStore(); stores.push(store);
  const engine = new Engine({ store, request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang(lang);
  const state = { online, waiting: 0, failed: 0, syncing: false, lastSync: null as number | null, expired: false };
  Object.assign(mockApp, { engine, user, online, lang, partner: 'dar_al_ber', can: (p: string) => perms.includes(p), sync: state, keepFile: async (u: string) => u, privateSource: (p: string) => ({ uri: `http://x/${p}`, headers: {} }) });
  return engine;
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); msgs = [base(1), base(2, { card: { kind: 'child', access: true, label: 'Amina Hassan', sub: 'ACF-0001', href: 'person.html?id=1' } }), base(3, { body: null, card: { kind: 'user', access: false, sub: 'x' } }), base(4, { body: null, file: { kind: 'audio', ms: 4000, peaks: 'abcdefghijklmnopqrstuv0123456789' } })]; });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); jest.useRealTimers(); await cleanup(); });

describe('chat list', () => {
  it('shows conversations with previews and unread, and opens one', async () => {
    setup();
    await wrap(<ChatListScreen />);
    await screen.findByText('General');
    expect(screen.getByText('President: Welcome all')).toBeTruthy();
    expect(screen.getByText('Aisha: Voice message')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('conv-2'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'room', id: 2 });
  });
  it('the saved list shows offline with the stale note', async () => {
    setup();
    await wrap(<ChatListScreen />);
    await screen.findByText('General');
    await cleanup(); netOn = false; mockApp.online = false;
    await wrap(<ChatListScreen />);
    await screen.findByText('General');
    expect(screen.getByText('Offline. Showing the copy saved on this phone.')).toBeTruthy();
  });
  it('a guest (orphan or family) sees no new-chat buttons', async () => {
    setup(); mockApp.can = (p: string) => p === 'chat.guest';
    await wrap(<ChatListScreen />);
    await screen.findByText('General');
    expect(screen.queryByTestId('newGroup')).toBeNull();
  });
  it('Arabic', async () => {
    setup(true, 'ar');
    await wrap(<ChatListScreen />);
    await screen.findByText('الإنسانية'.slice(0, 0) + 'العام');
  });
});

describe('room', () => {
  it('far from the newest message a round arrow shows; it scrolls down and hides', async () => {
    setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    const shown = () => screen.getByTestId('toNewestWrap', { includeHiddenElements: true }).props.pointerEvents === 'auto';
    expect(shown()).toBe(false);
    const list = screen.getByTestId('roomScroll');
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { y: 100 }, contentSize: { height: 2000 }, layoutMeasurement: { height: 700 } } });
    expect(shown()).toBe(true);
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { y: 1100 }, contentSize: { height: 2000 }, layoutMeasurement: { height: 700 } } });
    expect(shown()).toBe(false);   // 200 px from the end: close enough
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { y: 0 }, contentSize: { height: 2000 }, layoutMeasurement: { height: 700 } } });
    await fireEvent.press(screen.getByTestId('toNewest'));
    expect(shown()).toBe(false);
    expect(screen.queryByTestId('newCount')).toBeNull();
  });
  it('shows text, a card you may open, a card you may not, and a voice message', async () => {
    setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    expect(screen.getByText('Amina Hassan')).toBeTruthy();
    expect(screen.getByText('You do not have access to this.')).toBeTruthy();
    expect(screen.getByTestId('play-4')).toBeTruthy();
    await fireEvent.press(screen.getByText('Amina Hassan'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'person', id: 1 });
  });
  it('sends a text message online', async () => {
    setup();
    await wrap(<RoomScreen id={2} />);
    await fireEvent.changeText(await screen.findByTestId('message'), 'On my way');
    await fireEvent.press(screen.getByTestId('send'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === 'chat/conversations/2/messages')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ body: 'On my way' });
    await screen.findByText('On my way');
  });
  it('offline: messages wait on the phone, show "Sending…", keep their order, and nothing is sent', async () => {
    const e = setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    await cleanup(); netOn = false; mockApp.online = false;
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    for (const text of ['first', 'second']) { await fireEvent.changeText(screen.getByTestId('message'), text); await fireEvent.press(screen.getByTestId('send')); }
    await waitFor(async () => expect((await e.counts()).waiting).toBe(2));
    expect((await e.mine()).map((x) => x.body)).toEqual([{ body: 'first' }, { body: 'second' }]);
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
  it('a message the server refused shows why, and offers Try again and Discard', async () => {
    const e = setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');                                  // saved while online
    await cleanup(); netOn = false; mockApp.online = false;
    const w = await e.write('POST', 'chat/conversations/2/messages', { body: 'too long one' }, { label: 'x' });
    await stores[stores.length - 1].outboxUpdate(w.itemId!, { status: 'failed', error: 'The message is too long.' });
    mockApp.sync = { ...mockApp.sync, failed: 1 };
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('The message is too long.');
    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(async () => expect((await e.mine())[0].status).toBe('waiting'));
    mockApp.sync = { ...mockApp.sync, failed: 2 };
    await stores[stores.length - 1].outboxUpdate(w.itemId!, { status: 'failed', error: 'The message is too long.' });
    await cleanup(); await wrap(<RoomScreen id={2} />);
    await fireEvent.press(await screen.findByText('Discard'));
    await waitFor(async () => expect(await e.mine()).toHaveLength(0));
  });
  it('new messages arrive by polling every 4 seconds', async () => {
    jest.useFakeTimers();
    setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    msgs = [...msgs, base(5, { body: 'a fresh one' })];
    await act(async () => { jest.advanceTimersByTime(4100); });
    await screen.findByText('a fresh one');
  });
  it('tapping a person in a group opens a private chat with them', async () => {
    setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    await fireEvent.press(screen.getAllByTestId('dm-7')[0]);
    await waitFor(() => expect(calls.some((c) => c.path === 'chat/direct')).toBe(true));
    expect(calls.find((c) => c.path === 'chat/direct')!.body).toEqual({ user_id: 7 });
  });
  it('a card is sent as a card', async () => {
    setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    await fireEvent.press(screen.getByTestId('attach'));
    await fireEvent.press(await screen.findByText('Landing page'));
    await waitFor(() => expect(calls.some((c) => c.path === 'chat/conversations/2/messages' && c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ card: { kind: 'site' } });
  });
});

describe('voice message', () => {
  it('record, send: the file goes with its length and peaks, and waits when offline', async () => {
    const e = setup(false);
    netOn = false;
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('Nothing is saved on this phone for this page yet. Open it once while connected.').catch(() => undefined);
    await cleanup(); netOn = true; mockApp.online = true;
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    netOn = false; mockApp.online = false;
    await fireEvent.press(screen.getByTestId('mic'));
    await screen.findByTestId('recSend');
    await fireEvent.press(screen.getByTestId('recSend'));
    await waitFor(async () => expect((await e.counts()).waiting).toBe(1));
    const [item] = await e.mine();
    expect(item.path).toBe('chat/conversations/2/files');
    expect(item.body).toMatchObject({ kind: 'audio', ms: 4200 });
    expect((item.body as any).peaks).toMatch(/^[0-9a-v]{32}$/);
    expect(item.files?.[0]).toMatchObject({ field: 'file', name: 'voice.m4a', type: 'audio/mp4' });
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
  it('delete throws the recording away', async () => {
    setup();
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    await fireEvent.press(screen.getByTestId('mic'));
    await fireEvent.press(await screen.findByTestId('recDelete'));
    await screen.findByTestId('message');
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
});

describe('groups', () => {
  it('new group: a name and members are needed, then it is created and opened', async () => {
    setup();
    await wrap(<NewGroupScreen />);
    await screen.findByText('Aytam Staff');
    await fireEvent.press(screen.getByTestId('createGroup'));
    expect(screen.getByText('Required')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('g_title'), 'Field team');
    await fireEvent.press(screen.getByTestId('createGroup'));
    expect(screen.getByText('Choose at least one person.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pick-5'));
    await fireEvent.press(screen.getByTestId('createGroup'));
    await waitFor(() => expect(calls.some((c) => c.path === 'chat/groups')).toBe(true));
    expect(calls.find((c) => c.path === 'chat/groups')!.body).toEqual({ title: 'Field team', user_ids: [5] });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith({ name: 'room', id: 9 }));
  });
  it('settings: members, rename, theme; leaving is offered', async () => {
    setup();
    await wrap(<ChatInfoScreen id={2} />);
    await screen.findByText('Aytam Staff');
    expect(screen.getByText('Admin')).toBeTruthy();                      // the group's owner is tagged Admin
    await fireEvent.press(screen.getByText('Settings'));                 // theme and leaving are in the Settings tab
    await fireEvent.press(screen.getByTestId('theme-ocean'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ theme: 'ocean' });
    expect(screen.getByTestId('leave')).toBeTruthy();
  });
});

describe('chat list: WhatsApp-style layout', () => {
  it('shows the title, search bar, filter chips and rows with time, preview and unread count', async () => {
    setup(); await wrap(<ChatListScreen />);
    await screen.findByText('Chats');
    expect(screen.getByTestId('chatSearch')).toBeTruthy();
    for (const k of ['all', 'unread', 'groups']) expect(screen.getByTestId(`chip-${k}`)).toBeTruthy();
    expect(screen.getByText('Unread 1')).toBeTruthy();                // one chat has something new
    expect(screen.getByText(/President: Welcome all/)).toBeTruthy(); expect(screen.getByText(/Aisha: Voice message/)).toBeTruthy();   // groups name who wrote the last message
    expect(screen.getByText('2')).toBeTruthy();                       // the unread count of General
  });
  it('the Unread chip leaves only chats with something new; search narrows the list', async () => {
    setup(); await wrap(<ChatListScreen />);
    await screen.findByText('Field team');
    await fireEvent.press(screen.getByTestId('chip-unread'));
    expect(screen.queryByText('Field team')).toBeNull(); expect(screen.getByText('General')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('chip-all'));
    await fireEvent.changeText(screen.getByTestId('chatSearch'), 'field');
    expect(screen.queryByText('General')).toBeNull(); expect(screen.getByText('Field team')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('chatSearch'), 'zzz');
    await screen.findByText('No chats match.');
  });
  it('the round + opens a menu with New chat and New group', async () => {
    setup(); await wrap(<ChatListScreen />);
    await fireEvent.press(await screen.findByTestId('chatPlus'));
    await fireEvent.press(await screen.findByTestId('newGroup'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'newGroup' });
  });
});

describe('chat screen: WhatsApp-style layout', () => {
  const day = (offset: number, h = 10, min = 0) => new Date(2026, 10, 25 + offset, h, min).toISOString();
  it('shows the group name under the picture area, a day divider, the sender name once per run and the time inside the last bubble', async () => {
    setup();
    msgs = [base(1, { at: day(-1, 9, 5), body: 'first' }), base(2, { at: day(-1, 9, 6), body: 'second' }), base(3, { at: day(-1, 9, 7), body: 'third', user_id: 4, mine: true, user: 'President Admin' })];
    await wrap(<RoomScreen id={2} />);
    await screen.findByText('first');
    expect(screen.getAllByTestId('dayDivider')).toHaveLength(1);
    expect(screen.getAllByText('Aisha Ali')).toHaveLength(1);                      // one name above the run of two messages
    expect(screen.getAllByText(/^\d{1,2}:\d{2}/).length).toBe(2);                 // a time for the last bubble of each run, not for every message
  });
  it('the header shows the members under the name; video and call are shown but say "coming soon"', async () => {
    setup(); await wrap(<RoomScreen id={2} />);
    await screen.findByText('hello 1');
    expect(screen.getByText(/President/)).toBeTruthy();                            // from the group's member list
    expect(screen.getByTestId('soon-video').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('soon-call')).toBeTruthy();
  });
  it('a system note (imported chats) is a small centred line with no sender', async () => {
    setup();
    msgs = [base(1, { is_system: true, body: 'Aisha joined', user: null }), base(2, { body: 'hi' })];
    await wrap(<RoomScreen id={2} />);
    expect((await screen.findByTestId('systemLine')).props.children).toBe('Aisha joined');
  });
  it('an imported chat is read-only: no composer, one grey line', async () => {
    setup();
    const roMeta = { ...meta, conversation: { ...meta.conversation, read_only: true } };
    const orig = msgs; void orig;
    (meta as any).conversation.read_only = true;
    await wrap(<RoomScreen id={2} />);
    expect((await screen.findByTestId('readOnly')).props.children).toBe('This is an imported WhatsApp history. It is read-only.');
    expect(screen.queryByTestId('message')).toBeNull(); expect(screen.queryByTestId('mic')).toBeNull();
    (meta as any).conversation.read_only = false; void roMeta;
  });
  it('the composer: one pill with plus, field, smiley and mic; a thumbs-up outside sends 👍 and turns into Send while typing', async () => {
    setup(); await wrap(<RoomScreen id={2} />);
    await screen.findByTestId('message');
    expect(screen.getByTestId('attach')).toBeTruthy(); expect(screen.getByTestId('emoji')).toBeTruthy(); expect(screen.getByTestId('mic')).toBeTruthy();
    expect(screen.queryByTestId('camera')).toBeNull();   // photos are in the Plus menu
    expect(screen.getByTestId('like')).toBeTruthy(); expect(screen.queryByTestId('send')).toBeNull();
    await fireEvent.press(screen.getByTestId('like'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && (c.body as any)?.body === '\u{1F44D}')).toBe(true));
    await fireEvent.press(screen.getByTestId('emoji'));
    await fireEvent.press(screen.getByTestId('emo-🙏'));
    expect(screen.getByTestId('message').props.value).toBe('🙏');
    expect(screen.queryByTestId('like')).toBeNull(); expect(screen.getByTestId('send')).toBeTruthy();
  });
  it('a long press on a text message offers Copy', async () => {
    setup(); await wrap(<RoomScreen id={2} />);
    await fireEvent(await screen.findByTestId('msg-1'), 'longPress');
    await fireEvent.press(await screen.findByTestId('mx-copy'));
    await waitFor(() => expect(mockCopy).toHaveBeenCalledWith('hello 1'));
  });
  it('long press: a reaction is sent and shown under the message; tapping it again removes it', async () => {
    setup(); await wrap(<RoomScreen id={2} />);
    await fireEvent(await screen.findByTestId('msg-1'), 'longPress');
    await fireEvent.press(await screen.findByTestId('rx-❤️'));
    await screen.findByTestId('rxc-1-❤️');
    expect(calls.some((c) => c.method === 'PUT' && c.path === 'chat/conversations/2/messages/1/reaction' && c.body.emoji === '❤️')).toBe(true);
    await fireEvent.press(screen.getByTestId('rxc-1-❤️'));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === 'chat/conversations/2/messages/1/reaction')).toBe(true));
  });
  it('Reply quotes the message above the field and sends reply_to', async () => {
    setup(); await wrap(<RoomScreen id={2} />);
    await fireEvent(await screen.findByTestId('msg-1'), 'longPress');
    await fireEvent.press(await screen.findByTestId('mx-reply'));
    expect(screen.getByText('Replying to Aisha Ali')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('message'), 'ok');
    await fireEvent.press(screen.getByTestId('send'));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.path === 'chat/conversations/2/messages')?.body).toEqual({ body: 'ok', reply_to: 1 }));
    expect(screen.queryByTestId('replyBar')).toBeNull();
  });
  it('Star marks the message; Forward lists other chats and sends to the one picked; Delete is only on my own', async () => {
    msgs.push(base(5, { mine: true, user_id: 4, user: 'President Admin', body: 'mine' }));
    setup(); await wrap(<RoomScreen id={2} />);
    await fireEvent(await screen.findByTestId('msg-1'), 'longPress');
    expect(screen.queryByTestId('mx-del')).toBeNull();
    await fireEvent.press(screen.getByTestId('mx-star'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === 'chat/conversations/2/messages/1/star')).toBe(true));
    await fireEvent(await screen.findByTestId('msg-1'), 'longPress');
    expect(screen.getByText('Unstar')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mx-fwd'));
    await fireEvent.press(await screen.findByTestId('fwd-1'));
    await waitFor(() => expect(calls.find((c) => c.path === 'chat/conversations/2/messages/1/forward')?.body).toEqual({ to: [1] }));
    await fireEvent(await screen.findByTestId('msg-5'), 'longPress');
    expect(screen.getByTestId('mx-del')).toBeTruthy();
  });
  it('a deleted message shows "This message was deleted" and offers nothing', async () => {
    msgs.push(base(6, { body: null, deleted: true }));
    setup(); await wrap(<RoomScreen id={2} />);
    await screen.findByTestId('deleted-6');
    expect(screen.getByText('This message was deleted')).toBeTruthy();
  });
});

describe('group info: hero, buttons and tabs', () => {
  it('shows the photo, the name, "Group · N members", and Search / Call / Status that say "coming soon"', async () => {
    setup(); await wrap(<ChatInfoScreen id={2} />);
    await screen.findByText('Field team');
    expect(screen.getByText(/Group · \d+ members/)).toBeTruthy();
    for (const k of ['search', 'call', 'status']) expect(screen.getByTestId(`soon-${k}`).props.accessibilityState).toMatchObject({ disabled: true });
  });
  it('Members has Add people first; Settings has the name, Export chat (coming soon) and Leave', async () => {
    setup(); await wrap(<ChatInfoScreen id={2} />);
    await screen.findByTestId('addMembers');
    await fireEvent.press(screen.getByText('Settings'));
    expect(screen.getByTestId('exportChat')).toBeTruthy(); expect(screen.getByTestId('leave')).toBeTruthy();
  });
  it('Media counts the photos and voice messages and opens a photo in the viewer', async () => {
    setup();
    msgs = [base(1, { at: new Date(2026, 10, 20, 9, 0).toISOString(), body: null, file: { kind: 'image' } }), base(2, { at: new Date(2026, 10, 21, 9, 0).toISOString(), body: null, file: { kind: 'image' }, user: 'Zayd' }), base(3, { body: null, file: { kind: 'audio', ms: 3000 } }), base(4)];
    await wrap(<ChatInfoScreen id={2} />);
    await fireEvent.press(await screen.findByText('Media'));
    expect(screen.getByText('Photos 2')).toBeTruthy(); expect(screen.getByText('Voice messages 1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('media-2'));
    expect((await screen.findByTestId('viewerSender')).props.children).toBe('Zayd');
    expect(screen.getByTestId('thumb-1')).toBeTruthy(); expect(screen.getByTestId('thumb-2')).toBeTruthy();
  });
  it('the viewer: tapping a thumbnail moves to that photo; back closes it', async () => {
    setup();
    msgs = [base(1, { at: new Date(2026, 10, 20, 9, 0).toISOString(), body: null, file: { kind: 'image' }, user: 'Aisha Ali' }), base(2, { at: new Date(2026, 10, 21, 9, 0).toISOString(), body: null, file: { kind: 'image' }, user: 'Zayd' })];
    await wrap(<ChatInfoScreen id={2} />);
    await fireEvent.press(await screen.findByText('Media'));
    await fireEvent.press(screen.getByTestId('media-2'));
    expect((await screen.findByTestId('viewerSender')).props.children).toBe('Zayd');
    await fireEvent.press(screen.getByTestId('thumb-1'));
    expect(screen.getByTestId('viewerSender').props.children).toBe('Aisha Ali');
    expect(screen.getByTestId('viewerWhen').props.children).toMatch(/20 November 2026/);
    await fireEvent.press(screen.getByTestId('viewerBack'));
    expect(screen.queryByTestId('viewerSender')).toBeNull();
  });
});
