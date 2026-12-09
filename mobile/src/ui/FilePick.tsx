import React from 'react';
import { View } from 'react-native';
import { Text } from './AppText';
import { getLang, t } from '../i18n';
import { Icon } from './Icon';
import { color } from './theme';
import { Tap } from './Tap';

const NAMES: Record<string, string> = { zip: 'ZIP', xlsx: 'Excel', csv: 'CSV', txt: 'text', json: 'JSON', pdf: 'PDF', jpg: 'images', jpeg: 'images', png: 'images', webp: 'images', mp4: 'video', sig: 'SIG' };
const AR: Record<string, string> = { images: 'صور', video: 'فيديو', text: 'نص', Excel: 'إكسل' };

/** What may be chosen, in words (the web's hint()): "ZIP", "images, PDF", or "Any file". */
export function fileHint(types: string | string[] | undefined): string {
  const out: string[] = [];
  for (const raw of ([] as string[]).concat(types ?? [])) {
    const a = raw.trim().toLowerCase();
    let n = '';
    if (a.startsWith('.')) n = NAMES[a.slice(1)] ?? a.slice(1).toUpperCase();
    else if (a.startsWith('image/')) n = 'images'; else if (a.startsWith('video/')) n = 'video'; else if (a.includes('pdf')) n = 'PDF';
    else if (a.includes('zip')) n = 'ZIP'; else if (a.includes('csv')) n = 'CSV'; else if (a.includes('spreadsheet')) n = 'Excel'; else if (a.includes('json')) n = 'JSON';
    if (n && !out.includes(n)) out.push(n);
  }
  const ar = getLang() === 'ar';
  return out.length ? (ar ? out.map((n) => AR[n] ?? n) : out).join(ar ? '، ' : ', ') : t('fp_any');
}
export function fileSizeText(n?: number | null): string {
  if (!n) return '';
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/**
 * The file chooser (the web's dashed box, UPDATE-124): an upload icon in a grey tile, a bold "Choose a file" and what is allowed,
 * with a line under it saying which file was chosen. The whole box is the button.
 */
export function FilePick({ onPress, types, file, title, hint, testID, disabled }: {
  onPress: () => void; types?: string | string[]; file?: { name: string; size?: number | null } | null; title?: string; hint?: string; testID?: string; disabled?: boolean;
}) {
  const has = !!file;
  const label = title ?? t('fp_one');
  return (
    <View style={{ marginVertical: 3 }}>
      <Tap testID={testID} accessibilityRole="button" accessibilityLabel={`${label}. ${hint ?? fileHint(types)}`} accessibilityState={{ disabled: !!disabled }} onPress={onPress} disabled={disabled}
        style={({ pressed }) => ({
          flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderStyle: has ? 'solid' : 'dashed', borderRadius: 24,
          borderColor: has ? `${color.lime}80` : pressed ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.2)', backgroundColor: pressed ? '#fafafa' : color.white,
          paddingVertical: 14, paddingHorizontal: 16, opacity: disabled ? 0.5 : 1,
        })}>
        <View style={{ width: 51, height: 51, borderRadius: 14, backgroundColor: '#f1f1f2', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="upload" size={22} tint="#5b5b60" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: color.ink }}>{label}</Text>
          <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '500', color: color.muted }}>{hint ?? fileHint(types)}</Text>
        </View>
      </Tap>
      <Text testID={testID ? `${testID}-st` : undefined} style={{ marginTop: 9, marginBottom: 6, fontSize: 14, lineHeight: 19, color: has ? color.ink : color.muted }}>
        {has ? `${file!.name}${file!.size ? ` (${fileSizeText(file!.size)})` : ''}` : t('fp_none')}
      </Text>
    </View>
  );
}
