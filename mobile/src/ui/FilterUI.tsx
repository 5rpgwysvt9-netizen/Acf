import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { isRTL, t } from '../i18n';
import { normalize } from '../features/orphans/form';
import { Text, TextInput } from './AppText';
import { activeFilters, type FilterDef, type FilterOption, type FilterState } from './filters';
import { Icon } from './Icon';
import { Button, Row, Sheet } from './kit';
import { SORT_TEXT, type SortKey } from './sorting';
import { color, space } from './theme';

const DOT: Record<string, string> = { ok: '#16a34a', warn: '#f59e0b', off: '#9ca3af' };
const Dot = ({ kind }: { kind?: string }) => (kind ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: DOT[kind] ?? DOT.off }} /> : null);
const flip = () => ({ transform: [{ scaleX: isRTL() ? -1 : 1 }] });

/** "Sort by  Newest added": one white pill; tap it and the choices drop down under it, the current one ticked (the website's sort menu). */
export function SortPicker({ choices, value, onChange }: { choices: SortKey[]; value: SortKey; onChange: (k: SortKey) => void }) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number | null>(null);
  const open = () => {
    setTop(260);   // until the place of the pill is known
    box.current?.measureInWindow?.((_x, y, _w, h) => { if (typeof y === 'number' && typeof h === 'number') setTop(y + h + 6); });
  };
  const all = ['default', ...choices] as SortKey[];
  return (
    <>
      <View ref={box} collapsable={false}>
        <Pressable testID="sortRow" accessibilityRole="button" accessibilityLabel={`${t('sort_by')}: ${t(SORT_TEXT[value])}`} onPress={open} className="active:opacity-80"
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 52, paddingHorizontal: 20, borderRadius: 26, backgroundColor: color.white, borderWidth: 1, borderColor: color.line }}>
          <Text style={{ color: color.muted, fontSize: 16 }}>{t('sort_by')}</Text>
          <Text numberOfLines={1} style={{ flexShrink: 1, color: color.ink, fontSize: 17, fontWeight: '700' }}>{t(SORT_TEXT[value])}</Text>
        </Pressable>
      </View>
      <Modal visible={top !== null} transparent animationType="fade" onRequestClose={() => setTop(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} style={{ flex: 1 }} onPress={() => setTop(null)} />
        <View testID="sortMenu" accessibilityViewIsModal style={{ position: 'absolute', top: top ?? 0, end: space.lg, minWidth: 250, maxHeight: 460, borderRadius: 24, backgroundColor: color.white, paddingVertical: 8,
          shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
          <ScrollView>
            {all.map((k) => (
              <Pressable key={k} testID={`sort-${k}`} accessibilityRole="button" accessibilityState={{ selected: value === k }} onPress={() => { onChange(k); setTop(null); }}
                className="active:bg-fill" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 18 }}>
                <View style={{ width: 20 }}>{value === k ? <Icon name="check" size={18} /> : null}</View>
                <Text style={{ fontSize: 16, color: color.ink }}>{t(SORT_TEXT[k])}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

function valueText(opts: FilterOption[]) {
  return !opts.length ? t('dt_any') : opts.length === 1 ? opts[0].label : String(opts.length);
}

/** The filters that are on, as chips: [icon Field | is | value | ⋮] and a Clear button. ⋮ is for changing or removing the filter. */
export function FilterChips<T>({ defs, state, onEdit, onMore, onClear }: { defs: FilterDef<T>[]; state: FilterState; onEdit: (id: string) => void; onMore: (id: string) => void; onClear: () => void }) {
  const on = activeFilters(defs, state);
  if (!on.length) return null;
  const seg = { paddingHorizontal: 13, minHeight: 44, alignItems: 'center' as const, justifyContent: 'center' as const, flexDirection: 'row' as const, gap: 7 };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' }}>
      {on.map((d) => {
        const opts = d.options.filter((o) => (state[d.id] ?? []).includes(o.v));
        return (
          <View key={d.id} testID={`chip-${d.id}`} style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 24, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, overflow: 'hidden' }}>
            <Pressable accessibilityRole="button" onPress={() => onEdit(d.id)} style={seg}>
              <Icon name={d.icon} size={17} />
              {d.group ? <><Text style={{ fontWeight: '600', color: color.ink }}>{d.group}</Text><View style={flip()}><Icon name="chev" size={13} tint={color.muted} /></View></> : null}
              <Text style={{ fontWeight: '600', color: color.ink }}>{d.label}</Text>
            </Pressable>
            <Text style={{ color: color.muted, paddingHorizontal: 9 }}>{t(opts.length > 1 ? 'dt_is_any' : 'dt_is')}</Text>
            <Pressable testID={`chipValue-${d.id}`} accessibilityRole="button" onPress={() => onEdit(d.id)} style={seg}>
              {opts.length === 1 ? <Dot kind={opts[0].dot} /> : null}
              <Text style={{ fontWeight: '600', color: color.ink }}>{valueText(opts)}</Text>
            </Pressable>
            <Pressable testID={`chipMore-${d.id}`} accessibilityRole="button" accessibilityLabel={t('dt_more')} onPress={() => onMore(d.id)} style={{ ...seg, paddingHorizontal: 11 }}>
              <Icon name="dotsv" size={18} tint={color.muted} />
            </Pressable>
          </View>
        );
      })}
      <Pressable testID="chipsClear" accessibilityRole="button" onPress={onClear} style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: 24, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontWeight: '600', color: color.ink }}>{t('dt_clear')}</Text>
      </Pressable>
    </View>
  );
}

