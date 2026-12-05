import { useSyncExternalStore } from 'react';

/** The person's accessibility choices for this phone: text size, bold text, high contrast text, reduce motion. */
export interface A11y { size: 0 | 1 | 2 | 3; bold: boolean; contrast: boolean; motion: boolean }
export const DEFAULT_A11Y: A11y = { size: 0, bold: false, contrast: false, motion: false };
/** Text size steps: the share of the normal size. */
export const SIZE_SCALE = [1, 1.15, 1.3, 1.5] as const;

let state: A11y = DEFAULT_A11Y;
let persist: ((a: A11y) => void) | null = null;
const listeners = new Set<() => void>();

const clean = (v: Partial<A11y> | null | undefined): A11y => ({
  size: ([0, 1, 2, 3] as const).includes(v?.size as 0) ? (v!.size as A11y['size']) : 0,
  bold: !!v?.bold, contrast: !!v?.contrast, motion: !!v?.motion,
});

/** At startup: take what was saved on this phone, and remember how to save changes. */
export function initA11y(saved: Partial<A11y> | null | undefined, save: (a: A11y) => void) {
  state = clean(saved); persist = save; listeners.forEach((l) => l());
}
export const getA11y = () => state;
/** For code outside a screen (colours) that must follow a change. */
export function onA11yChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
export function setA11y(patch: Partial<A11y>) {
  state = clean({ ...state, ...patch });
  listeners.forEach((l) => l());
  persist?.(state);
}
export function useA11y(): A11y {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}
/** For tests: back to the defaults, nothing saved. */
export function resetA11y() { state = DEFAULT_A11Y; persist = null; listeners.forEach((l) => l()); }
