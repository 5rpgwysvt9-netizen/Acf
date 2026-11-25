import { Image } from 'expo-image';
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { isRTL } from '../../i18n';
import { color } from '../../ui/theme';

const LOGOS: Record<string, number | undefined> = {
  dar_al_ber: require('../../../assets/partners/dar_al_ber.png'),
  sharjah_charity: require('../../../assets/partners/sharjah_charity.jpg'),
  ico: require('../../../assets/partners/ico.jpg'),
};

/** The partner's logo (bundled with the app), or its initials when there is none (the Dubai logo is an SVG: shown as initials for now). */
export function PartnerLogo({ code, name, size = 44, plain }: { code: string; name: string; size?: number; plain?: boolean }) {
  const src = LOGOS[code];
  // plain: just the picture at its own shape (wide logos stay wide), with nothing behind it
  if (plain && src) return <Image source={src} style={{ width: size * 3, height: size }} contentFit="contain" contentPosition={{ top: 'center', left: isRTL() ? undefined : 0, right: isRTL() ? 0 : undefined }} accessibilityLabel={name} />;
  if (src) return <Image source={src} style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: color.white }} contentFit="contain" accessibilityLabel={name} />;
  return (
    <View accessibilityLabel={name} style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontWeight: '700', color: color.ink }}>{name.replace(/[^A-Z]/g, '').slice(0, 3)}</Text>
    </View>
  );
}
