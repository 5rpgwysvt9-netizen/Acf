import { Image } from 'expo-image';
import React, { useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { isRTL, locale, t } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { PrivateImage } from '../../ui/extra';
import { color, space } from '../../ui/theme';

export interface ViewerPhoto { id: number; user?: string | null; mine?: boolean; at: string }

/**
 * Photos of a chat, full screen on a light background: the sender and the date on top, the photo centred (pinch to zoom on iPhone),
 * swipe sideways for the next one, and a strip of small pictures along the bottom with the current one outlined.
 * Share, Forward, Star and Delete are not here yet (they need new server routes).
 */
export function PhotoViewer({ cid, photos, startId, onClose }: { cid: number; photos: ViewerPhoto[]; startId: number; onClose: () => void }) {
  const app = useApp();
  const { width } = useWindowDimensions();
  const start = Math.max(0, photos.findIndex((p) => p.id === startId));
  const [index, setIndex] = useState(start);
  const list = useRef<FlatList<ViewerPhoto>>(null);
  const strip = useRef<FlatList<ViewerPhoto>>(null);
  const cur = photos[index] ?? photos[0];
  const rtl = isRTL();
  const path = (id: number) => `chat/conversations/${cid}/messages/${id}/file`;
  const go = (i: number) => {
    setIndex(i);
    try { list.current?.scrollToIndex({ index: i, animated: true }); } catch { /* not laid out yet */ }
    try { strip.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.5 }); } catch { /* not laid out yet */ }
  };
  const when = cur ? `${new Date(cur.at).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })} · ${new Date(cur.at).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', hour12: true })}` : '';
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.white }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm }}>
          <Pressable testID="viewerBack" accessibilityRole="button" accessibilityLabel={t('back')} onPress={onClose} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Icon name="back" size={20} /></View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text testID="viewerSender" numberOfLines={1} style={{ fontSize: 17, fontWeight: '700', color: color.ink, textAlign: rtl ? 'right' : 'left' }}>{cur?.mine ? t('chat_you') : cur?.user ?? ''}</Text>
            <Text testID="viewerWhen" numberOfLines={1} style={{ fontSize: 13, color: color.muted, textAlign: rtl ? 'right' : 'left' }}>{when}</Text>
          </View>
          <Text accessibilityLabel={`${index + 1} / ${photos.length}`} style={{ fontSize: 14, color: color.muted }}>{index + 1}/{photos.length}</Text>
        </View>

        <FlatList
          ref={list} data={photos} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(p) => String(p.id)} initialScrollIndex={start}
          getItemLayout={(_d, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== index && i >= 0 && i < photos.length) { setIndex(i); try { strip.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.5 }); } catch { /* not laid out yet */ } } }}
          renderItem={({ item }) => (
            <ScrollView style={{ width }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }} maximumZoomScale={4} minimumZoomScale={1} centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} bouncesZoom>
              <Image testID={`viewer-${item.id}`} source={app.privateSource(path(item.id))} style={{ width, height: '100%', minHeight: 300 }} contentFit="contain" cachePolicy="none" accessibilityLabel={t('rm_photo_msg')} />
            </ScrollView>
          )}
        />

        <FlatList
          ref={strip} data={photos} horizontal showsHorizontalScrollIndicator={false} keyExtractor={(p) => String(p.id)} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, padding: space.md }}
          getItemLayout={(_d, i) => ({ length: 62, offset: 62 * i + 12, index: i })}
          renderItem={({ item, index: i }) => (
            <Pressable testID={`thumb-${item.id}`} accessibilityRole="button" accessibilityLabel={`${i + 1} / ${photos.length}`} accessibilityState={{ selected: i === index }} onPress={() => go(i)}
              style={{ width: 56, height: 56, borderRadius: 10, borderWidth: 3, borderColor: i === index ? color.brand : 'transparent', overflow: 'hidden' }}>
              <PrivateImage path={path(item.id)} style={{ width: '100%', height: '100%' }} />
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}
