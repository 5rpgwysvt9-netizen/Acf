import { t } from '../../i18n';

/** Seconds as "1h 5m" / "12m". */
export function dur(sec: number): string {
  sec = Math.max(0, Math.round(sec || 0));
  let h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  if (m === 60) { h++; m = 0; }
  return h ? `${h}${t('wk_h')} ${m}${t('wk_m')}` : `${m}${t('wk_m')}`;
}

/** "Last active 5 min ago" / "Not active yet". */
export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return t('wk_never');
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return t('wk_last', { x: t('wk_just') });
  if (mins < 60) return t('wk_last', { x: t('wk_min_ago', { n: mins }) });
  if (mins < 24 * 60) return t('wk_last', { x: t('wk_h_ago', { n: Math.floor(mins / 60) }) });
  return t('wk_last', { x: new Date(iso).toLocaleString() });
}

/** "Orphans · 42 · Other · 1". */
export function areasText(map: Record<string, number>): string {
  return Object.keys(map || {}).map((k) => `${t(`wk_a_${k}`)} · ${map[k]}`).join('  ');
}
