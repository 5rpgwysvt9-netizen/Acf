import type { Store } from './store';

export interface SavedFile { uri: string; name: string; at: number; size: number; mime: string }
const KEY = 'savedFiles';

/** The files kept on this phone on purpose (a report PDF, a ZIP, a backup part), so they open without a connection. Per signed-in person: wiped on sign-out. */
export async function listSaved(store: Store): Promise<SavedFile[]> {
  return ((await store.metaGet<SavedFile[]>(KEY)) ?? []).slice().sort((a, b) => b.at - a.at);
}
export async function addSaved(store: Store, f: SavedFile): Promise<void> {
  const cur = (await store.metaGet<SavedFile[]>(KEY)) ?? [];
  await store.metaSet(KEY, [f, ...cur.filter((x) => x.uri !== f.uri)]);
}
export async function removeSavedEntry(store: Store, uri: string): Promise<void> {
  const cur = (await store.metaGet<SavedFile[]>(KEY)) ?? [];
  await store.metaSet(KEY, cur.filter((x) => x.uri !== uri));
}
export async function clearSavedList(store: Store): Promise<void> { await store.metaSet(KEY, []); }
