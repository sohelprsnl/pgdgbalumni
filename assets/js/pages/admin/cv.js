/** The CV of a member, for a Main Admin or a Moderator: look at it, then print it, save it as PDF or as a Word file. */
import { api } from '../../api.js';
import { LIMITS } from '../../config.js';
import { buildCvDocx } from '../../core/docx.js';
import { saveFile } from '../../core/download.js';
import { $$, html, on, render } from '../../core/html.js';
import { dialog, run, toast } from '../../ui/components.js';
import { icon } from '../../ui/icons.js';

const sheet = (cv) => html`<article class="cv"><header class="cv-head"><div><h1>${cv.name}</h1>${cv.title ? html`<p class="cv-title">${cv.title}</p>` : ''}${cv.contact.length ? html`<ul class="cv-contact">${cv.contact.map((c) => html`<li>${c}</li>`)}</ul>` : ''}</div>${cv.photo ? html`<img src="${cv.photo}" alt="">` : ''}</header>
  ${cv.sections.map((s) => html`<section><h2>${s.title}</h2>${s.text.map((t) => html`<p class="cv-text">${t}</p>`)}
    ${s.items.map((i) => html`<div class="cv-item"><p class="cv-row"><strong>${i.title}</strong>${i.when ? html`<span>${i.when}</span>` : ''}</p>${i.lines.map((l) => html`<p>${l}</p>`)}</div>`)}</section>`)}</article>`;

/** Any picture as a JPEG in passport shape, because Word cannot show every kind. The sides of an older square picture are cut, nothing is stretched. */
async function jpeg(src) {
  const img = Object.assign(new Image(), { crossOrigin: 'anonymous', src });
  await img.decode();
  const { photoWidthPx: W, photoHeightPx: H } = LIMITS, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), w = img.naturalWidth || H, h = img.naturalHeight || H, fit = Math.min(w / W, h / H);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.drawImage(img, (w - W * fit) / 2, (h - H * fit) / 2, W * fit, H * fit, 0, 0, W, H);
  return new Uint8Array(await (await new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/jpeg', 0.9))).arrayBuffer());
}

/** The title of the page is what the browser proposes as the name of the PDF. */
async function print(cv, name) {
  const root = document.documentElement, title = document.title, box = Object.assign(document.createElement('div'), { id: 'cv-print' });
  render(box, sheet(cv));
  document.body.append(box);
  await Promise.all($$('img', box).map((i) => i.decode().catch(() => {})));
  root.classList.add('printing-cv');
  document.title = name;
  window.addEventListener('afterprint', () => { root.classList.remove('printing-cv'); document.title = title; box.remove(); }, { once: true });
  window.print();
}

export async function cvDialog(id) {
  const { cv, claimed } = await api.admin.memberCv(id), name = `CV ${cv.name}`.replace(/[\\/:*?"<>|]+/g, ' ').trim();
  return dialog({
    title: `CV of ${cv.name}`, wide: true,
    body: html`<div class="cv-preview" tabindex="0" role="region" aria-label="Preview">${sheet(cv)}</div>
      <p class="small muted">${claimed ? 'Details that this member does not share, such as a phone number or a result, are left out.' : 'This person has not claimed the profile yet, so contact details and results are left out.'} For a PDF, choose “Save as PDF” as the printer and switch off “Headers and footers”. Each CV is recorded in the audit log.</p>
      <div class="actions sticky-actions"><button type="button" class="btn" data-close>Close</button><button type="button" class="btn" data-word>${icon('download')} Save as Word</button><button type="button" class="btn btn-primary" data-print>${icon('download')} Print or save as PDF</button></div>`,
    setup: (d) => {
      on(d, 'click', '[data-print]', (e, b) => run(b, async () => { await api.admin.recordCv(id, 'print'); await print(cv, name); }));
      on(d, 'click', '[data-word]', (e, b) => run(b, async () => {
        const photo = cv.photo ? await jpeg(cv.photo).catch(() => null) : null;
        await api.admin.recordCv(id, 'word');
        saveFile(`${name}.docx`, await buildCvDocx(cv, photo));
        toast(cv.photo && !photo ? 'Word file saved, but without the photo, because it could not be read.' : 'Word file saved.');
      }));
    },
  });
}
