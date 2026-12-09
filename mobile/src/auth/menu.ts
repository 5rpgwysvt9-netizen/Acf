/** Role menus. [id, text key, permissions (any of, `|`) or null for everyone, icon]. Port of MENU in reference/pwa/assets/app.js. */
export type MenuItem = { id: string; label: string; perm: string | null; icon: string };

export const MENU: MenuItem[] = [
  { id: 'dashboard', label: 'n_home', perm: null, icon: 'grid' },
  { id: 'chat', label: 'n_chat', perm: 'chat.use|chat.guest', icon: 'chat' },
  { id: 'departments', label: 'n_dept', perm: 'children.view|education.view', icon: 'dept' },
  { id: 'attendance', label: 'n_att', perm: 'attendance.clock|attendance.manage', icon: 'clock' },
  { id: 'work', label: 'n_work', perm: 'work.view', icon: 'pulse' },
  { id: 'applications', label: 'n_apps', perm: 'applications.review', icon: 'file' },
  { id: 'photoupdates', label: 'n_photoup', perm: 'updates.review', icon: 'camera' },
  { id: 'payments', label: 'n_pay', perm: 'payments.view', icon: 'wallet' },
  { id: 'projects', label: 'n_proj', perm: 'projects.view', icon: 'folder' },
  { id: 'website', label: 'n_website', perm: 'site.edit', icon: 'globe' },
  { id: 'reports', label: 'n_rep', perm: 'reports.view', icon: 'file' },
  { id: 'family', label: 'n_family', perm: 'family.view_own', icon: 'users' },
  { id: 'mine', label: 'n_mine', perm: 'teacher.self', icon: 'edit' },
  { id: 'files', label: 'n_files', perm: 'files.all', icon: 'box' },
  { id: 'users', label: 'n_users', perm: 'users.manage', icon: 'shield' },
  { id: 'partners', label: 'n_partners', perm: 'partners.manage', icon: 'handshake' },
  { id: 'audit', label: 'n_audit', perm: 'audit.read', icon: 'file' },
  { id: 'system', label: 'n_system', perm: 'system.health', icon: 'sliders' },
  { id: 'security', label: 'n_security', perm: 'system.traffic', icon: 'shield' },
  { id: 'updates', label: 'n_updates', perm: 'system.updates', icon: 'download' },
  { id: 'settings', label: 'n_set', perm: null, icon: 'sliders' },
];

const PRI = ['dashboard', 'departments', 'partners', 'attendance', 'work', 'applications', 'photoupdates', 'payments', 'website', 'projects', 'users', 'system', 'security', 'updates', 'audit', 'files', 'family', 'mine', 'reports', 'settings'];

/** Places that are not in the tab bar or the More list: they are opened from the Orphans settings page, the Home cards and notification links. */
export const HIDDEN_PLACES = ['applications', 'photoupdates'];

export function allowed(permissions: string[]): MenuItem[] {
  return MENU.filter((m) => !m.perm || m.perm.split('|').some((p) => permissions.includes(p)));
}

/** What the person may open, tab bar places only: no Applications or Photo updates; Reports only for people without the orphans department (Finance, for example). */
export function barPlaces(permissions: string[]): MenuItem[] {
  return allowed(permissions).filter((m) => !HIDDEN_PLACES.includes(m.id) && !(m.id === 'reports' && permissions.includes('children.view')));
}

export const MORE_TAB: MenuItem = { id: '__more', label: 'n_more', perm: null, icon: 'dots' };

/**
 * The tab bar: up to five. With more than four places besides Settings, three places, then More, then Settings (always last).
 * Classic order: Chat, Home, Departments, then the role's places. Beta takes Home out and puts it at position ceil(n / 2) of the
 * remaining tabs (five tabs: Chat, Departments, Home, More, Settings). `more` is what the More tab lists.
 */
/** The bar's places. Home is in the middle in both designs (UPDATE-155): take Home out, then put it back at ceil(length / 2), as the web does. */
export function splitMenu(permissions: string[]): { tabs: MenuItem[]; more: MenuItem[] } {
  const first = ['chat', 'dashboard'];
  const rank = (id: string) => { const f = first.indexOf(id); return f >= 0 ? f - 100 : PRI.indexOf(id); };
  const sorted = barPlaces(permissions).sort((a, b) => rank(a.id) - rank(b.id));
  const settings = sorted.find((m) => m.id === 'settings');
  const others = sorted.filter((m) => m.id !== 'settings');
  const hasMore = others.length > 4;
  const places = hasMore ? others.slice(0, 3) : others;
  let tabs: MenuItem[] = [...places, ...(hasMore ? [MORE_TAB] : []), ...(settings ? [settings] : [])];
  const home = tabs.find((m) => m.id === 'dashboard');
  if (home) { const rest = tabs.filter((m) => m !== home); rest.splice(Math.ceil(rest.length / 2), 0, home); tabs = rest; }
  return { tabs, more: hasMore ? others.slice(3) : [] };
}
