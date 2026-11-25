import React from 'react';
import { cleanup, render, screen } from '@testing-library/react-native';
jest.mock('expo-image', () => ({ Image: 'Image' }));
import { PartnerLogo } from '../src/features/partners/PartnerLogo';   // eslint-disable-line import/first

afterEach(async () => { await cleanup(); });
describe('partner logo', () => {
  it('a partner with a bundled logo shows the picture, labelled with its name', async () => {
    await render(<PartnerLogo code="dar_al_ber" name="Dar Al Ber Society" size={48} />);
    expect(screen.getByLabelText('Dar Al Ber Society')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).toContain('"width":48');
  });
  it('a partner without one shows its initials', async () => {
    await render(<PartnerLogo code="dubai_charity" name="Dubai Charity Association" />);
    expect(screen.getByText('DCA')).toBeTruthy();
  });
});
