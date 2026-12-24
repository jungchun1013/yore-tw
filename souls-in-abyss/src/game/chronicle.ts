import type { Save } from './types';

/** Store facts, not translated log lines. Life zero is the first descent. */
export interface ChronicleEvent {
  kind: 'arrival' | 'victory' | 'companion' | 'rebirth';
  key: string;
  area: string;
  life: number;
  age: number;
}

export const REBIRTH_HISTORY_LIMIT = 20;

/** Keep firsts across lives. Rebirths have no natural upper bound. */
export function recordEvent(s: Save, kind: ChronicleEvent['kind'], key: string): boolean {
  const life = s.counters.rebirths;
  const events = s.chronicle;
  if (events.some(e => e.kind === kind && (kind === 'rebirth' ? e.life === life : e.key === key))) return false;
  if (kind === 'rebirth' && events.filter(e => e.kind === kind).length >= REBIRTH_HISTORY_LIMIT) {
    events.splice(events.findIndex(e => e.kind === kind), 1);
  }
  events.push({ kind, key, area: s.area, age: s.age, life });
  return true;
}
