/** Carries "open this notice link" from outside the screens (a tapped push) to the Shell, even if the Shell is not on screen yet. */
type Listener = (url: string) => void;
let listener: Listener | null = null;
let pending: string | null = null;

export function emitLink(url: string) { if (listener) listener(url); else pending = url; }
/** The Shell listens; a link that arrived earlier is delivered at once. Returns the way to stop listening. */
export function onLink(l: Listener): () => void {
  listener = l;
  if (pending) { const p = pending; pending = null; l(p); }
  return () => { if (listener === l) listener = null; };
}
export const clearPending = () => { pending = null; };
