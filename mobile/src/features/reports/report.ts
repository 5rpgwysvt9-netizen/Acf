export const KINDS = ['changes', 'comment', 'message'] as const;
export const CHOICES = ['health', 'stage', 'grade', 'level', 'commitment'] as const;
export type Kind = (typeof KINDS)[number];

/** The years offered: next year, this one and the two before (as the PWA). */
export function reportYears(now = new Date()): number[] { const y = now.getFullYear(); return [y + 1, y, y - 1, y - 2]; }

/** A choice of the form: Arabic only in Arabic, else "English · Arabic" (options are [code, Arabic, English]). */
export function optionLabel(o: [string, string, string], lang: string): string { return lang === 'ar' ? o[1] : `${o[2]} · ${o[1]}`; }

/** Which letter of the "codes" string belongs to a text: the one a person edits by hand is forgotten (the system no longer wrote it). */
export function codeLetter(kind: Kind): string { return kind === 'changes' ? 'x' : kind.charAt(0); }

export interface Draft { responsible_name: string; responsible_relation: string; choices: Record<string, string>; changes: string; comment: string; message: string; codes: Record<string, string> }

export function draftFrom(values: any): Draft {
  const codes: Record<string, string> = {};
  String(values?.codes ?? '').split('|').forEach((c) => { if (c) codes[c.charAt(0)] = c; });
  return { responsible_name: values?.responsible_name ?? '', responsible_relation: values?.responsible_relation ?? '', choices: { ...(values?.choices ?? {}) }, changes: values?.changes ?? '', comment: values?.comment ?? '', message: values?.message ?? '', codes };
}

/** The body of PUT children/{id}/report. Only chosen choices are sent. */
export function reportBody(year: number, d: Draft): Record<string, unknown> {
  const choices: Record<string, string> = {};
  for (const k of CHOICES) if (d.choices[k]) choices[k] = d.choices[k];
  return { year, responsible_name: d.responsible_name.trim(), responsible_relation: d.responsible_relation.trim(), choices, codes: Object.values(d.codes).join('|'), changes: d.changes.trim(), comment: d.comment.trim(), message: d.message.trim() };
}

export type Counter = { text: 'rp_count' | 'rp_long'; n: number; m: number; over: boolean };
export function counterOf(text: string, limit: number): Counter { const n = text.length; return n > limit ? { text: 'rp_long', n, m: limit, over: true } : { text: 'rp_count', n, m: limit, over: false }; }
