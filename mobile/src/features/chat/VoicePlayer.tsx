import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { color } from '../../ui/theme';
import { fmtMs, levelsOf } from './voice';

let current: { stop: () => void } | null = null;   // one voice message plays at a time

/** Bars drawn from the peaks; the played part is dark. */
export function Wave({ peaks, frac, tint }: { peaks?: string | null; frac: number; tint?: string }) {
  const lv = levelsOf(peaks);
  return (
    <View style={{ flex: 1, height: 28, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {lv.map((v, i) => <View key={i} style={{ flex: 1, height: Math.max(3, 4 + v * 24), borderRadius: 2, backgroundColor: (i + 0.5) / lv.length <= frac ? color.ink : tint ?? color.muted, opacity: (i + 0.5) / lv.length <= frac ? 1 : 0.55 }} />)}
    </View>
  );
}

/**
 * A voice message: play/pause, the shape of the sound, the time. A message from the server is fetched with the sign-in token into the app's
 * private cache folder (never the gallery) and played from there; a waiting one plays from its private copy on the phone.
 */
export function VoicePlayer({ cid, id, ms, peaks, localUri }: { cid: number; id?: number; ms?: number | null; peaks?: string | null; localUri?: string }) {
  const app = useApp();
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [err, setErr] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const total = ms ?? 0;

  const stop = () => { setPlaying(false); setPos(0); try { player.current?.pause(); } catch { /* already gone */ } };
  useEffect(() => () => { try { player.current?.remove(); } catch { /* already gone */ } if (current && player.current) current = null; }, []);

  async function toggle() {
    setErr(false);
    try {
      if (player.current && playing) { player.current.pause(); setPlaying(false); return; }
      if (player.current) { current?.stop(); current = { stop }; player.current.play(); setPlaying(true); return; }
      let uri = localUri;
      if (!uri) {
        const target = `${FileSystem.cacheDirectory}voice-${cid}-${id}.m4a`;
        const have = await FileSystem.getInfoAsync(target);
        if (!have.exists) {
          const src = app.privateSource(`chat/conversations/${cid}/messages/${id}/file`);
          const r = await FileSystem.downloadAsync(src.uri, target, { headers: src.headers });
          if (r.status !== 200) { await FileSystem.deleteAsync(target, { idempotent: true }); throw new Error('download'); }
        }
        uri = target;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      const p = createAudioPlayer(uri);
      p.addListener('playbackStatusUpdate', (s: { currentTime?: number; didJustFinish?: boolean }) => {
        if (s.didJustFinish) { setPlaying(false); setPos(0); p.seekTo(0).catch(() => undefined); return; }
        if (typeof s.currentTime === 'number') setPos(s.currentTime * 1000);
      });
      player.current = p;
      current?.stop(); current = { stop };
      p.play(); setPlaying(true);
    } catch { setErr(true); setPlaying(false); }
  }

  return (
    <View accessibilityRole="none" accessibilityLabel={t('rm_voice_msg')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 210 }}>
      <Pressable testID={`play-${id ?? 'local'}`} accessibilityRole="button" accessibilityLabel={t(playing ? 'rm_pause' : 'rm_play')} onPress={() => void toggle()}
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={playing ? 'pause' : 'play'} size={18} tint={color.white} />
      </Pressable>
      <Wave peaks={peaks} frac={total ? Math.min(1, pos / total) : 0} />
      <Text style={{ fontSize: 12, color: color.text, minWidth: 34 }}>{fmtMs(playing && pos > 0 ? pos : total)}</Text>
      {err ? <Text style={{ fontSize: 11, color: color.danger }}>{t('rm_cant_play')}</Text> : null}
    </View>
  );
}
