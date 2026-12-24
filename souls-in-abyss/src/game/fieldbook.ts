import type { Monster } from './monsters';
import type { Save } from './types';

export const NOTE_THRESHOLDS = [1, 3, 10];

/** Share discoveries across habitats. The mist hides the current dye, never earlier sightings. */
export function recordSighting(book: Save['fieldbook'], mon: Monster, veiled: boolean, finished: boolean) {
  const key = mon.def.key;
  const first = !book[key];
  const entry = book[key] ??= { fights: 0, dyes: [] };
  const newColour = !veiled && !entry.dyes.includes(mon.dye);
  if (newColour) entry.dyes.push(mon.dye);
  if (finished) entry.fights++;
  return {
    discovered: first || newColour,
    newNote: finished && !veiled && NOTE_THRESHOLDS.includes(entry.fights),
  };
}
