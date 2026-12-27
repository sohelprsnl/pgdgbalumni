/**
 * Names that exist already, shown while a person types. One name, one spelling.
 *
 * An input takes part with data-suggest="company" (a list from backend/lists.js), and with
 * data-many when it holds several names with commas between them. The list opens after two letters.
 * With data-open the whole list opens at once, under headings, with "+ Add new…" at the end.
 */
import { clearName, degreeGroups, departmentGroups, designationGroups, instituteGroups, searchNames, subjectGroups } from '../core/choices.js';
import { $, $$, html, render } from '../core/html.js';
import { nearNames, plainKey, suggest } from '../core/names.js';
import { SHORT } from '../core/universities.js';

let count = 0;
/** Another field of the same job or degree, for example its industry. */
const beside = (el, name) => el.form?.elements[el.name.replace(/\w+$/, name)]?.value || '';
const GROUPS = {
  department: (lists, el) => departmentGroups(lists, beside(el, 'industry')), designation: designationGroups, institute: instituteGroups, subject: subjectGroups,
  degree: (lists, el) => degreeGroups(lists, beside(el, 'level')),
};
const NEW = Symbol('add');

/** `lists` is what api.members.formOptions() returns. `addNew(input, typed)` opens the dialog behind "+ Add new…". */
export function mountSuggest(root, lists, addNew) {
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
    $$('[data-pick]', state.box).forEach((li, n) => { li.setAttribute('aria-selected', String(n === i)); if (n === i) li.scrollIntoView({ block: 'nearest' }); });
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
  const pick = (i) => {
    const el = state.input, item = state.items[i], typed = part(el);
    close();
    note(el);
    if (item === NEW) addNew(el, clearName(el.dataset.suggest, names(el), aliases(el), typed) ? '' : typed); else set(el, item);
  };

  const open = (el, whole = false) => {
    const kind = el.dataset.suggest, full = 'open' in el.dataset, typed = part(el), all = full && (whole || plainKey(typed).length < 2);
    const groups = all ? GROUPS[kind](lists, el) : [{ names: suggest(kind, names(el), searchNames(kind, aliases(el)), typed) }];
    const found = groups.flatMap((g) => g.names), add = full && addNew && !found.includes(typed);
    close();
    state.input = el;
    if (!add && (!found.length || (found.length === 1 && found[0] === typed))) return;
    state.items = add || all ? [...found, NEW] : found;
    state.box = Object.assign(document.createElement('ul'), { id, className: 'suggest' });
    state.box.setAttribute('role', 'listbox');
    state.box.setAttribute('aria-label', 'Names in the list');
    let i = 0;
    const row = (label, cls = '') => html`<li id="${id}-${i}" role="option" aria-selected="false" data-pick="${i++}" class="${cls}">${label}</li>`;
    render(state.box, html`${groups.map((g) => html`${g.label ? html`<li class="suggest-head" role="presentation">${g.label}</li>` : ''}${g.names.map((n) => row(kind === 'institute' && SHORT[n] ? html`${n} <span class="muted">${SHORT[n]}</span>` : n))}`)}${state.items.at(-1) === NEW ? row(all || !typed ? '+ Add new…' : `+ Add “${typed}”`, 'suggest-add') : ''}`);
    el.after(state.box);
    el.setAttribute('aria-expanded', 'true');
    el.setAttribute('aria-controls', id);
  };

  const target = (e) => e.target.closest?.('input[data-suggest]');
  root.addEventListener('focusin', (e) => {
    const el = target(e);
    if (el && !el.hasAttribute('role')) { el.setAttribute('role', 'combobox'); el.setAttribute('aria-autocomplete', 'list'); el.setAttribute('aria-expanded', 'false'); el.dataset.was = el.value; }
    else if (el) el.dataset.was = el.value;
    if (el && 'open' in el.dataset && !el.value) open(el);
  });
  root.addEventListener('input', (e) => { const el = target(e); if (el && !state.quiet) { note(el); open(el); } });
  root.addEventListener('keydown', (e) => {
    const el = target(e);
    if (!el || e.isComposing) return;
    if (!state.box) { if (e.key === 'ArrowDown' && 'open' in el.dataset) { e.preventDefault(); open(el, true); mark(0); } return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); const n = state.items.length + 1; mark(((state.at + 1 + step + n) % n) - 1); }
    else if (e.key === 'Enter' && state.at >= 0) { e.preventDefault(); pick(state.at); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  });
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('.suggest')) e.preventDefault(); }); // keeps the cursor in the field
  root.addEventListener('mousedown', (e) => { if (e.target.closest('.suggest')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const li = e.target.closest('[data-pick]'), field = target(e), use = e.target.closest('[data-use-name]');
    if (li) pick(Number(li.dataset.pick));
    else if (field && 'open' in field.dataset && !state.box) open(field, true);
    if (use) { const el = $('input[data-suggest]', use.closest('.field')); set(el, use.dataset.useName); note(el); el.focus(); }
  });
  root.addEventListener('focusout', (e) => {
    const el = target(e);
    if (!el) return;
    close();
    if (el.hasAttribute('data-many') || el.value === el.dataset.was || plainKey(el.value).length < 2) return;
    const kind = el.dataset.suggest, value = el.value.replace(/\s+/g, ' ').trim(), hit = clearName(kind, names(el), aliases(el), value);
    if (hit) { if (hit !== el.value) { set(el, hit); note(el, `Written as in the list: ${hit}`); } return; }
    const near = nearNames(kind, names(el), value, 2);
    if (near.length) note(el, html`Is it one of these? ${near.map((n) => html`<button type="button" class="btn btn-sm" data-use-name="${n}">${n}</button> `)}`);
  });
  return { set };
}
