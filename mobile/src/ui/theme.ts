/**
 * Tokens from the web's style.css (DESIGN-CHANGES section 1): white page, near-black ink, neutral greys, the accent for the main action only.
 * The accent family (lime, lime2, accentSoft, brand) and onAccent follow the System Admin's branding at run time (see brand.ts):
 * read them while drawing (inline styles), never inside StyleSheet.create, so a new colour reaches every screen.
 */
export const color = {
  bg: '#ffffff', card: '#ffffff', ink: '#111111', text: '#3b3b3b', muted: '#737373',
  line: 'rgba(0,0,0,0.08)', cardLine: 'rgba(0,0,0,0.035)', fill: '#f1f1f1',
  soft: '#ebebeb',
  lime: '#9acd32', lime2: '#c5ec6e', accentSoft: '#f1f8d8', brand: '#3f7010',
  /** text and icons on an accent-coloured button (black or white, from the branding's ink choice) */
  onAccent: '#121212',
  danger: '#b91c1c', dot: '#e5484d', badText: '#c4282d', white: '#ffffff',
};
/** --r-lg 1.75rem, --r-md 1.25rem, --r-sm .9rem */
export const radius = { lg: 28, md: 20, sm: 14, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
/** --shadow: 0 10px 30px rgba(0,0,0,.06) */
export const shadow = {
  shadowColor: '#000000', shadowOpacity: 0.06, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 2,
};
export const font = { size: 16, line: 24 };
/** Text on accent buttons is regular weight, not bold (the web's UPDATE-128 rule). */
export const onAccentWeight = '400' as const;

/** Card style from Branding (`cards`): `border` = outlined cards on a white page (default); `white` = white cards with a soft shadow on a light grey page. Read while drawing. */
export const skin = { white: false, outlines: true, beta: false };
const softShadow = { shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 };
export function cardSkin() {
  if (skin.beta) return { borderWidth: 1, borderColor: color.cardLine, shadowColor: '#0B281E', shadowOpacity: 0.06, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 2 };   // the Beta card: a 1 px line and a soft neutral shadow, no glow
  return skin.white && !skin.outlines ? { borderWidth: 0, ...softShadow } : { borderWidth: 1, borderColor: color.cardLine, ...shadow };
}
