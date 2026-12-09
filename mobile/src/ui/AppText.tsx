import React from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';
import { SIZE_SCALE, useA11y, type A11y } from './a11y';

/** The darkest grey that still counts as "secondary": anything greyer than this is made dark when High contrast is on. */
const DARK = '#2f322c';
function isMidGrey(c: unknown): boolean {
  if (typeof c !== 'string') return false;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  if (!m) return false;
  const [r, g, b] = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  const avg = (r + g + b) / 3;
  return Math.max(r, g, b) - Math.min(r, g, b) <= 14 && avg >= 0x60 && avg <= 0xb8;
}

/** Applies the person's choices to one style: bigger letters, bolder letters, darker grey letters. Returns the style unchanged when nothing is switched on. */
export function adjustStyle(style: unknown, a: A11y, base = 14): unknown {
  if (a.size === 0 && !a.bold && !a.contrast) return style;
  const flat: Record<string, any> = { ...(StyleSheet.flatten(style as any) ?? {}) };
  const k = SIZE_SCALE[a.size];
  if (k !== 1) {
    flat.fontSize = Math.round((flat.fontSize ?? base) * k * 10) / 10;
    if (flat.lineHeight) flat.lineHeight = Math.round(flat.lineHeight * k * 10) / 10;
  }
  if (a.bold) {
    const w = String(flat.fontWeight ?? '400');
    flat.fontWeight = w === '400' || w === 'normal' || w === '500' ? '600' : w === '600' ? '700' : flat.fontWeight ?? '600';
  }
  if (a.contrast && isMidGrey(flat.color)) flat.color = DARK;
  return flat;
}

/** The app's text: like React Native's Text, plus the person's accessibility choices (see Settings). Use this instead of importing Text from react-native. */
export function Text({ style, maxFontSizeMultiplier, ref, ...rest }: TextProps & { ref?: React.Ref<any> }) {
  const a = useA11y();
  return <RNText {...rest} ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier ?? 2} style={adjustStyle(style, a) as TextProps['style']} />;
}

/** A text box with the same choices applied (including a darker hint text). */
export function TextInput({ style, placeholderTextColor, maxFontSizeMultiplier, ref, ...rest }: TextInputProps & { ref?: React.Ref<any> }) {
  const a = useA11y();
  return (
    <RNTextInput {...rest} ref={ref as any} maxFontSizeMultiplier={maxFontSizeMultiplier ?? 2} style={adjustStyle(style, a, 16) as TextInputProps['style']}
      placeholderTextColor={a.contrast && isMidGrey(placeholderTextColor) ? DARK : placeholderTextColor} />
  );
}
