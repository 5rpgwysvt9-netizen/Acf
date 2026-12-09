import React, { useEffect, useSyncExternalStore } from 'react';
import { config } from './config';
import { View, ViewProps } from 'react-native';
import { OverlayProvider } from '@gluestack-ui/core/overlay/creator';
import { ToastProvider } from '@gluestack-ui/core/toast/creator';
import { cssInterop, useColorScheme, vars } from 'nativewind';
import { Text as AppText, TextInput as AppTextInput } from '../../../ui/AppText';

// Turn Tailwind classes into a style BEFORE the app text adds the person's text size / bold / contrast choices.
cssInterop(AppText, { className: 'style' });
cssInterop(AppTextInput, { className: { target: 'style', nativeStyleToProp: { textAlign: true } } });
import { mix, onBrandChange } from '../../../ui/brand';
import { color } from '../../../ui/theme';

/** '#9acd32' → '154 205 50' (the form Tailwind colour variables take). */
const rgb = (hex: string) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16); return `${n >> 16} ${(n >> 8) & 255} ${n & 255}`; };
let stamp = 0;
const PRIMARY: [string, string, number][] = [['0', '#ffffff', 0.95], ['50', '#ffffff', 0.85], ['100', '#ffffff', 0.7], ['200', '#ffffff', 0.5], ['300', '#ffffff', 0.3], ['400', '#ffffff', 0.15],
  ['500', '#000000', 0], ['600', '#000000', 0.15], ['700', '#000000', 0.3], ['800', '#000000', 0.45], ['900', '#000000', 0.6], ['950', '#000000', 0.75]];
const sub = (f: () => void) => onBrandChange(() => { stamp++; f(); });
/** The ACF colours as Tailwind variables; the accent family follows Branding (GET public/branding), so a new accent repaints every Gluestack component. */
export function brandVars() {
  return vars({
    '--color-accent': rgb(color.lime), '--color-accent-soft': rgb(color.accentSoft), '--color-on-accent': rgb(color.onAccent),
    '--color-ink': rgb(color.ink), '--color-body': rgb(color.text), '--color-muted': rgb(color.muted),
    '--color-page': rgb(color.bg), '--color-card': rgb(color.card), '--color-fill': rgb(color.fill),
    '--color-brand': rgb(color.brand), '--color-danger': rgb(color.danger),
    // Gluestack's own "primary" scale (switches, checkboxes, focus rings) = the accent, lighter towards 0, darker towards 950
    ...Object.fromEntries(PRIMARY.map(([k, to, a]) => [`--color-primary-${k}`, rgb(mix(color.lime, to, a))])),
  });
}

export type ModeType = 'light' | 'dark' | 'system';

export function GluestackUIProvider({
  mode = 'light',
  ...props
}: {
  mode?: ModeType;
  children?: React.ReactNode;
  style?: ViewProps['style'];
}) {
  const { colorScheme, setColorScheme } = useColorScheme();
  useSyncExternalStore(sub, () => stamp, () => stamp);   // repaint when Branding changes

  useEffect(() => {
    setColorScheme(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <View
      style={[
        config[colorScheme ?? 'light'],
        brandVars(),
        { flex: 1, height: '100%', width: '100%' },
        props.style,
      ]}
    >
      <OverlayProvider>
        <ToastProvider>{props.children}</ToastProvider>
      </OverlayProvider>
    </View>
  );
}
