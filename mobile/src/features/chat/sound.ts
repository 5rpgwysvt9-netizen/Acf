import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const FILES = {
  send: require('../../../assets/sounds/send.wav'),
  receive: require('../../../assets/sounds/receive.wav'),
  notify: require('../../../assets/sounds/notify.wav'),
};

/** Soft tones made for the app: a pop when you send, a chime when something arrives. Silent when the person turned sounds off (Settings > preferences). */
export function playSound(name: keyof typeof FILES, enabled = true): void {
  if (!enabled) return;
  try {
    void setAudioModeAsync({ playsInSilentMode: false, allowsRecording: false }).catch(() => undefined);
    const p = createAudioPlayer(FILES[name]);
    p.addListener('playbackStatusUpdate', (s: { didJustFinish?: boolean }) => { if (s.didJustFinish) p.remove(); });
    p.play();
  } catch { /* a missing sound never breaks the chat */ }
}
