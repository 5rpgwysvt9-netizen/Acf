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
it('bar holds Home + two places + Chat; the rest is under More', () => {
  const perms = ['children.view', 'chat.use', 'payments.view', 'projects.view', 'users.manage', 'audit.read'];
  const { core, more } = splitMenu(perms);
  expect(core.map((m) => m.id)).toEqual(['dashboard', 'users', 'chat']);
  expect(more.map((m) => m.id)).toEqual(expect.arrayContaining(['departments', 'payments', 'projects', 'audit']));
  expect(more.find((m) => m.id === 'settings')).toBeUndefined();
});
