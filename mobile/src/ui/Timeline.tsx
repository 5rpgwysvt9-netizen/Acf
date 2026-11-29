import React from 'react';
import { View } from 'react-native';
import { Text } from './AppText';
import { Icon } from './Icon';
import { color } from './theme';

/** The web's activity timeline (.al): one white box, each item a small round icon joined to the next by a thin line. */
export function Timeline({ children }: { children: React.ReactNode }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)', borderRadius: 18, backgroundColor: color.white, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 4 }}>
      {items.map((c, i) => <TimelineCtx.Provider key={i} value={i === items.length - 1}>{c}</TimelineCtx.Provider>)}
    </View>
  );
}
const TimelineCtx = React.createContext(false);

export function TimelineItem({ icon, title, time, detail, chip, children, testID }: {
  icon: string; title: string; time?: string; detail?: string; chip?: { text: string; kind?: 'ok' | 'bad' }; children?: React.ReactNode; testID?: string;
}) {
  const last = React.useContext(TimelineCtx);
  return (
    <View testID={testID} style={{ flexDirection: 'row', gap: 14, paddingBottom: 20 }}>
      {!last ? <View style={{ position: 'absolute', top: 32, bottom: 3, start: 13, width: 1, backgroundColor: 'rgba(0,0,0,0.12)' }} /> : null}
      <View style={{ width: 27, height: 27, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', backgroundColor: color.white, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
        <Icon name={icon} size={14} tint="#4b5563" />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: color.ink, lineHeight: 20 }}>{title}</Text>
        {time ? <Text style={{ fontSize: 13, color: color.muted, marginTop: 2 }}>{time}</Text> : null}
        {detail ? <Text style={{ fontSize: 14, color: color.muted, lineHeight: 20, marginTop: 4 }}>{detail}</Text> : null}
        {chip || children ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 9 }}>
            {chip ? (
              <View style={{ borderWidth: 1, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 10, backgroundColor: color.white,
                borderColor: chip.kind === 'ok' ? `${color.lime}59` : chip.kind === 'bad' ? 'rgba(180,83,9,0.3)' : 'rgba(0,0,0,0.1)' }}>
                <Text style={{ fontSize: 13, color: chip.kind === 'ok' ? color.brand : chip.kind === 'bad' ? '#b45309' : '#6b7280' }}>{chip.text}</Text>
              </View>
            ) : null}
            {children}
          </View>
        ) : null}
      </View>
    </View>
  );
}
