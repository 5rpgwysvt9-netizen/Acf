import { Image } from 'expo-image';
import React, { useCallback, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './AppText';
import { useApp } from '../app/runtime';
import { isRTL, t } from '../i18n';
import { Icon } from './Icon';
import { PrivateImage } from './extra';
import { color, space } from './theme';

/** One picture of the gallery: a private address on the server (fetched with the sign-in token) or a local temporary file. */
export interface GalleryItem { key: string; path?: string; uri?: string; label?: string }

/**
 * The full-screen picture viewer (UPDATE-137). It opens over the current screen, never another page or app, and closes back to the same place.
 * Top: Close, the title and "2 of 4". Swipe or the arrows move (wrapping at both ends); pinch to zoom on iPhone; a strip of small pictures along the bottom.
 * A picture that cannot load says so. There is no Save to the photo library: private photos never leave the app's own storage.
 */
export function Gallery({ items, start = 0, title, caption, onClose }: { items: GalleryItem[]; start?: number; title?: string; caption?: string; onClose: () => void }) {
  const app = useApp();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(Math.min(Math.max(start, 0), Math.max(items.length - 1, 0)));
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const list = useRef<FlatList<GalleryItem>>(null);
  const strip = useRef<FlatList<GalleryItem>>(null);
  const rtl = isRTL();
  const go = useCallback((i: number) => {
    const n = items.length; if (!n) return;
    const j = ((i % n) + n) % n;   // wraps at both ends
    setIndex(j);
    try { list.current?.scrollToIndex({ index: j, animated: true }); } catch { /* not laid out yet */ }
    try { strip.current?.scrollToIndex({ index: j, animated: true, viewPosition: 0.5 }); } catch { /* not laid out yet */ }
  }, [items.length]);
  const src = (it: GalleryItem) => (it.uri ? { uri: it.uri } : app.privateSource(it.path ?? ''));
  const arrow = (dir: -1 | 1) => (
    <Pressable testID={dir < 0 ? 'galPrev' : 'galNext'} accessibilityRole="button" accessibilityLabel={t(dir < 0 ? 'gv_prev' : 'gv_next')} onPress={() => go(index + dir)}
      style={{ position: 'absolute', top: '45%', [dir < 0 ? 'left' : 'right']: 8, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ transform: [{ scaleX: dir < 0 ? 1 : -1 }] }}><Icon name="back" size={20} /></View>
    </Pressable>
  );
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.white }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm }}>
          <Pressable testID="galClose" accessibilityRole="button" accessibilityLabel={t('gv_close')} onPress={onClose} style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="x" size={20} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text testID="galTitle" numberOfLines={1} accessibilityRole="header" style={{ fontSize: 17, fontWeight: '700', color: color.ink, textAlign: rtl ? 'right' : 'left' }}>{items[index]?.label ?? title ?? t('gv_title')}</Text>
            {caption ? <Text testID="galCaption" numberOfLines={1} style={{ fontSize: 13, color: color.muted, textAlign: rtl ? 'right' : 'left' }}>{caption} · {t('gv_of', { a: index + 1, b: items.length })}</Text> : null}
          </View>
          {caption ? null : <Text testID="galCount" style={{ fontSize: 14, color: color.muted }}>{t('gv_of', { a: index + 1, b: items.length })}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <FlatList
            ref={list} data={items} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(p) => p.key} initialScrollIndex={index}
            getItemLayout={(_d, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== index && i >= 0 && i < items.length) { setIndex(i); try { strip.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.5 }); } catch { /* not laid out */ } } }}
            renderItem={({ item }) => (
              <ScrollView style={{ width }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }} maximumZoomScale={6} minimumZoomScale={1} centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}>
                {failed[item.key] ? <Text testID="galFail" style={{ color: color.muted, padding: space.xl, textAlign: 'center' }}>{t('gv_fail')}</Text>
                  : <Image testID={`gal-${item.key}`} source={src(item)} style={{ width, height: '100%', minHeight: 300 }} contentFit="contain" cachePolicy="none" onError={() => setFailed((f) => ({ ...f, [item.key]: true }))} accessibilityLabel={item.label ?? t('gv_title')} />}
              </ScrollView>
            )}
          />
          {items.length > 1 ? <>{arrow(-1)}{arrow(1)}</> : null}
        </View>
        {items.length > 1 ? (
          <FlatList
            ref={strip} data={items} horizontal showsHorizontalScrollIndicator={false} keyExtractor={(p) => p.key} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, padding: space.md }}
            getItemLayout={(_d, i) => ({ length: 62, offset: 62 * i + 12, index: i })}
            renderItem={({ item, index: i }) => (
              <Pressable testID={`galThumb-${i}`} accessibilityRole="button" accessibilityLabel={t('gv_of', { a: i + 1, b: items.length })} accessibilityState={{ selected: i === index }} onPress={() => go(i)}
                style={{ width: 56, height: 56, borderRadius: 10, borderWidth: 3, borderColor: i === index ? color.ink : 'transparent', overflow: 'hidden' }}>
                {item.path ? <PrivateImage path={item.path} style={{ width: '100%', height: '100%' }} /> : <Image source={{ uri: item.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessible={false} accessibilityIgnoresInvertColors />}
              </Pressable>
            )}
          />
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
