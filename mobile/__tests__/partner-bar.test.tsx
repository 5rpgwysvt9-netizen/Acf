import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { PartnerBar } from '../src/nav/partnerBar';   // eslint-disable-line import/first

beforeEach(() => {
  setLang('en');
  Object.assign(mockApp, { lang: 'en', partner: 'dar_al_ber', can: () => true, selectPartner: jest.fn(async () => undefined),
    partners: [{ code: 'dar_al_ber', name_en: 'Dar Al Ber Society', status: 'active' }, { code: 'sharjah_charity', name_en: 'Sharjah Charity International', status: 'active' }] });
});
afterEach(async () => { await cleanup(); });

describe('partner bar', () => {
  it('shows only the logo: no "Working in" and no partner name on the page', async () => {
    await render(<PartnerBar />);
    expect(screen.queryByText('Working in')).toBeNull(); expect(screen.queryByText('Dar Al Ber Society')).toBeNull();
    expect(screen.getByLabelText('Dar Al Ber Society')).toBeTruthy();   // the logo, named for a screen reader
    expect(JSON.stringify(screen.toJSON())).not.toContain('backgroundColor');   // nothing behind it
  });
  it('tapping the logo opens the partner chooser', async () => {
    await render(<PartnerBar />);
    await fireEvent.press(screen.getByTestId('partnerChip'));
    expect(await screen.findByText('Sharjah Charity International')).toBeTruthy();
  });
});
