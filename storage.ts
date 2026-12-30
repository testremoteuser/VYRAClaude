import { useSyncExternalStore } from 'react';
import type { AppData, DayLog } from '../types';

const KEY = 'vyra-data-v1';

export const emptyData = (): AppData => ({
  version: 1, profile: null, meals: [], activities: [], days: {}, weights: [], favorites: [],
  reflections: [], miniGoals: [], celebrated: [], periodStarts: [],
  notif: { water: false, meals: false, movement: false, sleep: false, reflection: false },
});

/** Controleert de vorm van opgeslagen of herstelde gegevens, zodat een kapot bestand de app niet breekt. */
export function parseData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  const base = emptyData() as unknown as Record<string, unknown>;
  for (const k of Object.keys(base)) {
    const v = r[k];
    if (v === undefined) continue;
    if (Array.isArray(base[k]) && !Array.isArray(v)) return null;
    if ((k === 'days' || k === 'notif') && (typeof v !== 'object' || v === null || Array.isArray(v))) return null;
    base[k] = v;
  }
  const data = base as unknown as AppData;
  if (data.profile && (typeof data.profile.heightCm !== 'number' || typeof data.profile.startWeight !== 'number')) return null;
  if (data.meals.some((m) => !m || !Array.isArray(m.items) || m.items.some((i) => !i?.per100))) return null;
  return data;
}

function load(): AppData {
  try {
    const s = localStorage.getItem(KEY);
    if (s) {
      const parsed = parseData(JSON.parse(s));
      if (parsed) return parsed;
      localStorage.setItem(`${KEY}-kapot`, s);
    }
  } catch { /* opslag niet beschikbaar of onleesbaar */ }
  return emptyData();
}

let state = load();
const listeners = new Set<() => void>();
let onError: (() => void) | null = null;
export const setStorageErrorHandler = (fn: () => void) => { onError = fn; };

export function update(fn: (d: AppData) => AppData) {
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { onError?.(); }
  listeners.forEach((l) => l());
}
export const getData = () => state;
export const useData = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state);

export const patchDay = (date: string, patch: Partial<DayLog> | ((d: DayLog) => Partial<DayLog>)) =>
  update((s) => {
    const cur = s.days[date] ?? {};
    return { ...s, days: { ...s.days, [date]: { ...cur, stepGoal: s.profile?.stepGoal, ...(typeof patch === 'function' ? patch(cur) : patch) } } };
  });

export const wipe = () => {
  update(() => emptyData());
  try { localStorage.removeItem(`${KEY}-kapot`); sessionStorage.clear(); } catch { /* negeren */ }
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { state = load(); listeners.forEach((l) => l()); }
  });
}
