import { useSyncExternalStore } from 'react';

/** The look the person chose (UPDATE-139): `classic` (the app as it was) or `beta` (the new design). Saved on the account; a copy stays on the phone so the next start opens in the right look. */
export type Design = 'classic' | 'beta';
let current: Design = 'classic';
const listeners = new Set<() => void>();
export const getDesign = (): Design => current;
export const isBeta = () => current === 'beta';
export const asDesign = (v: unknown): Design => (v === 'beta' ? 'beta' : 'classic');   // missing or anything else means classic
export function setDesign(d: Design) { if (d === current) return; current = d; listeners.forEach((l) => l()); }
export function onDesignChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
export function useDesign(): Design { return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => current, () => current); }
