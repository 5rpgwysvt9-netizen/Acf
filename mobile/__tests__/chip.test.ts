import { chipFor } from '../src/ui/SyncChip';
import type { SyncState } from '../src/data/types';

const base: SyncState = { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false };
it('shows nothing when online and nothing waits', () => expect(chipFor(base)).toBeNull());
it('offline', () => expect(chipFor({ ...base, online: false })).toMatchObject({ kind: 'off', text: 'Offline' }));
it('N to send', () => expect(chipFor({ ...base, waiting: 3 })).toMatchObject({ kind: 'wait', text: '3 to send' }));
it('needs attention beats everything', () => expect(chipFor({ ...base, waiting: 2, failed: 1, syncing: true })).toMatchObject({ kind: 'bad', text: '1 need attention' }));
it('expired with waiting items asks to sign in again', () => expect(chipFor({ ...base, waiting: 1, expired: true })?.kind).toBe('bad'));
it('sending', () => expect(chipFor({ ...base, syncing: true, waiting: 1 })?.text).toBe('Sending…'));
