import { tr } from '../core/i18n';
import { icon } from './icons';

// The crossed horns follow the same 16 px palette as the journal's hand-drawn pal.
const horns = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#625575" d="M1 1h2v3h2v1h6V4h2V1h2v6h-1v5h-2v2h-2v1H6v-1H4v-2H2V7H1z"/><path fill="#9586a4" d="M2 2h1v3h2V4h6v1h2V2h1v4h-1v5h-2v2H5v-2H3V6H2z"/><path fill="#343842" d="M4 7h2v1h1v2H4zm8 0h-2v1H9v2h3zM6 11h4v1H6z"/><path fill="#e3ddc9" d="M5 8h1v1H5zm5 0h1v1h-1zM6 11h1v2H6zm3 0h1v2H9z"/></svg>';

export function badges(boss: boolean, friendly: boolean, combat = false): string {
  if (!boss && !friendly) return '';
  const mark = (id: string, title: string, art: string) =>
    `<span ${combat ? `id="m-${id}" hidden` : ''} class="mark-${id}" role="img" title="${title}" aria-label="${title}">${art}</span>`;
  return `<span class="abyss-badges">${boss ? mark('boss', tr({zh:'此地頭目',en:'Local boss'}), horns) : ''}${friendly ? mark('pal', tr({zh:'可成為夥伴',en:'Potential pal'}), icon('pets','pal-glyph')) : ''}</span>`;
}
