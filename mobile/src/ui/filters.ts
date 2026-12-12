/**
 * Filters of a list, as on the website's tables: each filter is a field with a few values (Status: Active, Pending, Ended).
 * A list keeps `FilterState`: the filters that are on, each with the values chosen. A filter that is on with no value chosen shows "any" and keeps every row.
 */
export interface FilterOption { v: string; label: string; dot?: 'ok' | 'warn' | 'off' }
export interface FilterDef<T> { id: string; label: string; icon: string; group?: string; get: (r: T) => string; options: FilterOption[] }
export type FilterState = Record<string, string[]>;

export function applyFilters<T>(rows: T[], defs: FilterDef<T>[], st: FilterState): T[] {
  return rows.filter((r) => defs.every((d) => { const v = st[d.id]; return !v || !v.length || v.includes(d.get(r)); }));
}
/** Tick or untick one value; the filter turns on with its first tick. */
export function toggleValue(st: FilterState, id: string, v: string): FilterState {
  const cur = st[id] ?? [];
  return { ...st, [id]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
}
export function removeFilter(st: FilterState, id: string): FilterState {
  const next = { ...st }; delete next[id]; return next;
}
export const activeFilters = <T,>(defs: FilterDef<T>[], st: FilterState) => defs.filter((d) => st[d.id] !== undefined);
