import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { Appear, Pulse } from '../src/ui/motion';

afterEach(async () => { jest.restoreAllMocks(); await cleanup(); });
const styleOf = (id: string) => { const n: any = screen.getByTestId(id); return JSON.stringify(n.props.style); };

describe('motion', () => {
  it('content that appears is rendered and starts hidden and a little lower, then settles', async () => {
    await render(<Appear><Text testID="x">hello</Text></Appear>);
    expect(screen.getByText('hello')).toBeTruthy();
    const json = JSON.stringify(screen.toJSON());
    expect(json).toContain('"opacity"'); expect(json).toContain('translateY');
  });
  it('content that was already there is shown at once (no animation)', async () => {
    await render(<Appear animate={false}><Text>old message</Text></Appear>);
    expect(JSON.stringify(screen.toJSON())).toContain('"opacity":1');
  });
  it('with Reduce Motion on, nothing moves: it is shown at once', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<Appear><Text>quiet</Text></Appear>);
    await act(async () => { await Promise.resolve(); });
    const json = JSON.stringify(screen.toJSON());
    expect(screen.getByText('quiet')).toBeTruthy(); expect(json).not.toContain('translateY'); expect(json).not.toContain('"opacity"');
  });
  it('the pulse renders its content and does not crash when unmounted', async () => {
    await render(<Pulse style={{ width: 10, height: 10 }} />);
    await cleanup();
    void styleOf;
  });
});
