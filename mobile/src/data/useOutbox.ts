import { useEffect, useState } from 'react';
import { useApp } from '../app/runtime';
import type { OutboxItem } from './types';

/** This person's items still on the phone (waiting or failed), refreshed whenever the queue changes. */
export function useOutbox(): OutboxItem[] {
  const app = useApp();
  const [items, setItems] = useState<OutboxItem[]>([]);
  const { engine } = app;
  const { waiting, failed, syncing } = app.sync;
  useEffect(() => { let live = true; void engine.mine().then((m) => { if (live) setItems(m); }); return () => { live = false; }; }, [engine, waiting, failed, syncing]);
  return items;
}
