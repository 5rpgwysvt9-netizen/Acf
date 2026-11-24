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
  it('exist in English', () => expect([...used].filter((k) => !(k in en))).toEqual([]));
  it('exist in Arabic', () => expect([...used].filter((k) => !(k in ar))).toEqual([]));
});
