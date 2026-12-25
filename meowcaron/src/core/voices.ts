import aow from '../assets/cats/14-aow.wav';
import yowl from '../assets/cats/01-long-yowl.wav';
import cute from '../assets/cats/02-cute-meow.wav';
import curious from '../assets/cats/03-curious-mrr.wav';
import bleat from '../assets/cats/04-bleat.wav';
import peep from '../assets/cats/06-kitten-peep.wav';
import mew from '../assets/cats/07-kitten-mew.wav';
import trill from '../assets/cats/08-kitten-trill.wav';
import mip from '../assets/cats/09-kitten-mip.wav';
import { JOURNAL_BY_ID } from '../content/journal';

export const VOICE_KEY = 'meowcaron.studio.v1';
export const cues = ['pet', 'counter', 'sad', 'innocent', 'laugh', 'snack'] as const;
export type Cue = typeof cues[number];
export const clips = { aow, cute, curious, yowl, bleat, peep, mew, trill, mip };
export type Clip = keyof typeof clips;
export const rotation: Clip[] = ['peep', 'mew', 'trill', 'mip'];
export type Sound = Clip | 'rotate' | 'mute' | 'yum' | 'nibble';
export type Voice = { sound: Sound; pitch: number; volume: number; resume?: Exclude<Sound, 'mute'> };
export type Overrides = Record<string, Voice>;

const registers: Record<string, number> = {
  manager: -6, cosmic: -4, timecat: -3, deity: -2, baker: -1, influencer: 0,
  courier: 1, apprentice: 2, patissier: 3, rainbow: 4, kitten: 6,
};
const nibblers = new Set(['apprentice', 'baker', 'patissier', 'manager', 'timecat']);
const shared: Record<Exclude<Cue, 'pet' | 'snack'>, Sound> = {
  counter: 'cute', sad: 'yowl', innocent: 'curious', laugh: 'bleat',
};

function defaultSound(id: string, cue: Cue): Sound {
  if (cue === 'snack') return nibblers.has(id) ? 'nibble' : 'yum';
  if (cue !== 'pet') return shared[cue];
  if (id === 'kitten' || id === 'apprentice') return 'rotate';
  switch (JOURNAL_BY_ID[id]?.pet) {
    case 'wiggle': return 'aow';
    case 'flat': return 'bleat';
    case 'lie': return 'yowl';
    default: return 'cute';
  }
}

export function voiceFor(id: string, cue: Cue, overrides: Overrides): Voice {
  return overrides[id + '.' + cue] ?? {
    sound: defaultSound(id, cue), pitch: registers[id] ?? 0, volume: 80,
  };
}

export function serializeVoices(overrides: Overrides): string {
  return JSON.stringify({ version: 1, overrides }, null, 2);
}

// Imports contain IDs and bounded mixer values only. Reject the entire import on error.
export function parseVoices(raw: string): Overrides {
  if (raw.length > 32000) throw new Error('Oversized sound settings');
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !data.overrides || typeof data.overrides !== 'object' || Array.isArray(data.overrides)) {
    throw new Error('Unknown sound settings');
  }
  const result: Overrides = {};
  for (const [key, entry] of Object.entries(data.overrides)) {
    const [id, cue, extra] = key.split('.');
    const { sound, pitch, volume, resume } = (entry ?? {}) as Voice;
    const playable = (value: unknown) => typeof value === 'string' &&
      (Object.hasOwnProperty.call(clips, value) || value === 'rotate' ||
        (cue === 'snack' && (value === 'yum' || value === 'nibble')));
    if (extra !== undefined || !Object.hasOwnProperty.call(registers, id) || !cues.some(c => c === cue)
      || (sound !== 'mute' && !playable(sound))
      || (resume !== undefined && (sound !== 'mute' || !playable(resume)))
      || !Number.isInteger(pitch) || Math.abs(pitch) > 8 || !Number.isInteger(volume) || volume < 0 || volume > 100) {
      throw new Error('Invalid sound setting');
    }
    result[key] = { sound, pitch, volume, resume };
  }
  return result;
}

export function loadVoices(): Overrides {
  try {
    const raw = localStorage.getItem(VOICE_KEY);
    return raw ? parseVoices(raw) : {};
  } catch { return {}; }
}
