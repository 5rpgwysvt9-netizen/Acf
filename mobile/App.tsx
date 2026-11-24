import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/app/runtime';
import { Root } from './src/nav/Root';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Root />
        <StatusBar style="dark" />
      </AppProvider>
    </SafeAreaProvider>
  );
}
