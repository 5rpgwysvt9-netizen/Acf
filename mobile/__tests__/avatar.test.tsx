import React from 'react';
import { cleanup, render, screen } from '@testing-library/react-native';

const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
jest.mock('expo-image', () => ({ Image: 'Image' }));
import { PersonAvatar } from '../src/ui/PersonAvatar';   // eslint-disable-line import/first

beforeEach(() => { Object.assign(mockApp, { online: true, privateSource: (p: string) => ({ uri: `https://x/${p}`, headers: { Authorization: 'Bearer t' } }) }); });
afterEach(async () => { await cleanup(); });

const json = () => JSON.stringify(screen.toJSON());

describe('person avatar', () => {
  it('without a photo: the first letter only, nothing is fetched', async () => {
    await render(<PersonAvatar id={5} v={null} name="Fauzie Adel" />);
    expect(screen.getByText('F')).toBeTruthy(); expect(json()).not.toContain('avatars/');
  });
  it('with a photo: fetched from avatars/{id}?v= with the sign-in token, memory cache only, letter kept underneath', async () => {
    await render(<PersonAvatar id={5} v="abc 1" name="Fauzie Adel" />);
    const j = json();
    expect(j).toContain('https://x/avatars/5?v=abc%201'); expect(j).toContain('Bearer t'); expect(j).toContain('"cachePolicy":"memory"');
    expect(screen.getByText('F')).toBeTruthy();
  });
  it('offline: the letter only', async () => {
    mockApp.online = false;
    await render(<PersonAvatar id={5} v="1" name="Amina" />);
    expect(json()).not.toContain('avatars/'); expect(screen.getByText('A')).toBeTruthy();
  });
});
