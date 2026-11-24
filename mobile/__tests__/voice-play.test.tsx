import React from 'react';
import { Platform } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { extFor, playableOn } from '../src/features/chat/voice';

const mockFs: any = {};
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  getInfoAsync: jest.fn(async (u: string) => ({ exists: !!mockFs.have?.includes(u) })),
  downloadAsync: jest.fn(async () => ({ status: 200, mimeType: mockFs.mime, headers: { 'Content-Type': mockFs.mime } })),
  moveAsync: jest.fn(async () => undefined), deleteAsync: jest.fn(async () => undefined),
}));
const mockPlay = jest.fn();
jest.mock('expo-audio', () => ({ setAudioModeAsync: jest.fn(async () => undefined), createAudioPlayer: jest.fn(() => ({ addListener: jest.fn(), play: mockPlay, pause: jest.fn(), remove: jest.fn(), seekTo: jest.fn(async () => undefined) })) }));
jest.mock('../src/app/runtime', () => ({ useApp: () => ({ online: true, privateSource: (p: string) => ({ uri: `https://x/${p}`, headers: {} }) }) }));
import { VoicePlayer } from '../src/features/chat/VoicePlayer';   // eslint-disable-line import/first

describe('voice file types', () => {
  it('maps the server type to a file ending', () => {
    expect(extFor('audio/mp4')).toBe('m4a'); expect(extFor('audio/webm;codecs=opus')).toBe('webm'); expect(extFor('audio/ogg')).toBe('ogg');
    expect(extFor('audio/mpeg')).toBe('mp3'); expect(extFor(undefined)).toBe('m4a');
  });
  it('an iPhone cannot play WebM/Ogg; Android can', () => {
    expect(playableOn('webm', 'ios')).toBe(false); expect(playableOn('ogg', 'ios')).toBe(false); expect(playableOn('m4a', 'ios')).toBe(true);
    expect(playableOn('webm', 'android')).toBe(true);
  });
});

afterEach(async () => { jest.clearAllMocks(); await cleanup(); });
describe('voice player', () => {
  it('an M4A message plays on an iPhone', async () => {
    Platform.OS = 'ios'; mockFs.mime = 'audio/mp4'; mockFs.have = [];
    await render(<VoicePlayer cid={1} id={5} ms={3000} peaks="abc" />);
    await fireEvent.press(screen.getByTestId('play-5'));
    expect(mockPlay).toHaveBeenCalled();
  });
  it('a WebM message recorded in a browser says it cannot play on an iPhone (instead of doing nothing)', async () => {
    Platform.OS = 'ios'; mockFs.mime = 'audio/webm'; mockFs.have = [];
    await render(<VoicePlayer cid={1} id={6} ms={3000} />);
    await fireEvent.press(screen.getByTestId('play-6'));
    expect(mockPlay).not.toHaveBeenCalled();
    await screen.findByText('This voice message cannot be played on this phone or browser.');
  });
  it('the same WebM message plays on Android', async () => {
    Platform.OS = 'android'; mockFs.mime = 'audio/webm'; mockFs.have = [];
    await render(<VoicePlayer cid={1} id={7} ms={3000} />);
    await fireEvent.press(screen.getByTestId('play-7'));
    expect(mockPlay).toHaveBeenCalled();
  });
});
