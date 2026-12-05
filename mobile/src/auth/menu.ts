/** Role menus. [id, text key, permissions (any of, `|`) or null for everyone, icon]. Port of MENU in reference/pwa/assets/app.js. */
export type MenuItem = { id: string; label: string; perm: string | null; icon: string };

export const MENU: MenuItem[] = [
  { id: 'dashboard', label: 'n_home', perm: null, icon: 'grid' },
  { id: 'chat', label: 'n_chat', perm: 'chat.use|chat.guest', icon: 'chat' },
  { id: 'departments', label: 'n_dept', perm: 'children.view|education.view', icon: 'folder' },
  { id: 'attendance', label: 'n_att', perm: 'attendance.clock|attendance.manage', icon: 'clock' },
  { id: 'work', label: 'n_work', perm: 'work.view', icon: 'pulse' },
  { id: 'applications', label: 'n_apps', perm: 'applications.review', icon: 'file' },
  { id: 'photoupdates', label: 'n_photoup', perm: 'updates.review', icon: 'camera' },
  { id: 'payments', label: 'n_pay', perm: 'payments.view', icon: 'wallet' },
  { id: 'projects', label: 'n_proj', perm: 'projects.view', icon: 'folder' },
  { id: 'website', label: 'n_website', perm: 'site.edit', icon: 'globe' },
  { id: 'reports', label: 'n_rep', perm: 'reports.view', icon: 'file' },
  { id: 'family', label: 'n_family', perm: 'family.view_own', icon: 'users' },
  { id: 'files', label: 'n_files', perm: 'files.all', icon: 'box' },
  { id: 'users', label: 'n_users', perm: 'users.manage', icon: 'shield' },
  { id: 'partners', label: 'n_partners', perm: 'partners.manage', icon: 'share' },
  { id: 'audit', label: 'n_audit', perm: 'audit.read', icon: 'file' },
  { id: 'system', label: 'n_system', perm: 'system.health', icon: 'sliders' },
  { id: 'security', label: 'n_security', perm: 'system.traffic', icon: 'shield' },
  { id: 'updates', label: 'n_updates', perm: 'system.updates', icon: 'download' },
  { id: 'settings', label: 'n_set', perm: null, icon: 'sliders' },
];

const PRI = ['dashboard', 'departments', 'partners', 'attendance', 'work', 'applications', 'photoupdates', 'payments', 'website', 'projects', 'users', 'system', 'security', 'updates', 'audit', 'files', 'family', 'reports', 'settings'];
const FILL = ['departments', 'payments', 'applications', 'photoupdates', 'projects', 'system', 'updates', 'audit', 'reports', 'website', 'family'];

export function allowed(permissions: string[]): MenuItem[] {
  return MENU.filter((m) => !m.perm || m.perm.split('|').some((p) => permissions.includes(p)));
}

/** Same split as the PWA top bar: Home, Accounts (or the first place you work in), Chat in the bar; everything else under More. */
export function splitMenu(permissions: string[]): { core: MenuItem[]; more: MenuItem[] } {
  const sorted = allowed(permissions).sort((a, b) => PRI.indexOf(a.id) - PRI.indexOf(b.id));
  const find = (k: string) => sorted.find((x) => x.id === k);
  const home = find('dashboard'), chat = find('chat'), acc = find('users');
  const middle: MenuItem[] = acc ? [acc] : [];
  for (const k of FILL) {
    const m = find(k);
    if (m && middle.length < 3 - (home ? 1 : 0) - (chat ? 1 : 0) && !middle.includes(m)) middle.push(m);
  }
  const core = [...(home ? [home] : []), ...middle, ...(chat ? [chat] : [])];
  return { core, more: sorted.filter((m) => !core.includes(m) && m.id !== 'settings') };
}
