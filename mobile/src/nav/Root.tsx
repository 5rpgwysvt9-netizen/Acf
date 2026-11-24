import React from 'react';
import { useApp } from '../app/runtime';
import { LoginScreen } from '../features/LoginScreen';
import { NewDeviceSheet } from '../features/NewDeviceSheet';
import { WelcomeScreen } from '../features/WelcomeScreen';
import { Shell } from './Shell';

export function Root() {
  const app = useApp();
  if (!app.user) return <LoginScreen />;
  if (app.user.must_change_password) return <WelcomeScreen />;
  return (<><Shell /><NewDeviceSheet /></>);
}
