import { AudioQuality, createAudioPlayer, getRecordingPermissionsAsync, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type AudioPlayer, type RecordingOptions } from 'expo-audio';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { t } from '../../i18n';
import { askSettings } from '../../ui/pickers';
import { Icon } from '../../ui/Icon';
import { color, radius, space } from '../../ui/theme';
import { Wave } from './VoicePlayer';
import { fmtMs, levelFromDb, MAX_MS, MIN_MS, peaksOf } from './voice';
import { Appear, Pulse } from '../../ui/motion';

/**
 * Mono AAC in an .m4a file at 44.1 kHz / 64 kbps: a setting every iPhone and Android phone records and plays, and two minutes
 * (about 1 MB) stay far below the server's 3 MB.
 */
const OPTIONS: RecordingOptions = {
  extension: '.m4a', sampleRate: 44100, numberOfChannels: 1, bitRate: 64000, isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/webm', bitsPerSecond: 48000 },
};

export interface Recorded { uri: string; ms: number; peaks: string }

/**
 * Tap the microphone: the level of your voice shows while you talk. Stop to listen first, or Send at once; at most two minutes.
 * Props: onSend gets the finished recording; onClose leaves the recorder (delete).
 */
export function VoiceRecorder({ onSend, onClose, onError }: { onSend: (r: Recorded) => void | Promise<void>; onClose: () => void; onError: (m: string) => void }) {
  const recorder = useAudioRecorder(OPTIONS);
  const state = useAudioRecorderState(recorder, 80);
  const [phase, setPhase] = useState<'starting' | 'rec' | 'review'>('starting');
  const [done, setDone] = useState<Recorded | null>(null);
  const [playing, setPlaying] = useState(false);
  const levels = useRef<number[]>([]);
  const player = useRef<AudioPlayer | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        let perm = await getRecordingPermissionsAsync();
        if (!perm.granted && perm.canAskAgain) perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) { askSettings(t('mic_off')); onClose(); return; }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        setPhase('rec');
      } catch { onError(t('rm_rec_fail')); onClose(); }
    })();
    return () => {
      try { player.current?.remove(); } catch { /* gone */ }
      // leave recording mode, or later sounds play quietly through the earpiece on an iPhone
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // one level sample per status tick, and the two-minute limit
  const ms = state.durationMillis ?? 0;
  useEffect(() => {
    if (phase !== 'rec') return;
    levels.current.push(levelFromDb(state.metering));
    if (ms >= MAX_MS) void stop();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.durationMillis, phase]);

  async function stop(): Promise<Recorded | null> {
    if (phase !== 'rec') return done;
    try { await recorder.stop(); } catch { /* already stopped */ }
    const uri = recorder.uri;
    const dur = Math.min(MAX_MS, recorder.getStatus().durationMillis || ms);
    if (!uri || dur < MIN_MS) { onClose(); return null; }       // a tap, not a message
    const r = { uri, ms: dur, peaks: peaksOf(levels.current) };
    setDone(r); setPhase('review');
    return r;
  }
  async function sendNow() { const r = phase === 'rec' ? await stop() : done; if (r) await onSend(r); }
  async function discard() { if (phase === 'rec') { try { await recorder.stop(); } catch { /* already stopped */ } } try { player.current?.remove(); } catch { /* gone */ } onClose(); }
  function listen() {
    if (!done) return;
    if (!player.current) {
      const p = createAudioPlayer(done.uri);
      p.addListener('playbackStatusUpdate', (s: { didJustFinish?: boolean }) => { if (s.didJustFinish) { setPlaying(false); p.seekTo(0).catch(() => undefined); } });
      player.current = p;
    }
    if (playing) { player.current.pause(); setPlaying(false); } else { void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).then(() => player.current?.play()); setPlaying(true); }
  }

  const recent = levels.current.slice(-30);
  return (
    <Appear rise={16}>
    <View accessibilityRole="none" accessibilityLiveRegion="polite" accessibilityLabel={t('rm_rec')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm }}>
      <Pressable testID="recDelete" accessibilityRole="button" accessibilityLabel={t('rm_delete')} onPress={() => void discard()} style={btn}><Icon name="trash" size={20} /></Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.fill, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 44 }}>
        {phase === 'review' && done ? (
          <>
            <Pressable testID="recPlay" accessibilityRole="button" accessibilityLabel={t(playing ? 'rm_pause' : 'rm_play')} onPress={listen}><Icon name={playing ? 'pause' : 'play'} size={20} /></Pressable>
            <Wave peaks={done.peaks} frac={0} />
            <Text style={{ color: color.text, fontSize: 13 }}>{fmtMs(done.ms)}</Text>
          </>
        ) : (
          <>
            <Pulse style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.danger }} />
            <Text testID="recTime" style={{ color: color.ink, fontVariant: ['tabular-nums'] }}>{fmtMs(ms)}</Text>
            <View style={{ flex: 1, height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 }} accessibilityLabel={t('rm_rec')}>
              {recent.map((v, i) => <View key={i} style={{ width: 3, height: Math.max(3, v * 26), borderRadius: 2, backgroundColor: color.ink }} />)}
            </View>
          </>
        )}
      </View>
      {phase === 'rec' ? <Pressable testID="recStop" accessibilityRole="button" accessibilityLabel={t('rm_listen')} onPress={() => void stop()} style={btn}><Icon name="stop" size={20} /></Pressable> : null}
      <Pressable testID="recSend" accessibilityRole="button" accessibilityLabel={t('rm_rec_send')} onPress={() => void sendNow()} style={[btn, { backgroundColor: color.lime }]}><Icon name="send" size={20} tint={color.onAccent} /></Pressable>
    </View>
    </Appear>
  );
}
const btn = { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, borderWidth: 0, borderColor: 'transparent', alignItems: 'center' as const, justifyContent: 'center' as const };
