import { allowed, barPlaces, splitMenu } from '../src/auth/menu';

it('family user sees home, chat, family and settings only', () => {
  const ids = allowed(['family.view_own', 'chat.guest']).map((m) => m.id);
  expect(ids).toEqual(['dashboard', 'chat', 'family', 'settings']);
});
it('a technical admin without chat never sees chat or orphans', () => {
  const ids = allowed(['system.health']).map((m) => m.id);
  expect(ids).not.toContain('chat');
  expect(ids).not.toContain('departments');
  expect(ids).toContain('system');
});
it('the bar shows up to five; with more than four places it is three places, More and Settings', () => {
  const perms = ['children.view', 'chat.use', 'payments.view', 'projects.view', 'users.manage', 'audit.read', 'partners.manage', 'applications.review', 'updates.review'];
  const { tabs, more } = splitMenu(perms);
  expect(tabs.map((m) => m.id)).toEqual(['chat', 'departments', 'dashboard', '__more', 'settings']);
  expect(more.map((m) => m.id)).toEqual(expect.arrayContaining(['partners', 'payments', 'projects', 'users', 'audit']));
  expect(more.map((m) => m.id)).not.toContain('applications');   // Applications and Photo updates are in no menu
  expect(more.map((m) => m.id)).not.toContain('photoupdates');
});
it('a role with four places or fewer shows them all, Settings last', () => {
  const { tabs, more } = splitMenu(['family.view_own', 'chat.guest']);
  expect(tabs.map((m) => m.id)).toEqual(['chat', 'family', 'dashboard', 'settings']);
  expect(more).toEqual([]);
});
it('Reports stays for Finance but not for people with the orphans department', () => {
  expect(splitMenu(['reports.view', 'payments.view']).tabs.map((m) => m.id)).toContain('reports');
  expect(barPlaces(['reports.view', 'children.view']).map((m) => m.id)).not.toContain('reports');
});
it('Home is in the middle in both designs (UPDATE-155): Chat, Departments, Home, More, Settings', () => {
  const perms = ['children.view', 'chat.use', 'payments.view', 'projects.view', 'users.manage'];
  expect(splitMenu(perms).tabs.map((m) => m.id)).toEqual(['chat', 'departments', 'dashboard', '__more', 'settings']);
  expect(splitMenu(['family.view_own', 'chat.guest']).tabs.map((m) => m.id)).toEqual(['chat', 'family', 'dashboard', 'settings']);   // 4 tabs: Home in the third place
});
