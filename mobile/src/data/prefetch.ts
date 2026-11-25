import type { Engine } from './engine';
import { lastMonths } from './months';

/** What "Download for offline" saves: the lists first, then the pages inside them, only what this person may see. */
export interface Plan { can: (p: string) => boolean; months?: number; maxProfiles?: number; maxDetails?: number }

/** Pages that never need discovering: they have one fixed address. */
export function fixedPaths(can: (p: string) => boolean, months = 4, now = new Date()): string[] {
  const out = ['dashboard', 'notices', 'partners', 'setup'];
  if (can('projects.view')) out.push('projects');
  if (can('family.view_own')) out.push('my/family');
  if (can('attendance.clock')) out.push('attendance/me');
  if (can('applications.review')) out.push('applications');
  if (can('education.view')) out.push('edu/summary', 'edu/teachers', 'edu/institutions', 'edu/curricula');
  if (can('chat.use') || can('chat.guest')) out.push('chat/conversations');
  if (can('payments.view') || can('reports.view')) for (const m of lastMonths(now, 'en', months)) out.push(`payments?month=${m.k}`);
  return out;
}

const ids = (v: any, pick: (x: any) => unknown = (x) => x?.id): number[] => (Array.isArray(v) ? v.map(pick).filter((n): n is number => typeof n === 'number' && n > 0) : []);

/**
 * Makes this phone ready for offline work: saves the lists (orphans, applications, teachers, chats, payments of the last months, projects),
 * then the profile / detail page of the first ones in each list. Goes gently (a short pause between requests) and stops at once if the server says "too many".
 * Returns true when everything planned was saved, false when it had to stop early (no connection, or the server asked to slow down).
 */
export async function prepareOffline(engine: Pick<Engine, 'get' | 'getEvery' | 'prefetch'>, plan: Plan, onProgress?: (done: number, total: number) => void): Promise<boolean> {
  const { can } = plan;
  const maxProfiles = plan.maxProfiles ?? 120; const maxDetails = plan.maxDetails ?? 40;
  let done = 0; let total = 0; let ok = true;
  const run = async (paths: string[]): Promise<boolean> => {
    if (!paths.length || !ok) return ok;
    total += paths.length;
    const base = done;
    const res = await engine.prefetch(paths, 0, (d) => onProgress?.(base + d, total), 80);
    done = base + paths.length;
    if (res.stopped) ok = false;
    return ok;
  };

  // 1. the lists
  await run(fixedPaths(can, plan.months ?? 4));
  let kids: number[] = []; let apps: number[] = []; let teachers: number[] = []; let places: number[] = []; let curricula: number[] = []; let convs: number[] = [];
  const look = async <T,>(p: string): Promise<T | null> => { if (!ok) return null; try { return (await engine.get<T>(p)).data as T; } catch { ok = false; return null; } };
  if (can('children.view') && ok) {
    try { const all = await engine.getEvery<any>('children', {}); kids = ids(all.data).slice(0, maxProfiles); } catch { ok = false; }   // every page of the orphans list, so search works offline
  }
  if (can('applications.review')) apps = ids((await look<any>('applications'))?.items);
  if (can('education.view')) {
    teachers = ids(await look<any[]>('edu/teachers')); places = ids(await look<any[]>('edu/institutions')); curricula = ids(await look<any[]>('edu/curricula'));
  }
  if (can('chat.use') || can('chat.guest')) convs = ids(await look<any[]>('chat/conversations'));

  // 2. the pages inside them
  await run(kids.map((id) => `children/${id}`));
  await run(apps.slice(0, maxDetails).map((id) => `applications/${id}`));
  await run([...teachers.slice(0, maxDetails).map((id) => `edu/teachers/${id}`), ...places.slice(0, maxDetails).map((id) => `edu/institutions/${id}`), ...curricula.slice(0, maxDetails).map((id) => `edu/curricula/${id}`)]);
  await run(convs.slice(0, maxDetails).flatMap((id) => [`chat/conversations/${id}/messages`, `chat/conversations/${id}/info`]));
  onProgress?.(total, total);
  return ok;
}
