import eyeSheet from '../../docs/art-review/tainan-ink-print-assets-eyes-v1.png';

// The 124 × 156 original is the fixed model. Use the two small eye sprites
// from the earlier eye study, never the replacement full-body illustration.
export async function mountFoxEyes(root: HTMLElement) {
  const sheet = new Image();
  sheet.src = eyeSheet;
  try {
    await sheet.decode();
  } catch {
    return; // The original doll can still be used if the study is unavailable.
  }
  for (const original of root.querySelectorAll<HTMLImageElement>('[data-doll="fox"] img')) {
    const sprite = document.createElement('canvas');
    sprite.width = original.naturalWidth;
    sprite.height = original.naturalHeight;
    sprite.setAttribute('aria-hidden', 'true');
    const c = sprite.getContext('2d')!;
    c.drawImage(original, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.save();
    c.clip(new Path2D('M23 58 Q39 59 43.5 67 L42 76 Q32 80 26 73 Z'));
    c.drawImage(sheet, 336, 486, 48, 33, 23.6, 58.8, 20, 19);
    c.restore();
    c.save();
    c.clip(new Path2D('M57 67 Q62 59 79 58 L75 73 Q68 80 58 76 Z'));
    c.drawImage(sheet, 405, 486, 51, 33, 57, 58.8, 22, 19);
    c.restore();
    original.replaceWith(sprite);
  }
}
