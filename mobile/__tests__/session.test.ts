import { MemorySecrets, Session } from '../src/data/session';
import { MemoryStore } from '../src/data/store';

const u = (id: number) => ({ id, permissions: ['chat.use'] });

it('detects a different person and keeps nothing without remember me after restart', async () => {
  const store = new MemoryStore(), secrets = new MemorySecrets();
  const a = new Session(secrets, store);
  expect(await a.signIn('t1', u(1), false)).toBe(false);
  const b = new Session(secrets, store);
  await b.load();
  expect(b.token).toBeNull();   // not remembered
  expect(await b.signIn('t2', u(2), true)).toBe(true);   // other person => caller wipes
  const c = new Session(secrets, store);
  await c.load();
  expect(c.user?.id).toBe(2);
  expect(c.can('chat.use')).toBe(true);
});
it('clear removes token and user', async () => {
  const store = new MemoryStore(), secrets = new MemorySecrets();
  const s = new Session(secrets, store);
  await s.signIn('t', u(1), true);
  await s.clear();
  const n = new Session(secrets, store);
  await n.load();
  expect(n.user).toBeNull();
  expect(await secrets.get('acf_token')).toBeNull();
});
