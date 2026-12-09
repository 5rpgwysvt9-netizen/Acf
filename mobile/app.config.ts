import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'ACF Staff',
  slug: 'acf-staff',
  version: '0.1.0',
  orientation: 'portrait',
  platforms: ['ios', 'android'],
  icon: './assets/icon-512.png',
  userInterfaceStyle: 'light',
  scheme: 'acf',
  ios: { bundleIdentifier: 'com.alinsania.app', supportsTablet: true },
  android: {
    package: 'com.alinsania.app',
    // EAS puts the secret file `GOOGLE_SERVICES_JSON` on the build machine and sets this variable to its path. The file itself is never committed.
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    adaptiveIcon: { foregroundImage: './assets/icon-maskable-512.png', backgroundColor: '#f2f3ef' },
  },
  plugins: [
    'expo-secure-store',
    'expo-sqlite',
    'expo-localization',
    ['expo-audio', { microphonePermission: 'ACF Staff uses the microphone to record voice messages in chat.' }],
    ['expo-notifications', { icon: './assets/icon-512.png', color: '#c8f169' }],
    ['expo-image-picker', { photosPermission: false, cameraPermission: 'ACF Staff uses the camera to take the orphan\'s photo.', microphonePermission: false }],
    ['expo-splash-screen', { image: './assets/icon-512.png', backgroundColor: '#f2f3ef', imageWidth: 160 }],
  ],
  // fingerprint: an over-the-air update only reaches builds with the same native parts (a JS update that needs new native code cannot crash an older build)
  runtimeVersion: { policy: 'fingerprint' },
  // Over-the-air updates: the app checks when it opens, downloads quietly in the background, and uses the new version the next time it opens (no waiting screen, no new APK).
  updates: { url: 'https://u.expo.dev/e65bb069-1b40-43c8-a0a6-7224487a79a4', checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0 },
  extra: { eas: { projectId: 'e65bb069-1b40-43c8-a0a6-7224487a79a4' } },
  // EXPO_PUBLIC_API_BASE is read at build time (see src/config.ts). Never commit a real server URL or any secret.
};
export default config;
