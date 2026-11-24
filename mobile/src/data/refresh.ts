/** "Pull down to refresh": every screen's data loader listens here; a pull reloads everything on screen. */
type Loader = () => Promise<void> | void;
const loaders = new Set<Loader>();

export function onRefresh(l: Loader): () => void {
  loaders.add(l);
  return () => { loaders.delete(l); };
}
export async function refreshAll(): Promise<void> {
  await Promise.allSettled([...loaders].map((l) => Promise.resolve().then(l)));
}
