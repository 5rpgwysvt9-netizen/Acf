import React from 'react';
import { Text } from 'react-native';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { onRefresh, refreshAll } from '../src/data/refresh';

const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { useResource } from '../src/data/useResource';   // eslint-disable-line import/first
import { usePullRefresh } from '../src/ui/PullRefresh';   // eslint-disable-line import/first

afterEach(async () => { await cleanup(); });

describe('pull down to refresh', () => {
  it('every listening loader runs once per pull; a stopped one no longer runs', async () => {
    const a = jest.fn(); const b = jest.fn(async () => { throw new Error('offline'); });
    const offA = onRefresh(a); const offB = onRefresh(b);
    await refreshAll(); expect(a).toHaveBeenCalledTimes(1); expect(b).toHaveBeenCalledTimes(1);   // one failing loader does not stop the others
    offA(); await refreshAll(); expect(a).toHaveBeenCalledTimes(1); offB();
  });
  it('pulling a screen loads its data again from the server and sends what is waiting', async () => {
    let n = 0;
    const get = jest.fn(async () => ({ data: { n: ++n }, meta: null, stale: false }));
    const sync = jest.fn(async () => undefined);
    Object.assign(mockApp, { engine: { get, sync }, online: true, partner: 'dar_al_ber', sync: { lastSync: null, waiting: 0 } });
    function Probe() { const r = useResource<{ n: number }>('children'); return <Text>{`n=${r.data?.n ?? '-'}`}</Text>; }
    let pull: () => Promise<void> = async () => undefined;
    function Puller() { pull = usePullRefresh().go; return null; }
    await render(<><Probe /><Puller /></>);
    await screen.findByText('n=1');
    await act(async () => { await pull(); });
    await screen.findByText('n=2');
    expect(sync).toHaveBeenCalled();
  });
});
