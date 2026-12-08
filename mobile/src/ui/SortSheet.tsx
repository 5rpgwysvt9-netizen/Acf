import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../app/runtime';
import { t } from '../i18n';
import { Pressable } from 'react-native';
import { Text } from './AppText';
import { Icon } from './Icon';
import { Row, Sheet } from './kit';
import { color } from './theme';
import { SORT_TEXT, type SortKey } from './sorting';

/** The sort choice of one list, kept on this phone only (and still there after a restart). */
export function useSortChoice(list: string): [SortKey, (k: SortKey) => void] {
  const app = useApp();
  const [key, setKey] = useState<SortKey>('default');
  useEffect(() => { void app.getPref?.<SortKey>(`sort:${list}`)?.then((v) => { if (v) setKey(v); }); }, [app, list]);
  const set = useCallback((k: SortKey) => { setKey(k); void app.setPref?.(`sort:${list}`, k); }, [app, list]);
  return [key, set];
}

/** "Sort by": Default order first, then only the choices this list can answer. A tick shows the current one. */
export function SortSheet({ visible, choices, value, onChange, onClose }: { visible: boolean; choices: SortKey[]; value: SortKey; onChange: (k: SortKey) => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} title={t('sort_by')} onClose={onClose}>
      {(['default', ...choices] as SortKey[]).map((k) => <Row key={k} testID={`sort-${k}`} title={t(SORT_TEXT[k])} selected={value === k} onPress={() => { onChange(k); onClose(); }} />)}
    </Sheet>
  );
}

/** The "Sort by" control next to a search box: shows the current choice and opens the sheet. */
export function SortButton({ choices, value, onChange, testID = 'sortBtn' }: { choices: SortKey[]; value: SortKey; onChange: (k: SortKey) => void; testID?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${t('sort_by')}: ${t(SORT_TEXT[value])}`} onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: color.line, backgroundColor: color.white }}>
        <Icon name="sliders" size={18} tint={color.muted} />
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, color: color.ink }}>{t('sort_by')}: <Text style={{ fontWeight: '700' }}>{t(SORT_TEXT[value])}</Text></Text>
        <Icon name="chev" size={16} tint={color.muted} />
      </Pressable>
      <SortSheet visible={open} choices={choices} value={value} onChange={onChange} onClose={() => setOpen(false)} />
    </>
  );
}
