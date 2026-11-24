export type SetupTarget =
  | { kind: 'sheet'; role: 'security_admin' | 'president_admin' }
  | { kind: 'section'; id: string }
  | { kind: 'orphanForm' }
  | { kind: 'addUser'; role?: string; dept?: string };

/** Where a step of "Getting started" goes in the app (the server sends the web page it belongs to). */
export function setupTarget(to: string): SetupTarget {
  if (to.startsWith('sheet:')) return { kind: 'sheet', role: to.slice(6) as 'security_admin' | 'president_admin' };
  const page = /^([a-z-]+)\.html/.exec(to)?.[1] ?? '';
  const q = new URLSearchParams(to.includes('?') ? to.slice(to.indexOf('?') + 1) : '');
  if (page === 'users' && q.get('add')) return { kind: 'addUser', role: q.get('role') ?? undefined, dept: q.get('dept') ?? undefined };
  if (page === 'people' && q.get('add')) return { kind: 'orphanForm' };
  const map: Record<string, string> = { users: 'users', system: 'system', website: 'website', projects: 'projects', people: 'departments', dashboard: 'dashboard' };
  return { kind: 'section', id: map[page] ?? 'dashboard' };
}
