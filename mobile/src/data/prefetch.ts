/** Pages saved on the phone so they open offline later ("Download for offline"). Only what this person may see. */
export function offlinePaths(can: (p: string) => boolean): string[] {
  const out = ['dashboard', 'notices'];
  if (can('projects.view')) out.push('projects');
  if (can('family.view_own')) out.push('my/family');
  if (can('attendance.clock')) out.push('attendance/me');
  return out;
}
