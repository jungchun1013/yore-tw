import { uiIconCanvas, type UiIcon } from '../game/sprites/uiIcons';
import { t } from '../i18n';

// Build the bitmap only once per motif. An image can be mounted in several places.
const images = new Map<UiIcon, HTMLImageElement>();

export function icon(name: UiIcon, alt = '', zoom?: number): HTMLImageElement {
  let template = images.get(name);
  if (!template) {
    const sprite = uiIconCanvas(name);
    template = new Image(sprite.width, sprite.height);
    template.className = 'ui-icon';
    template.dataset.icon = name;
    template.src = sprite.toDataURL();
    images.set(name, template);
  }
  const img = template.cloneNode() as HTMLImageElement;
  // Toolbar and inline artwork are drawn at their display sizes.
  zoom ??= template.width >= 16 ? 1 : 2;
  img.width = template.width * zoom;
  img.height = template.height * zoom;
  img.alt = alt;
  if (!alt) img.setAttribute('aria-hidden', 'true');
  return img;
}

// Diary text is persisted as plain text. Read both new posts and existing saves
// without rewriting captions or interpreting their contents as HTML.
export function iconText(text: string): (string | HTMLImageElement)[] {
  return text.split(/([★✦♥💕📸🍪])\uFE0F?/u).map(part => {
    switch (part) {
      case '★': return icon('star', t('starUnit'));
      case '✦': return icon('dust', t('dustUnit'));
      case '💕': case '♥': return icon('heart');
      case '📸': return icon('camera');
      case '🍪': return icon('macaron');
      default: return part;
    }
  });
}
