import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/app/runtime';
import { Root } from './src/nav/Root';
import { GluestackUIProvider } from './src/components/ui/gluestack-ui-provider';
import './global.css';

export default function App() {
  return (
    <GluestackUIProvider mode="light">
    <SafeAreaProvider>
      <AppProvider>
        <Root />
        <StatusBar style="dark" />
      </AppProvider>
    </SafeAreaProvider>
    </GluestackUIProvider>
  );
}
