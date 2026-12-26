/**
 * Names that exist already, shown while a person types. One name, one spelling.
 *
 * An input takes part with data-suggest="company" (a list from backend/lists.js), and with
 * data-many when it holds several names with commas between them. The list opens after two letters.
 */
import { $, html, render } from '../core/html.js';
import { findName, nearNames, plainKey, suggest } from '../core/names.js';

let count = 0;

/** `lists` is what api.members.formOptions() returns. */
export function mountSuggest(root, lists) {
  const id = `suggest-${++count}`, state = { input: null, box: null, items: [], at: -1, quiet: false };
  const names = (el) => lists.shared[el.dataset.suggest] || [], aliases = (el) => lists.aliases?.[el.dataset.suggest];
  const part = (el) => (el.hasAttribute('data-many') ? el.value.slice(el.value.lastIndexOf(',') + 1) : el.value).trim();

  const close = () => {
    state.box?.remove();
    if (state.input) { state.input.setAttribute('aria-expanded', 'false'); state.input.removeAttribute('aria-activedescendant'); }
    Object.assign(state, { box: null, items: [], at: -1 });
  };
  const mark = (i) => {
    state.at = i;
    [...state.box.children].forEach((li, n) => { li.setAttribute('aria-selected', String(n === i)); if (n === i) li.scrollIntoView({ block: 'nearest' }); });
    if (i >= 0) state.input.setAttribute('aria-activedescendant', `${id}-${i}`); else state.input.removeAttribute('aria-activedescendant');
  };
  const set = (el, value) => {
    const before = el.hasAttribute('data-many') && el.value.includes(',') ? `${el.value.slice(0, el.value.lastIndexOf(',') + 1)} ` : '';
    el.value = before + value;
    state.quiet = true;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    state.quiet = false;
  };
  const note = (el, content) => {
    el.closest('.field').querySelector('.suggest-note')?.remove();
    if (!content) return;
    const p = Object.assign(document.createElement('p'), { className: 'hint suggest-note' });
    p.setAttribute('role', 'status');
    render(p, content);
    el.after(p);
  };
  const pick = (i) => { const el = state.input; set(el, state.items[i]); note(el); close(); };

  const open = (el) => {
    const typed = part(el), found = suggest(el.dataset.suggest, names(el), aliases(el), typed);
    close();
    state.input = el;
    if (!found.length || (found.length === 1 && found[0] === typed)) return;
    state.items = found;
    state.box = Object.assign(document.createElement('ul'), { id, className: 'suggest' });
    state.box.setAttribute('role', 'listbox');
    state.box.setAttribute('aria-label', 'Names in the list');
    render(state.box, found.map((n, i) => html`<li id="${id}-${i}" role="option" aria-selected="false" data-pick="${i}">${n}</li>`));
    el.after(state.box);
    el.setAttribute('aria-expanded', 'true');
    el.setAttribute('aria-controls', id);
  };

  const target = (e) => e.target.closest?.('input[data-suggest]');
  root.addEventListener('focusin', (e) => {
    const el = target(e);
    if (el && !el.hasAttribute('role')) { el.setAttribute('role', 'combobox'); el.setAttribute('aria-autocomplete', 'list'); el.setAttribute('aria-expanded', 'false'); el.dataset.was = el.value; }
    else if (el) el.dataset.was = el.value;
  });
  root.addEventListener('input', (e) => { const el = target(e); if (el && !state.quiet) { note(el); open(el); } });
  root.addEventListener('keydown', (e) => {
    const el = target(e);
    if (!el || !state.box || e.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); const n = state.items.length + 1; mark(((state.at + 1 + step + n) % n) - 1); }
    else if (e.key === 'Enter' && state.at >= 0) { e.preventDefault(); pick(state.at); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  });
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('.suggest')) e.preventDefault(); }); // keeps the cursor in the field
  root.addEventListener('mousedown', (e) => { if (e.target.closest('.suggest')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const li = e.target.closest('[data-pick]'), use = e.target.closest('[data-use-name]');
    if (li) pick(Number(li.dataset.pick));
    if (use) { const el = $('input[data-suggest]', use.closest('.field')); set(el, use.dataset.useName); note(el); el.focus(); }
  });
  root.addEventListener('focusout', (e) => {
    const el = target(e);
    if (!el) return;
    close();
    if (el.hasAttribute('data-many') || el.value === el.dataset.was || plainKey(el.value).length < 2) return;
    const kind = el.dataset.suggest, value = el.value.replace(/\s+/g, ' ').trim(), hit = findName(kind, names(el), aliases(el), value);
    if (hit) { if (hit !== el.value) { set(el, hit); note(el, `Written as in the list: ${hit}`); } return; }
    const near = nearNames(kind, names(el), value, 2);
    if (near.length) note(el, html`Is it one of these? ${near.map((n) => html`<button type="button" class="btn btn-sm" data-use-name="${n}">${n}</button> `)}`);
  });
}
