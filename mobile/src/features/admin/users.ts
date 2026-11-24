export const ROLES = ['admin_maintenance', 'security_admin', 'staff'] as const;   // the President Admin is made and changed only by the System Admin
export const DEPTS = ['aytam', 'finance', 'projects', 'relief', 'education', 'hr', 'administration'] as const;
export const KINDS = ['staff', 'orphan', 'family'] as const;

export interface UserRow { id: number; name: string; email: string; username?: string | null; role: string; department?: string | null; active: boolean; access?: string[]; access_custom?: boolean; avatar?: string | null }
export interface Catalog { groups: { key: string; permissions: string[] }[]; defaults: Record<string, string[]> }

/** The body of PATCH users/{id}: only what changed. Returns null when nothing changed. */
export function editBody(u: UserRow, f: { role: string; username: string; department: string; active: boolean; access: string[]; accessTouched: boolean; confirm: string }, self: boolean): Record<string, unknown> | null {
  const body: Record<string, unknown> = {};
  if (f.role !== u.role) body.role = f.role;
  if (f.username.trim() && f.username.trim().toLowerCase() !== (u.username ?? '')) body.username = f.username.trim();
  if (f.role === 'staff' && (f.department !== (u.department ?? '') || f.role !== u.role)) body.department_key = f.department;
  if (f.role === 'staff' && f.accessTouched) body.access = f.access;
  if (!self && f.active !== !!u.active) body.active = f.active;
  if (!Object.keys(body).length) return null;
  body.confirm_password = f.confirm;
  return body;
}

/** The body of POST users. */
export function addBody(f: { name: string; email: string; username: string; role: string; department: string; password: string; confirm: string; access: string[] | null }): Record<string, unknown> {
  const body: Record<string, unknown> = { name: f.name.trim(), email: f.email.trim(), role: f.role, password: f.password, confirm_password: f.confirm };
  if (f.username.trim()) body.username = f.username.trim();
  if (f.role === 'staff') { body.department_key = f.department; if (f.access) body.access = f.access; }
  return body;
}
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
