export interface Partner {
  code: string;
  name_en: string;
  name_ar?: string | null;
  status: 'active' | 'paused' | 'not_setup' | string;
  logo?: string | null;
}

/**
 * Which partner the app works in (port of choosePartner in reference/pwa/assets/app.js).
 * Keeps the chosen partner while it works; a paused one gives way to a working one;
 * the President (`force`) may stay in a paused partner to look; with none working, the paused one stays.
 */
export function choosePartner(list: Partner[], want: string, force: boolean): Partner | null {
  const by = (c: string) => list.find((p) => p.code === c);
  const cur = by(want);
  const active = list.filter((p) => p.status === 'active');
  return (force && cur && cur.status === 'paused' ? cur : null)
    || (cur && cur.status === 'active' ? cur : null)
    || active[0]
    || (cur && cur.status === 'paused' ? cur : null)
    || by('dar_al_ber')
    || null;
}

export const partnerName = (p: Partner, lang: string) => (lang === 'ar' && p.name_ar ? p.name_ar : p.name_en);
