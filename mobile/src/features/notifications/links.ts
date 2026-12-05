import type { Route } from '../../nav/stack';

export type Target = { route: Route } | { section: string };

/** The page names the server puts on notices (they were made for the web app) and the main section each one opens. */
const SECTIONS: Record<string, string> = {
  'dashboard.html': 'dashboard', 'settings.html': 'settings', 'security.html': 'security', 'family.html': 'family', 'applications.html': 'applications',
  'chat.html': 'chat', 'payments.html': 'payments', 'projects.html': 'projects', 'reports.html': 'reports', 'attendance.html': 'attendance', 'users.html': 'users',
  'system.html': 'system', 'updates.html': 'updates', 'website.html': 'website', 'files.html': 'files', 'audit.html': 'audit', 'work.html': 'work', 'partners.html': 'partners',
};

/**
 * Turns a notice link ("room.html?c=4", "edu-teacher.html?id=9", "security.html?ip=…") into the screen it opens in the app.
 * Returns null for anything unknown, so a bad or hostile link can only do nothing (it is never opened as a web address).
 */
export function targetFor(url: string | null | undefined): Target | null {
  if (!url || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return null;
  const [page, query = ''] = url.split('#')[0].split('?');
  const q = new URLSearchParams(query);
  const id = Number(q.get('id') ?? q.get('c'));
  const ok = Number.isInteger(id) && id > 0;
  if (page === 'room.html') return ok ? { route: { name: 'room', id } } : { section: 'chat' };
  if (page === 'photo-update.html' || page === 'photo-update') return ok ? { route: { name: 'photoUpdate', id } } : { section: 'photoupdates' };
  if (page === 'photo-updates.html' || page === 'photo-updates') return { section: 'photoupdates' };
  if (page === 'application.html') return ok ? { route: { name: 'application', id } } : { section: 'applications' };
  if (page === 'edu-teacher.html') return ok ? { route: { name: 'teacher', id } } : { route: { name: 'education' } };
  if (page === 'edu-place.html') return ok ? { route: { name: 'place', id } } : { route: { name: 'education' } };
  if (page === 'edu-curriculum.html') return ok ? { route: { name: 'curriculum', id } } : { route: { name: 'education' } };
  if (page === 'person.html') return ok ? { route: { name: 'person', id } } : { route: { name: 'people' } };
  if (page === 'education.html') return { route: { name: 'education' } };
  const s = SECTIONS[page];
  return s ? { section: s } : null;
}
