/** Album tiles for the home page and the gallery, and the full-screen photo viewer. */
import { GALLERY_TYPES } from '../config.js';
import { fmtDate, inBatch, plural } from '../core/format.js';
import { $, html, on, render } from '../core/html.js';
import { icon } from './icons.js';

export const albumTile = (a) => html`<a class="album" href="gallery.html?album=${encodeURIComponent(a.id)}">
  <span class="album-cover">${a.cover ? html`<img src="${a.cover}" alt="" loading="lazy">` : icon('image')}<span class="album-count">${plural(a.count, 'photo')}</span></span>
  <span class="album-text"><strong>${a.title}</strong><span class="muted small">${fmtDate(a.date)}, ${a.batchNumber ? inBatch(a.batchNumber) : 'several batches'}</span><span class="muted small">${GALLERY_TYPES[a.type]}</span></span></a>`;

export const photoAlt = (album, i, total) => `${album}, photo ${i + 1} of ${total}`;

/**
 * Opens the photos full screen: arrow keys, buttons and swiping move, Escape closes.
 * `actions(photo)` returns extra buttons, and `onAction(name, photo, close)` handles them.
 */
export function openViewer({ title, photos, start = 0, actions = () => '', onAction }) {
  const d = document.createElement('dialog');
  d.className = 'viewer';
  d.setAttribute('aria-label', title);
  render(d, html`<header><span><strong>${title}</strong> <span class="viewer-count" data-count aria-live="polite"></span></span><button class="icon-btn" data-close aria-label="Close">${icon('close')}</button></header>
    <div class="viewer-stage"><img alt=""></div>
    ${photos.length > 1 ? html`<button class="viewer-nav prev" data-move="-1" aria-label="Previous photo">${icon('left')}</button><button class="viewer-nav next" data-move="1" aria-label="Next photo">${icon('right')}</button>` : ''}
    <footer><p data-caption></p><div class="actions" data-actions></div></footer>`);
  document.body.append(d);
  const img = $('img', d);
  let i = start;
  const show = (n) => {
    i = (n + photos.length) % photos.length;
    const p = photos[i];
    d.classList.add('loading');
    img.src = p.full;
    img.alt = photoAlt(title, i, photos.length);
    $('[data-count]', d).textContent = `${i + 1} of ${photos.length}`;
    $('[data-caption]', d).textContent = [p.caption, p.by && `Sent by ${p.by}`].filter(Boolean).join(' ');
    render($('[data-actions]', d), actions(p));
    if (photos.length > 1) new Image().src = photos[(i + 1) % photos.length].full;
  };
  img.addEventListener('load', () => d.classList.remove('loading'));
  img.addEventListener('error', () => { d.classList.remove('loading'); if (img.src !== new URL(photos[i].thumb, location.href).href) img.src = photos[i].thumb; }); // an older browser may not know the large format
  on(d, 'click', '[data-close]', () => d.close());
  on(d, 'click', '[data-move]', (e, b) => show(i + Number(b.dataset.move)));
  on(d, 'click', '[data-act]', (e, b) => onAction(b.dataset.act, photos[i], () => d.close()));
  d.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea') || photos.length < 2) return;
    if (e.key === 'ArrowRight') show(i + 1);
    if (e.key === 'ArrowLeft') show(i - 1);
  });
  let from = null;
  const stage = $('.viewer-stage', d);
  stage.addEventListener('pointerdown', (e) => { from = e.clientX; });
  stage.addEventListener('pointerup', (e) => { if (from !== null && photos.length > 1 && Math.abs(e.clientX - from) > 50) show(i + (e.clientX < from ? 1 : -1)); from = null; });
  img.draggable = false;
  d.addEventListener('close', () => d.remove());
  d.showModal();
  show(start);
}
