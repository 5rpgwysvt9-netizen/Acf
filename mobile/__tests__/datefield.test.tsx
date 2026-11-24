import React from 'react';
import { Platform } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { DateField, parseHm, parseYmd, toHm, toYmd } from '../src/ui/DateField';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
afterEach(async () => { jest.clearAllMocks(); await cleanup(); });

describe('date and time values', () => {
  it('keep the server formats', () => {
    expect(toYmd(new Date(2026, 0, 5))).toBe('2026-01-05'); expect(toHm(new Date(2000, 0, 1, 8, 5))).toBe('08:05');
    expect(parseYmd('2026-02-30')).toBeNull(); expect(parseYmd('2026-11-24T10:00:00Z')?.getDate()).toBe(24); expect(parseYmd('')).toBeNull();
    expect(parseHm('25:00')).toBeNull(); expect(parseHm('8:30')?.getMinutes()).toBe(30);
  });
});

describe('date field', () => {
  it('iPhone: the picker opens in a sheet and Done gives "YYYY-MM-DD"', async () => {
    Platform.OS = 'ios'; setLang('en');
    const onChange = jest.fn();
    await render(<DateField label="Birth date" value="2015-05-05" onChange={onChange} testID="bd" />);
    expect(screen.getByText('5 May 2015')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bd'));
    await fireEvent(screen.getByTestId('dateTimePicker'), 'onChange', { type: 'set' }, new Date(2016, 6, 9));
    await fireEvent.press(screen.getByTestId('bd-done'));
    expect(onChange).toHaveBeenCalledWith('2016-07-09');
  });
  it('Android: the system dialog opens; a picked time gives "HH:MM"', async () => {
    Platform.OS = 'android'; setLang('en');
    const onChange = jest.fn();
    await render(<DateField mode="time" label="Clock in" value="" onChange={onChange} testID="ci" />);
    expect(screen.getByText('Choose a time')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ci'));
    const args = (DateTimePickerAndroid.open as jest.Mock).mock.calls[0][0];
    expect(args.mode).toBe('time');
    args.onChange({ type: 'set' }, new Date(2000, 0, 1, 7, 45));
    args.onChange({ type: 'dismissed' }, undefined);
    expect(onChange).toHaveBeenCalledTimes(1); expect(onChange).toHaveBeenCalledWith('07:45');
  });
  it('an optional date can be cleared; a required one cannot', async () => {
    Platform.OS = 'ios';
    const onChange = jest.fn();
    await render(<DateField label="Hired" value="2024-01-01" onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Clear: Hired'));
    expect(onChange).toHaveBeenCalledWith('');
    await cleanup();
    await render(<DateField label="Start" value="2024-01-01" onChange={onChange} required />);
    expect(screen.queryByLabelText('Clear: Start')).toBeNull();
  });
});
