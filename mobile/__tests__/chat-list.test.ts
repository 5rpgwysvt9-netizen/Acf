import { filterConvs, lastKind, listTime, unreadTotal, type ListConv } from '../src/features/chat/listFormat';

const now = new Date(2026, 10, 25, 15, 0);   // Wednesday 25 Nov 2026, 15:00
const L = { yesterday: 'Yesterday' };
const at = (d: number, h = 9) => new Date(2026, 10, 25 - d, h, 30).toISOString();

describe('time at the end of a chat row', () => {
  it('today the time, yesterday the word, this week the weekday, older the date', () => {
    expect(listTime(at(0, 9), now, 'en-GB', L)).toMatch(/9:30|09:30/);
    expect(listTime(at(1), now, 'en-GB', L)).toBe('Yesterday');
    expect(listTime(at(3), now, 'en-GB', L)).toBe('Sunday');
    expect(listTime(at(6), now, 'en-GB', L)).toBe('Thursday');
    expect(listTime(at(7), now, 'en-GB', L)).toBe('18/11/26');
    expect(listTime(at(40), now, 'en-GB', L)).toBe('16/10/26');
  });
  it('late last night is still "yesterday"; nothing or a bad date gives nothing', () => {
    expect(listTime(new Date(2026, 10, 24, 23, 59).toISOString(), now, 'en-GB', L)).toBe('Yesterday');
    expect(listTime(null, now, 'en-GB', L)).toBe(''); expect(listTime('nonsense', now, 'en-GB', L)).toBe('');
  });
  it('the weekday follows the language', () => { expect(listTime(at(3), now, 'ar', L)).toMatch(/الأحد/); });
});

describe('last message kind', () => {
  it('knows photos, voice messages and cards', () => {
    expect(lastKind('[photo]')).toBe('photo'); expect(lastKind('[image]')).toBe('photo'); expect(lastKind('[voice]')).toBe('voice'); expect(lastKind('[child]')).toBe('card');
    expect(lastKind('Hello')).toBe('text'); expect(lastKind(null)).toBe('none'); expect(lastKind('')).toBe('none');
  });
});

describe('filter and search', () => {
  const list: ListConv[] = [
    { id: 1, type: 'general', title: 'General', last: 'Welcome all', last_by: 'President Admin', unread: 2 },
    { id: 2, type: 'group', title: 'Field team', last: '[voice]', last_by: 'Aisha Ali', unread: 0 },
    { id: 3, type: 'direct', title: 'Fauzie Adel', other: { name: 'Fauzie Adel' }, last: 'See you tomorrow', last_by: 'Fauzie Adel', unread: 1 },
    { id: 4, type: 'group', title: 'مجموعة الأيتام', last: 'تم', last_by: null, unread: 0 },
  ];
  it('All shows everything; Unread only chats with something new; Groups leaves out one-to-one chats', () => {
    expect(filterConvs(list, '', 'all')).toHaveLength(4);
    expect(filterConvs(list, '', 'unread').map((c) => c.id)).toEqual([1, 3]);
    expect(filterConvs(list, '', 'groups').map((c) => c.id)).toEqual([1, 2, 4]);
    expect(filterConvs(list.map((c) => ({ ...c, favourite: c.id === 2 })), '', 'fav').map((c) => c.id)).toEqual([2]);
  });
  it('search finds chat titles, people and message text, words in any order', () => {
    expect(filterConvs(list, 'field', 'all').map((c) => c.id)).toEqual([2]);
    expect(filterConvs(list, 'adel fauzie', 'all').map((c) => c.id)).toEqual([3]);
    expect(filterConvs(list, 'tomorrow', 'all').map((c) => c.id)).toEqual([3]);
    expect(filterConvs(list, 'aisha', 'all').map((c) => c.id)).toEqual([2]);
  });
  it('search ignores Arabic vowel marks and letter variants, and the chat is found by its shown name', () => {
    expect(filterConvs(list, 'الايتام', 'all').map((c) => c.id)).toEqual([4]);
    expect(filterConvs(list, 'gener', 'all', 'General').map((c) => c.id)).toEqual([1]);
    expect(filterConvs(list, 'عام', 'all', 'عام').map((c) => c.id)).toEqual([1]);
  });
  it('a filter and a search work together, and the unread chats are counted', () => {
    expect(filterConvs(list, 'fauzie', 'unread').map((c) => c.id)).toEqual([3]); expect(filterConvs(list, 'field', 'unread')).toEqual([]);
    expect(unreadTotal(list)).toBe(2);
  });
});
