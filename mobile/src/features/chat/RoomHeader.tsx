import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { isRTL, t } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';

/**
 * The top of a chat, as on WhatsApp: back, the picture, the name with the members (or the person's role) under it, then video and call
 * (shown but not working yet: they say "coming soon") and, in a group, the group's info. Tapping the name opens the info.
 */
export function RoomHeader({ title, subtitle, avatar, onBack, onInfo, showBack = true }: { title: string; subtitle?: string; avatar: React.ReactNode; onBack: () => void; onInfo?: () => void; showBack?: boolean }) {
  const rtl = isRTL();
  const soon = (label: string) => (
    <Pressable testID={`soon-${label}`} accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel={`${t(label === 'video' ? 'rm_video' : 'rm_call')}: ${t('soon')}`} onPress={() => toast(t('soon'))}
      style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center', opacity: 0.4 }}>
      <Icon name={label === 'video' ? 'camera' : 'phone'} size={22} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm }}>
      {showBack ? (
        <Pressable testID="back" accessibilityRole="button" accessibilityLabel={t('back')} onPress={onBack} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Icon name="back" size={20} /></View>
        </Pressable>
      ) : null}
      <Pressable testID="headerInfo" disabled={!onInfo} accessibilityRole={onInfo ? 'button' : undefined} accessibilityLabel={onInfo ? `${title}. ${t('ci_title')}` : title} onPress={onInfo} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {avatar}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '700', color: color.ink, textAlign: rtl ? 'right' : 'left' }}>{title}</Text>
          {subtitle ? <Text numberOfLines={1} style={{ fontSize: 13, color: color.muted, textAlign: rtl ? 'right' : 'left' }}>{subtitle}</Text> : null}
        </View>
      </Pressable>
      {soon('video')}
      {soon('call')}
    </View>
  );
}
