/** UPDATE-133: photo updates. Shapes of the server's answers (see FOUNDATION-CHANGES-FOR-MOBILE-APP.md, section 4). */
export interface DueItem { child_id: number; ref: string | null; name_en?: string | null; name_ar?: string | null; every: number; last_at?: string | null; due_on?: string | null; days_overdue?: number; waiting?: boolean }
export interface DueAnswer { items: DueItem[]; counts?: { due: number; waiting: number }; default_every?: number }
export interface UpdateRow {
  id: number; reference: string; status: 'pending' | 'approved' | 'rejected'; match: 'one' | 'none'; phone?: string | null; orphan_no?: string | null;
  child: { id: number; ref: string | null; name_en?: string | null; name_ar?: string | null } | null; photos: number; answers: number; how_is?: string | null; submitted_at?: string | null; reviewed_at?: string | null;
}
export interface UpdateDetail extends UpdateRow { fields?: { k: string; value: unknown; current?: unknown }[]; candidates?: { id: number; ref: string | null; name_en?: string | null; name_ar?: string | null }[]; note?: string | null; applied?: { fields: string[]; photos: number; removed: number } | null }
export interface FormAnswer { photo_required: boolean; how_is: boolean; intro_en?: string | null; intro_ar?: string | null; fields: { k: string; required: boolean; show_current: boolean }[]; askable?: string[] }
export type Every = 0 | 1 | 3;

/** The family-form link of this site (the server's short link /orphan/update). */
export function formLink(apiBase: string): string {
  return `${apiBase.replace(/server\/api\/?$/, '').replace(/\/?$/, '/')}orphan/update`;
}
/** "150264" shown as "ACF-150264"; nothing when the number is empty. */
export const orphanNo = (n?: string | null) => (n ? `ACF-${String(n).replace(/^acf-?/i, '')}` : '');
