import { allowed, splitMenu } from '../src/auth/menu';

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
it('bar is as the website: up to five places; with more, four and Settings, the rest go to Settings', () => {
  const perms = ['children.view', 'chat.use', 'payments.view', 'projects.view', 'users.manage', 'audit.read', 'partners.manage'];
  const { core, more } = splitMenu(perms);
  expect(core).toHaveLength(5);
  expect(core.map((m) => m.id)).toEqual(['chat', 'dashboard', 'departments', 'partners', 'settings']);
  expect(more.map((m) => m.id)).toEqual(expect.arrayContaining(['payments', 'projects', 'users', 'audit']));
  expect(more.find((m) => m.id === 'settings')).toBeUndefined();
});
it('a role with five places or fewer shows them all and nothing is left over', () => {
  const { core, more } = splitMenu(['family.view_own', 'chat.guest']);
  expect(core.map((m) => m.id)).toEqual(['chat', 'dashboard', 'family', 'settings']);
  expect(more).toEqual([]);
});
