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

/** The same choices as the account keeps them (web UPDATE-75), so they follow the person to every device. */
const SIZES = ['standard', 'large', 'larger', 'largest'] as const;
export function a11yToPrefs(a: A11y): Record<string, string | boolean> {
  return { text_size: SIZES[a.size], bold_text: a.bold, high_contrast: a.contrast, reduce_motion: a.motion };
}
/** The account's choices (from sign-in or `GET me`), applied on this phone. Does nothing when the account has none saved yet. */
export function adoptA11y(prefs: Record<string, unknown> | null | undefined) {
  if (!prefs || !['text_size', 'bold_text', 'high_contrast', 'reduce_motion'].some((k) => k in prefs)) return;
  const i = SIZES.indexOf(String(prefs.text_size ?? 'standard') as typeof SIZES[number]);
  const next = clean({ size: (i < 0 ? 0 : i) as A11y['size'], bold: prefs.bold_text === true, contrast: prefs.high_contrast === true, motion: prefs.reduce_motion === true });
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  setA11y(next);
}
