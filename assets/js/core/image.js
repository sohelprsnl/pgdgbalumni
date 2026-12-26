/** Prepares chosen photos. Redrawing them also removes location and camera metadata. */
import { LIMITS } from '../config.js';

async function open(file, maxBytes) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > maxBytes) throw new Error(`The image is larger than ${maxBytes / 1024 / 1024} MB. Choose a smaller one.`);
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error('This image could not be read. Try another file.');
  }
}

/** Draws one area of the picture at the given size. */
function paint(bitmap, x, y, w, h, width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, x, y, w, h, 0, 0, width, height);
  bitmap.close();
  return canvas;
}
const draw = (...a) => paint(...a.slice(0, 7)).toDataURL('image/jpeg', a[7]);

/** Profile picture: a small square. */
export async function preparePhoto(file) {
  const b = await open(file, LIMITS.imageMaxBytes), side = Math.min(b.width, b.height), size = Math.min(LIMITS.imageSizePx, side);
  return draw(b, (b.width - side) / 2, (b.height - side) / 2, side, side, size, size, 0.85);
}

/** Gallery photo: the whole picture, as a file of a few hundred KB. */
export async function prepareGalleryPhoto(file) {
  const b = await open(file, LIMITS.photoMaxBytes);
  if (Math.max(b.width, b.height) < LIMITS.photoMinPx) { b.close(); throw new Error(`${file.name} is too small for the gallery. Choose a larger photo.`); }
  const scale = Math.min(1, LIMITS.photoSizePx / Math.max(b.width, b.height)), w = Math.round(b.width * scale), h = Math.round(b.height * scale);
  const canvas = paint(b, 0, 0, b.width, b.height, w, h);
  return { blob: await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.82); }), w, h };
}

/** ID card: the whole picture, large enough to read the text. */
export async function prepareIdCard(file) {
  const b = await open(file, LIMITS.idCardMaxBytes);
  if (Math.max(b.width, b.height) < LIMITS.idCardMinPx) { b.close(); throw new Error('This picture is too small to read. Choose a clearer photo.'); }
  const scale = Math.min(1, LIMITS.idCardSizePx / Math.max(b.width, b.height));
  return draw(b, 0, 0, b.width, b.height, Math.round(b.width * scale), Math.round(b.height * scale), 0.78);
}