/** "Filter by": the count, a few actions of the list, then every field you can filter by. Tap a field to pick its values. */
export function FilterSheet<T>({ visible, count, actions, defs, onPick, onClose }: { visible: boolean; count?: string; actions?: React.ReactNode; defs: FilterDef<T>[]; onPick: (id: string) => void; onClose: () => void }) {
  const [find, setFind] = useState('');
  const w = normalize(find);
  const list = defs.filter((d) => !w || normalize(`${d.group ?? ''} ${d.label}`).includes(w));
  const head = { fontSize: 13, fontWeight: '700' as const, color: color.muted, letterSpacing: 1.2, textTransform: 'uppercase' as const, marginTop: space.md, marginBottom: 6 };
  return (
    <Sheet visible={visible} title={t('dt_pick')} onClose={onClose}>
      {count ? <Text testID="filterCount" style={{ color: color.muted, fontSize: 18 }}>{count}</Text> : null}
      {actions ? <><Text accessibilityRole="header" style={head}>{t('dt_actions')}</Text><View style={{ gap: 10 }}>{actions}</View></> : null}
      <Text accessibilityRole="header" style={head}>{t('dt_pick')}</Text>
      <TextInput testID="filterFind" value={find} onChangeText={setFind} placeholder={t('dt_find')} placeholderTextColor={color.muted} accessibilityLabel={t('dt_find')} autoCorrect={false} autoCapitalize="none"
        style={{ minHeight: 48, fontSize: 17, color: color.ink, paddingHorizontal: 14, textAlign: isRTL() ? 'right' : 'left' }} />
      <View style={{ gap: 10 }}>
        {list.map((d) => (
          <Pressable key={d.id} testID={`filterField-${d.id}`} accessibilityRole="button" onPress={() => { setFind(''); onPick(d.id); }} className="active:opacity-80"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 20, borderRadius: 30, borderWidth: 1, borderColor: color.line, backgroundColor: '#fafafa' }}>
            <Icon name={d.icon} size={22} />
            {d.group ? <><Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{d.group}</Text><View style={flip()}><Icon name="chev" size={14} tint={color.muted} /></View></> : null}
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{d.label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** One big action button inside "Filter by" (grey pill with an icon). */
export function ActionPill({ icon, title, onPress, testID }: { icon?: string; title: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} className="active:opacity-80"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 22, borderRadius: 28, backgroundColor: color.fill }}>
      {icon ? <Icon name={icon} size={22} /> : null}
      <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{title}</Text>
    </Pressable>
  );
}

/** The values of one field: each a toggle (a green line and a tick when on); the list behind changes as you tap. */
export function PickSheet<T>({ def, selected, onToggle, onClose }: { def: FilterDef<T> | null; selected: string[]; onToggle: (v: string) => void; onClose: () => void }) {
  return (
    <Sheet visible={!!def} title={def?.label ?? ''} onClose={onClose}>
      <View style={{ gap: 10 }}>
        {(def?.options ?? []).map((o) => {
          const on = selected.includes(o.v);
          return (
            <Pressable key={o.v} testID={`opt-${def?.id}-${o.v}`} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onToggle(o.v)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 22, borderRadius: 30, borderWidth: on ? 3 : 1, borderColor: on ? '#15803d' : color.line, backgroundColor: on ? color.white : '#fafafa' }}>
              <Dot kind={o.dot} />
              <Text style={{ flex: 1, fontSize: 18, fontWeight: '500', color: color.ink }}>{o.label}</Text>
              {on ? <Icon name="check" size={22} /> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={{ alignItems: 'flex-start', marginTop: space.md }}><Button testID="pickDone" title={t('dt_done')} onPress={onClose} /></View>
    </Sheet>
  );
}

/** ⋮ on a chip: change the value or remove the filter. */
export function ChipMenu<T>({ def, onChange, onRemove, onClose }: { def: FilterDef<T> | null; onChange: () => void; onRemove: () => void; onClose: () => void }) {
  return (
    <Sheet visible={!!def} title={def?.label ?? ''} onClose={onClose}>
      <Row testID="chipChange" icon="edit" title={t('dt_change')} onPress={onChange} />
      <Row testID="chipRemove" icon="trash" title={t('dt_remove')} onPress={onRemove} />
    </Sheet>
  );
}
