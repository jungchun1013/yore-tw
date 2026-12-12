/** Field sprites share the battle palette. All five races face right. */
const FACES_LEFT = new Set<string>();
export const heroArtUrl = (race: string): string => `./sprites/field/hero/${race}.png`;
export const heroFacesLeft = (race: string): boolean => FACES_LEFT.has(race);
