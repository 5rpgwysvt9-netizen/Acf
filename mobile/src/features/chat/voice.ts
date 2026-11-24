/** 32 bars, each one sign 0-v (0..31): how loud the voice was (the server keeps `peaks` as such a string, at most 64 signs). */
export const BARS = 32;

/** Loudness in decibels (about -60 quiet to 0 loud) as 0..1. */
export function levelFromDb(db: number | undefined | null): number {
  if (db === undefined || db === null || !isFinite(db)) return 0;
  return Math.max(0, Math.min(1, (db + 55) / 55));
}

/** The whole recording squeezed into BARS signs: the loudest moment of each slice. */
export function peaksOf(levels: number[]): string {
  if (!levels.length) return '';
  let out = '';
  for (let i = 0; i < BARS; i++) {
    const a = Math.floor((i * levels.length) / BARS);
    const b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / BARS));
    let mx = 0;
    for (let j = a; j < b && j < levels.length; j++) mx = Math.max(mx, levels[j]);
    out += Math.min(31, Math.round(mx * 31)).toString(32);
  }
  return out;
}

/** Bar heights (0..1) to draw for a message. Without peaks a soft wave is drawn. */
export function levelsOf(peaks: string | null | undefined): number[] {
  const out: number[] = [];
  for (let i = 0; i < BARS; i++) {
    const c = peaks ? peaks.charAt(Math.floor((i * peaks.length) / BARS)) : '';
    out.push(c ? parseInt(c, 32) / 31 : 0.3 + 0.25 * Math.abs(Math.sin(i * 1.7)));
  }
  return out;
}

/** 83000 ms as "1:23". */
export function fmtMs(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** At most two minutes per voice message (the server keeps 120 s). */
export const MAX_MS = 120000;
/** A tap is not a message. */
export const MIN_MS = 700;
