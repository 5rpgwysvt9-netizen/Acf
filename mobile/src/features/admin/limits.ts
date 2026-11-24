/** The sign-in and request limits: [key, label, hint]. Each stays inside the safe range the server gives. */
export const LIM_FIELDS: [string, string, string?][] = [
  ['attempts_per_minute', 'lim_try', 'lim_try_h'], ['lockout_attempts', 'lim_lock', 'lim_lock_h'], ['lockout_minutes', 'lim_lock_min'], ['login_per_minute', 'lim_login'],
  ['api_per_minute_user', 'lim_api_u'], ['api_per_minute_ip', 'lim_api_ip'], ['idle_minutes_privileged', 'lim_idle_p'], ['idle_minutes_default', 'lim_idle_d'],
  ['max_hours_privileged', 'lim_max_p'], ['max_hours_default', 'lim_max_d'], ['remember_days_privileged', 'lim_rem_p', 'lim_rem_h'], ['remember_days', 'lim_rem_d'],
];
export interface Range { min: number; max: number; default: number }
/** Values typed as text to the body the server wants; returns the first field outside its range, if any. */
export function limitsBody(values: Record<string, string>, ranges: Record<string, Range>): { body: Record<string, number> } | { bad: string } {
  const body: Record<string, number> = {};
  for (const [k] of LIM_FIELDS) {
    const n = parseInt(values[k] ?? '', 10);
    const r = ranges[k];
    if (!Number.isFinite(n) || (r && (n < r.min || n > r.max))) return { bad: k };
    body[k] = n;
  }
  return { body };
}
