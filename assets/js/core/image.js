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
  return canvas;
}

const toJpeg = (canvas, quality) => new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', quality); });
/** Lowers the quality step by step until the picture fits. Text in base64 is a third longer than the file. */
function fitUrl(canvas, quality, maxBytes) {
  let url = '';
  for (let q = quality; q > 0.3; q -= 0.08) { url = canvas.toDataURL('image/jpeg', q); if ((url.length - 23) * 0.75 <= maxBytes) break; }
  return url;
}
async function fitBlob(canvas, quality, maxBytes) {
  let blob = null;
  for (let q = quality; q > 0.3; q -= 0.08) { blob = await toJpeg(canvas, q); if (blob.size <= maxBytes) break; }
  return blob;
}

/**
 * Profile picture in passport shape. Returns { maxZoom, crop }. crop({ zoom, x, y }) cuts out the picture at the one
 * fixed size; x and y run from 0 to 1. It never enlarges, so a picture that is too small is refused.
 */
export async function openPhoto(file) {
  const { photoWidthPx: W, photoHeightPx: H, imageStoredBytes } = LIMITS, b = await open(file, LIMITS.imageMaxBytes), fit = Math.min(b.width / W, b.height / H);
  if (fit < 1) {
    const size = `${b.width} by ${b.height}`;
    b.close();
    throw new Error(`This picture is too small (${size} pixels). A passport size photo needs at least ${W} by ${H} pixels.`);
  }
  return {
    maxZoom: Math.min(fit, 4),
    crop({ zoom = 1, x = 0.5, y = 0.3 } = {}) {
      const w = (W * fit) / zoom, h = (H * fit) / zoom, canvas = paint(b, (b.width - w) * x, (b.height - h) * y, w, h, W, H);
      return fitUrl(canvas, 0.86, imageStoredBytes);
    },
  };
}

/** Gallery photo: the whole picture as a file of at most a few hundred KB, and a small copy for lists. */
export async function prepareGalleryPhoto(file) {
  const b = await open(file, LIMITS.photoMaxBytes);
  if (Math.max(b.width, b.height) < LIMITS.photoMinPx) { b.close(); throw new Error(`${file.name} is too small for the gallery. Choose a larger photo.`); }
  const scale = Math.min(1, LIMITS.photoSizePx / Math.max(b.width, b.height)), w = Math.round(b.width * scale), h = Math.round(b.height * scale);
  const canvas = paint(b, 0, 0, b.width, b.height, w, h), less = Math.min(1, LIMITS.photoSmallPx / Math.max(w, h));
  b.close();
  return { blob: await fitBlob(canvas, 0.82, LIMITS.photoAimBytes), small: await toJpeg(paint(canvas, 0, 0, w, h, Math.round(w * less), Math.round(h * less)), 0.75), w, h };
}

/** ID card: the whole picture, large enough to read the text. */
export async function prepareIdCard(file) {
  const b = await open(file, LIMITS.idCardMaxBytes);
  if (Math.max(b.width, b.height) < LIMITS.idCardMinPx) { b.close(); throw new Error('This picture is too small to read. Choose a clearer photo.'); }
  const scale = Math.min(1, LIMITS.idCardSizePx / Math.max(b.width, b.height));
  const canvas = paint(b, 0, 0, b.width, b.height, Math.round(b.width * scale), Math.round(b.height * scale));
  b.close();
  return fitUrl(canvas, 0.78, LIMITS.idCardStoredBytes);
}
