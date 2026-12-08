import type { Route } from '../../nav/stack';

export type Target = { route: Route } | { section: string };

/** Page names the server puts on notices (made for the web app) and the main section each one opens. */
const SECTIONS: Record<string, string> = {
  dashboard: 'dashboard', index: 'dashboard', settings: 'settings', security: 'security', family: 'family', applications: 'applications',
  chat: 'chat', payments: 'payments', projects: 'projects', reports: 'reports', attendance: 'attendance', 'attendance-door': 'attendance', users: 'users',
  accounts: 'users', system: 'system', updates: 'updates', website: 'website', files: 'files', audit: 'audit', work: 'work', partners: 'partners',
  orphans: 'departments', departments: 'departments', 'photo-updates': 'photoupdates',
};

/**
 * Turns a notice link into the screen it opens in the app. The server sends web app addresses without a slash,
 * today without ".html" ("application?id=31", "room?c=12", "room?id=12", "edu-teacher?id=9", "security?ip=…", "attendance-door");
 * older notices still carry ".html", and "/app/…" is accepted too.
 * Returns null for anything unknown, so a bad or hostile link can only do nothing (it is never opened as a web address).
 */
export function targetFor(url: string | null | undefined): Target | null {
  if (!url || typeof url !== 'string') return null;
  const u = url.trim();
  if (!u || /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//')) return null;
  const [raw, query = ''] = u.split('#')[0].split('?');
  const page = raw.replace(/^\/+/, '').replace(/^(server\/)?app\//, '').replace(/\/+$/, '').replace(/\.html$/i, '').toLowerCase();
  const q = new URLSearchParams(query);
  const id = Number(q.get('id') ?? q.get('c'));
  const ok = Number.isInteger(id) && id > 0;
  switch (page) {
    case 'room': return ok ? { route: { name: 'room', id } } : { section: 'chat' };
    case 'photo-update': return ok ? { route: { name: 'photoUpdate', id } } : { section: 'photoupdates' };
    case 'application': return ok ? { route: { name: 'application', id } } : { section: 'applications' };
    case 'edu-teacher': return ok ? { route: { name: 'teacher', id } } : { route: { name: 'education' } };
    case 'edu-place': return ok ? { route: { name: 'place', id } } : { route: { name: 'education' } };
    case 'edu-curriculum': return ok ? { route: { name: 'curriculum', id } } : { route: { name: 'education' } };
    case 'person': return ok ? { route: { name: 'person', id } } : { route: { name: 'people' } };
    case 'edu-report': { const m = q.get('month') ?? ''; const month = /^\d{4}-\d{2}$/.test(m) ? m : undefined; return { route: ok ? { name: 'perfReport', id, month } : { name: 'perfReport', month } }; }
    case 'edu-reports': return { route: { name: 'eduReports' } };
    case 'education': case 'edu-teachers': return { route: { name: 'education' } };
    default: { const s = SECTIONS[page]; return s ? { section: s } : null; }
  }
}
