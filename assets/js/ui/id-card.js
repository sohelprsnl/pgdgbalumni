/** The ID card photo of a new member: used on the registration form and while waiting for approval. */
import { ID_CARD } from '../config.js';
import { $, html, render } from '../core/html.js';
import { prepareIdCard } from '../core/image.js';
import { run, showErrors } from './components.js';
import { icon } from './icons.js';

export const idCardField = () => html`<div class="field id-card"><span class="label" id="id-card-label">${ID_CARD.label}</span>
  <div class="id-card-preview" data-card-preview hidden></div>
  <label class="btn file-btn">${icon('camera')} <span data-card-text>Choose or take a photo</span><input type="file" name="idCard" accept="image/jpeg,image/png,image/webp" aria-labelledby="id-card-label" aria-describedby="id-card-hint"></label>
  <p class="hint" id="id-card-hint">Your name has to be readable. Only administrators see this photo, to check that you studied PGD-GB. It is deleted when your registration is approved. If it is not accepted, the photo is deleted after 30 days at the latest.</p></div>`;

/** Connects the field and returns a function that gives the prepared photo, or ''. */
export function mountIdCard(form) {
  let image = '';
  form.elements.idCard.addEventListener('change', (e) => run(null, async () => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    image = await prepareIdCard(file);
    showErrors(form);
    const box = $('[data-card-preview]', form);
    render(box, html`<img src="${image}" alt="The ID card photo you chose">`);
    box.hidden = false;
    $('[data-card-text]', form).textContent = 'Choose another photo';
  }));
  return () => image;
}
