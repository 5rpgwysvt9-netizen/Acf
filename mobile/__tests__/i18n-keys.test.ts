import fs from 'fs';
import path from 'path';
import en from '../src/i18n/en.json';
import ar from '../src/i18n/ar.json';

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []));
}

/** Every text key the screens use must exist in both languages (a missing key would show its raw name). */
describe('text keys', () => {
  const used = new Set<string>();
  for (const f of files(path.join(__dirname, '..', 'src'))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\bt\(\s*'([a-z0-9_]+)'/g)) used.add(m[1]);
    for (const m of src.matchAll(/label=\{t\('([a-z0-9_]+)'\)\}/g)) used.add(m[1]);
  }
  // keys built at run time
  for (const k of ['new', 'approved', 'rejected']) used.add(`ap_${k}`);
  for (const k of ['birth_certificate', 'father_death_certificate', 'school_record', 'guardian_id', 'case_study']) used.add(`d_${k}`);
  for (const k of ['active', 'pending', 'ended', 'good', 'needs_followup', 'all']) used.add(k);
  for (const k of ['active', 'paused', 'not_setup']) used.add(`pt_s_${k}`);
  const fam = (prefix: string, items: string[]) => items.forEach((i) => used.add(`${prefix}${i}`));
  fam('st_', ['present', 'late', 'absent', 'leave', 'pending', 'leave_unpaid', 'rest', 'before', 'upcoming', 'holiday', 'excused']);
  fam('tb_', ['today', 'records', 'people', 'payroll', 'setup']);
  fam('wd', ['1', '2', '3', '4', '5', '6', '7']);
  fam('at_s_', ['present', 'absent', 'excused', 'clear']);
  fam('lv_', ['annual', 'sick', 'emergency', 'unpaid', 'other', 'paid', 'unp']);
  fam('c_', ['present', 'late', 'absent', 'leave', 'pending']);
  fam('wk_s_', ['active', 'recent', 'away', 'never']);
  fam('wk_a_', ['orphans', 'finance', 'projects', 'education', 'attendance', 'chat', 'website', 'accounts', 'other']);
  fam('wk_d_', ['aytam', 'finance', 'projects', 'relief', 'education', 'hr', 'administration']);
  fam('au_', ['all', 'security', 'accounts', 'orphans', 'finance', 'projects', 'education', 'website', 'chat', 'attendance', 'system']);
  fam('wk_', ['today', 'week', 'month']);
  fam('th_', ['lime', 'ocean', 'sunset', 'rose', 'violet', 'graphite']);
  fam('k_', ['child', 'application', 'project', 'payment', 'user', 'report', 'site', 'voice', 'photo']);
  fam('grp_k_', ['orphan', 'family']);
  fam('grp_t_', ['staff', 'orphan', 'family']);
  fam('', ['at_st_pending', 'dash_unverified', 'oa_title', 'oa_note', 'oa_reset', 'sf_title', 'sf_note', 'sf_none']);
  fam('cs_', ['active', 'ending_soon', 'expired', 'none']);
  fam('tb_', ['teachers', 'salaries', 'institutions', 'curricula']);
  for (const k of ['nw_teacher', 'nw_institution', 'nw_curriculum', 'nw_s_basic', 'nw_s_work', 'nw_s_assign', 'nw_s_place', 'nw_s_contact', 'f_male', 'f_female', 's_active', 's_inactive', 's_ended', 's_archived', 'f_madrasa', 'f_markaz', 'f_own', 'f_partner', 'sal_bank', 'sal_cash', 'tp_bank', 'tp_cash']) used.add(k);
  for (const g of ['teacher', 'assign', 'institution', 'curriculum']) for (const k of (require('../src/features/education/fields').SCHEMA[g] as { key: string }[]).map((x) => x.key)) used.add(k);   // eslint-disable-line @typescript-eslint/no-require-imports
  // Phase 6: lists known in the app
  fam('role_', ['admin_maintenance', 'security_admin', 'staff', 'user', 'president_admin', 'system_admin']);
  fam('dept_', ['aytam', 'finance', 'projects', 'relief', 'education', 'hr', 'administration']);
  fam('cf_l_', ['off', 'essentially_off', 'low', 'medium', 'high', 'under_attack']);
  fam('k_ev_', ['blocked', 'login', 'login_failed', 'login_locked', 'throttled', 'denied', 'not_found']);
  fam('cat_', ['orphan', 'edu', 'alimni', 'waqf', 'water', 'mosque', 'relief', 'train']);
  fam('accf_', ['staff', 'orphan', 'family']);
  // Phase 6: names the server sends (checks, setup steps, permission groups and permissions): every English one must also be in Arabic
  for (const k of Object.keys(en)) if (/^(sec_|sech_|st_|sd_|p_|acc_g_|ws_|wp_)/.test(k)) used.add(k);
  it('exist in English', () => expect([...used].filter((k) => !(k in en))).toEqual([]));
  it('exist in Arabic', () => expect([...used].filter((k) => !(k in ar))).toEqual([]));
});
