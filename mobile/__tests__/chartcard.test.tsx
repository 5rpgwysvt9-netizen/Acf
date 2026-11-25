import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { ChartCard } from '../src/ui/ChartCard';
import { niceTop } from '../src/ui/chartMath';

beforeEach(() => setLang('en'));
afterEach(async () => { await cleanup(); });

describe('scale', () => {
  it('rounds the top of the scale up to a tidy number', () => {
    expect([3, 4, 7, 16, 108, 395, 1800].map(niceTop)).toEqual([4, 4, 10, 20, 200, 500, 2000]);
  });
});

describe('chart card', () => {
  const sets = [
    { label: 'Age', bars: [['0-4', 8], ['5-8', 52], ['9-12', 108], ['13-16', 63], ['17+', 5]] as [string, number][] },
    { label: 'Status', bars: [['Active', 300], ['Pending', 100]] as [string, number][] },
  ];
  it('shows the title, the total with thousands separators, the scale and the tallest bar chosen with its number', async () => {
    await render(<ChartCard title="Orphans overview" total={1425} sets={sets} onAll={() => undefined} />);
    expect(screen.getByText('Orphans overview')).toBeTruthy(); expect(screen.getByText('1,425')).toBeTruthy();
    expect(screen.getByText('200')).toBeTruthy(); expect(screen.getByText('150')).toBeTruthy();   // scale for a top of 200
    expect(screen.getByText('108')).toBeTruthy();                                                  // the bubble over the tallest bar
    expect(screen.queryByText('52')).toBeNull();
  });
  it('tapping another bar moves the number to it; another tab swaps the bars', async () => {
    await render(<ChartCard title="T" total={1} sets={sets} />);
    await fireEvent.press(screen.getByTestId('bar-1'));
    expect(screen.getByText('52')).toBeTruthy(); expect(screen.queryByText('108')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Status' }));
    expect(screen.getByText('Active')).toBeTruthy(); expect(screen.getByText('300')).toBeTruthy();
  });
  it('"All records" opens the full page', async () => {
    const open = jest.fn();
    await render(<ChartCard title="T" total={1} sets={sets} onAll={open} />);
    await fireEvent.press(screen.getByTestId('chartAll'));
    expect(open).toHaveBeenCalledTimes(1);
  });
  it('with nothing to draw it says so instead of an empty chart', async () => {
    await render(<ChartCard title="Staff activity today" total={0} sets={[]} empty="No data yet." />);
    expect(screen.getByText('No data yet.')).toBeTruthy(); expect(screen.queryByTestId('bar-0')).toBeNull();
  });
});
