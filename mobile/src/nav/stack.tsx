import { createContext, useContext } from 'react';

/** Screens opened on top of the main sections (profile, wizard, …). */
export type Route =
  | { name: 'partner'; code: string }
  | { name: 'people' }
  | { name: 'person'; id: number }
  | { name: 'orphanForm'; id?: number }
  | { name: 'application'; id: number }
  | { name: 'education' }
  | { name: 'eduNew'; kind: 'teacher' | 'institution' | 'curriculum' }
  | { name: 'teacher'; id: number }
  | { name: 'perfReport'; id?: number; month?: string }
  | { name: 'eduReports' }
  | { name: 'place'; id: number }
  | { name: 'curriculum'; id: number }
  | { name: 'room'; id: number }
  | { name: 'newGroup' }
  | { name: 'chatInfo'; id: number }
  | { name: 'report'; id: number }
  | { name: 'setup' }
  | { name: 'photoUpdate'; id: number }
  | { name: 'orphansSettings' }
  | { name: 'notifications' };

export interface Nav {
  push: (r: Route) => void;
  pop: () => void;
  /** Replace the top screen (e.g. after saving a new orphan). */
  replace: (r: Route) => void;
  /** Close every opened screen and show a main section (dashboard, applications, …). */
  openSection: (id: string) => void;
}

const Ctx = createContext<Nav | null>(null);
export const NavProvider = Ctx.Provider;
export const useNav = (): Nav => { const v = useContext(Ctx); if (!v) throw new Error('NavProvider missing'); return v; };
