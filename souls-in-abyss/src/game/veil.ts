/** Only the enemy can become unknowable. Never consume combat RNG for presentation. */
export function fogLevel(enemy: number, hero: number): number {
  const ratio = enemy / Math.max(1, hero);
  return ratio >= 20 ? 4 : ratio >= 10 ? 3 : ratio >= 4 ? 2 : ratio >= 2 ? 1 : 0;
}

export function fogText(level: number, value: string, name = false): string {
  if (!level) return value;
  if (level === 1 && name && [...value].length > 1) return [...value][0] + '▧?';
  return ['', '??', '▧?', '■□■', '■■■'][level];
}

export function fogHealth(level: number, ratio: number): number {
  if (level > 1) return 1;
  return level === 1 ? Math.ceil(ratio * 4) / 4 : ratio;
}
