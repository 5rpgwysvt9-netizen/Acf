import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { API_BASE } from '../config';
import { t } from '../i18n';
import { brandLogo } from './brand';

/** The foundation's logo: the picture the System Admin uploaded in Branding, else the built-in one. */
export function BrandLogo({ size, radius = 0, style }: { size: number; radius?: number; style?: StyleProp<ImageStyle> }) {
  const uri = brandLogo(API_BASE);
  return <Image source={uri ? { uri } : require('../../assets/logo.jpg')} resizeMode="contain" accessibilityLabel={t('brand')}
    style={[{ width: size, height: size, borderRadius: radius }, style]} />;
}
