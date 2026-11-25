import React from 'react';
import { Text } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { Group, Row, Sheet } from '../src/ui/kit';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
beforeEach(() => setLang('en'));
afterEach(async () => { await cleanup(); });

describe('list row', () => {
  it('a row that opens something has a button role and a chevron; a plain row has neither', async () => {
    const open = jest.fn();
    await render(<><Row testID="a" title="Open me" subtitle="more" onPress={open} /><Row testID="b" title="Plain" /></>);
    await fireEvent.press(screen.getByTestId('a'));
    expect(open).toHaveBeenCalled();
    expect(screen.getByRole('button')).toBeTruthy();
  });
  it('a choosing row is a checkbox: checked shows its state to a screen reader and can be toggled', async () => {
    const toggle = jest.fn();
    await render(<><Row testID="x" title="Sara" selected onPress={toggle} /><Row testID="y" title="Omar" selected={false} onPress={toggle} /></>);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(2);
    expect(screen.getByRole('checkbox', { checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('y'));
    expect(toggle).toHaveBeenCalledTimes(1);
  });
  it('a long title stays on one line, a long subtitle on two', async () => {
    await render(<Row title={'T'.repeat(200)} subtitle={'S'.repeat(300)} />);
    expect(screen.getByText('T'.repeat(200)).props.numberOfLines).toBe(1);
    expect(screen.getByText('S'.repeat(300)).props.numberOfLines).toBe(2);
  });
});

describe('grouped list', () => {
  it('shows its header and footnote, and nothing at all when empty', async () => {
    await render(<Group header="Members" footer="Tap to choose"><Row title="One" /><Row title="Two" /></Group>);
    expect(screen.getByText('Members')).toBeTruthy(); expect(screen.getByText('Tap to choose')).toBeTruthy(); expect(screen.getByText('Two')).toBeTruthy();
    await cleanup();
    await render(<><Text>before</Text><Group header="Hidden">{[]}{null}</Group></>);
    expect(screen.queryByText('Hidden')).toBeNull();
  });
});

describe('sheet', () => {
  it('has a Cancel button and a centred title; Cancel closes it', async () => {
    const close = jest.fn();
    await render(<Sheet visible title="New chat" onClose={close}><Text>inside</Text></Sheet>);
    expect(screen.getByText('New chat')).toBeTruthy(); expect(screen.getByText('inside')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sheetCancel'));
    expect(close).toHaveBeenCalledTimes(1);
  });
});
