import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { setLang } from '../src/i18n';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { LoginScreen } from '../src/features/LoginScreen';   // eslint-disable-line import/first

beforeEach(() => {
  setLang('en');
  Object.assign(mockApp, { online: true, lang: 'en', sync: { expired: false, waiting: 0 }, signIn: jest.fn(async () => undefined), changeLanguage: jest.fn(async () => undefined) });
});
afterEach(async () => { await cleanup(); });

describe('sign in screen', () => {
  it('shows the website layout: name, heading, both fields, remember me, language link, Sign in', async () => {
    await render(<LoginScreen />);
    expect(screen.getByText('Al Insania Charity Foundation')).toBeTruthy();
    expect(screen.getAllByText('Sign in').length).toBe(2);   // heading and button
    expect(screen.getByTestId('loginId')).toBeTruthy(); expect(screen.getByTestId('loginPassword')).toBeTruthy();
    expect(screen.getByText('Remember me')).toBeTruthy(); expect(screen.getByText('العربية')).toBeTruthy();
  });
  it('empty fields are refused with a message and nothing is sent', async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByTestId('loginSubmit'));
    expect(mockApp.signIn).not.toHaveBeenCalled();
    await screen.findByText('Enter your email or username, and your password.');
  });
  it('signs in with the trimmed name, the password and the remember choice', async () => {
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByTestId('loginId'), '  halyl ');
    await fireEvent.changeText(screen.getByTestId('loginPassword'), 'secret');
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByTestId('loginSubmit'));
    await waitFor(() => expect(mockApp.signIn).toHaveBeenCalledWith('halyl', 'secret', true));
  });
  it('a refused sign-in shows the server message; the language link switches to Arabic', async () => {
    mockApp.signIn.mockRejectedValue(new Error('The email or password is wrong.'));
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByTestId('loginId'), 'a'); await fireEvent.changeText(screen.getByTestId('loginPassword'), 'b');
    await fireEvent.press(screen.getByTestId('loginSubmit'));
    await screen.findByText('The email or password is wrong.');
    await fireEvent.press(screen.getByTestId('loginLang'));
    expect(mockApp.changeLanguage).toHaveBeenCalledWith('ar');
  });
});
