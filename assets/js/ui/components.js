/** Reusable interface parts. */
import { $, $$, html, on, render } from '../core/html.js';
import { FIELD } from '../core/fields.js';
import { batchLabel, batchName, displayValue, initials, inline, plural } from '../core/format.js';
import { ROLE, ROLE_LABEL, STATUS_LABEL } from '../config.js';
import { waLink } from '../core/whatsapp.js';
import { icon } from './icons.js';

/** Opens a chat in WhatsApp, only on a click. Nothing is drawn when the viewer has no usable number. */
export function waButton(m, label = 'WhatsApp') {
  const url = m.isSelf ? '' : waLink(m);
  return url ? html`<a class="btn btn-sm btn-wa" href="${url}" target="_blank" rel="noopener noreferrer" title="Message ${m.fullName} on WhatsApp">${icon('chat')} ${label}<span class="sr">: message ${m.fullName}, opens WhatsApp</span></a>` : '';
}

/** In a form: a new number starts as not confirmed. */
export const linkWhatsApp = (form) => form.elements.whatsapp.addEventListener('input', () => { form.elements.whatsappStatus.value = ''; });

export function avatar(person, size = 'md') {
  const cls = `avatar avatar-${size}`;
  if (person.photo) return html`<img class="${cls}" src="${person.photo}" alt="" loading="lazy">`;
  const tone = [...person.fullName].reduce((n, c) => n + c.codePointAt(0), 0) % 4;
  return html`<span class="${cls} tone-${tone}" aria-hidden="true">${initials(person.fullName)}</span>`;
}

const profileHref = (id) => `profile.html?id=${encodeURIComponent(id)}`;

export function headline(v) {
  if (v.designation && v.company) return `${v.designation}, ${v.company}`;
  return v.designation || v.company || '';
}

/** Only a Main Admin receives such profiles. */
export const claimTag = (v) => (v.unclaimed ? html` <span class="tag">Not claimed yet</span>` : '');

const ROLE_CLASS = { [ROLE.MAIN]: 'main', [ROLE.MODERATOR]: 'mod', [ROLE.ADMIN_MEMBER]: 'adm', [ROLE.MEMBER]: 'mem' };
/** The role beside a name. In lists only administrators have one, so that they stand out. A profile page shows it for everyone. */
export const roleTag = (v, always = false) => (ROLE_CLASS[v.role] && (always || v.role !== ROLE.MEMBER) ? html` <span class="role role-${ROLE_CLASS[v.role]}">${v.role === ROLE.MEMBER ? '' : icon('shield')}${ROLE_LABEL[v.role]}</span>` : '');

export function memberCard(v) {
  const place = [v.city, v.country].filter(Boolean).join(', ');
  const chat = waButton(v);
  return html`<div class="member-cell ${chat ? 'has-chat' : ''}"><a class="card member-card" href="${profileHref(v.id)}">
    ${avatar(v, 'lg')}
    <span class="member-main">
      <strong class="member-name">${v.fullName}${roleTag(v)}${v.isSelf ? html` <span class="tag">You</span>` : ''}${claimTag(v)}</strong>
      ${headline(v) ? html`<span class="member-line">${headline(v)}</span>` : ''}
      <span class="member-meta">
        ${v.batchNumber ? html`<span>${batchLabel(v)}</span>` : ''}
        ${v.industry ? html`<span>${v.industry}</span>` : ''}
        ${place ? html`<span>${place}</span>` : ''}
      </span>
      ${!headline(v) && !v.batchNumber && !place && !v.industry ? html`<span class="muted small">Only the name is visible to you</span>` : ''}
    </span>
  </a>${chat}</div>`;
}

export function memberRow(v, extra = '') {
  return html`<li><a class="member-row" href="${profileHref(v.id)}">${avatar(v, 'sm')}
    <span class="grow"><strong>${v.fullName}</strong>${roleTag(v)}${headline(v) ? html`<span class="muted small block">${headline(v)}</span>` : ''}</span>
    ${extra ? html`<span class="muted small nowrap">${extra}</span>` : ''}</a></li>`;
}

export const statusBadge = (s) => html`<span class="badge badge-${s}">${STATUS_LABEL[s]}</span>`;

/** `whole` is for a page that shows nothing else, so the title is the page heading. */
export const empty = (title, text, action = '', whole = false) => html`<div class="empty">${icon('inbox')}${whole ? html`<h1 class="empty-title">${title}</h1>` : html`<h2>${title}</h2>`}<p>${text}</p>${action}</div>`;

export const lockedNotice = (label, what) => html`<div class="empty">${icon('lock')}
  <h2>Share your ${inline(label)} to open this</h2>
  <p>${what} opens once you have filled in and shared yours.</p>
  <a class="btn btn-primary" href="settings.html#visibility">Open visibility settings</a></div>`;

export const meter = (percent, label) => html`<div class="meter" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${label}"><span data-width="${percent}"></span></div>`;

/** Widths are set from script because the security policy keeps style attributes out of templates. */
export const applyWidths = (root = document) => $$('[data-width]', root).forEach((el) => { el.style.width = `${el.dataset.width}%`; });

export function pager({ page, pages, total }, noun = 'member') {
  if (pages <= 1) return html`<p class="muted small pager-note">${plural(total, noun)}</p>`;
  return html`<nav class="pager" aria-label="Pages">
    <button class="btn btn-sm" data-page="${page - 1}" ${page <= 1 ? html`disabled` : ''}>${icon('left')} Previous</button>
    <span class="muted small">Page ${page} of ${pages}, ${plural(total, noun)}</span>
    <button class="btn btn-sm" data-page="${page + 1}" ${page >= pages ? html`disabled` : ''}>Next ${icon('right')}</button></nav>`;
}

/* ---------- feedback ---------- */

export function toast(message, kind = 'ok') {
  let box = $('#toasts');
  if (!box) {
    box = Object.assign(document.createElement('div'), { id: 'toasts' });
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  if (kind === 'ok') $$('.toast-error', box).forEach((e) => e.remove()); // the problem is solved
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  render(el, html`${icon(kind === 'error' ? 'alert' : 'check')}<span>${message}</span>`);
  // An open dialog covers the page, so the message has to be placed inside it.
  ($$('dialog[open]').at(-1) || document.body).append(box);
  box.append(el);
  setTimeout(() => el.remove(), kind === 'error' ? 7000 : 4000);
}

/** Opens a dialog. `setup(dialog, close)` connects its contents. Resolves with the value given to close(). */
export function dialog({ title, body, wide = false, setup }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = `dialog${wide ? ' dialog-wide' : ''}`;
    d.setAttribute('aria-label', title);
    render(d, html`<header class="dialog-head"><h2>${title}</h2><button class="icon-btn" data-close aria-label="Close">${icon('close')}</button></header><div class="dialog-body">${body}</div>`);
    document.body.append(d);
    let result = null;
    const close = (v = null) => { result = v; d.close(); };
    on(d, 'click', '[data-close]', () => close());
    d.addEventListener('close', () => {
      const toasts = $('#toasts', d);
      if (toasts) document.body.append(toasts);
      d.remove();
      resolve(result);
    });
    d.showModal();
    setup?.(d, close);
    applyWidths(d);
  });
}

export const confirmBox = ({ title, text, action, danger = false, back = 'Cancel' }) => dialog({
  title,
  body: html`<p>${text}</p><div class="actions"><button class="btn" data-close>${back}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${action}</button></div>`,
  setup: (d, close) => $('[data-yes]', d).addEventListener('click', () => close(true)),
});

/* ---------- forms ---------- */

export function showErrors(form, details = {}) {
  $$('.field-error', form).forEach((e) => e.remove());
  $$('[aria-invalid]', form).forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
  let first = null;
  for (const [name, message] of Object.entries(details || {})) {
    const input = form.elements[name];
    if (!input?.closest) continue;
    const p = Object.assign(document.createElement('p'), { className: 'field-error', textContent: message, id: `err-${name}` });
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', p.id);
    (input.closest('.field') || input.parentElement).append(p);
    first ||= input;
  }
  first?.focus();
}

/** Runs an action with the button disabled, and shows any error in the form or as a message. */
export async function run(button, fn, form = null) {
  if (button) button.disabled = true;
  try {
    if (form) showErrors(form);
    return await fn();
  } catch (e) {
    if (e.code === 'unauthenticated') location.href = 'login.html';
    if (form && e.details) showErrors(form, e.details);
    if (!e.code) console.error(e);
    toast(e.message || 'Something went wrong. Try again.', 'error');
    return undefined;
  } finally {
    if (button) button.disabled = false;
  }
}

/** The server did not answer, which says nothing about the login or about what was asked for. */
export const noAnswer = (e) => ['offline', 'server', 'rate_limited'].includes(e.code);

/** Says in `box` that something could not be loaded. Resolves when the person presses "Try again". */
export function loadFailed(box, e) {
  if (e.code === 'unauthenticated') { location.href = 'login.html'; return new Promise(() => {}); }
  if (!e.code) console.error(e);
  const again = !!$('[data-retry]', box);
  render(box, html`<div class="load-failed" role="alert">${empty('This could not be loaded', e.code ? e.message : 'Something went wrong. Check your internet and try again.', html`<button class="btn btn-primary" data-retry>Try again</button>`, !$$('h1').some((h) => !box.contains(h)))}</div>`);
  const b = $('[data-retry]', box);
  if (again) b.focus();
  return new Promise((resolve) => { b.addEventListener('click', () => { b.disabled = true; b.textContent = 'Loading…'; resolve(); }); });
}

/** Loads what a page cannot do without. It waits until this works, so the page then carries on where it stopped. */
export async function load(box, fn) {
  for (;;) {
    try { return await fn(); } catch (e) { await loadFailed(box, e); }
  }
}

/** A click whose error nobody handles would otherwise do nothing at all. Errors of the browser itself have no text code. */
window.addEventListener('unhandledrejection', (e) => {
  if (typeof e.reason?.code !== 'string') return;
  e.preventDefault();
  run(null, () => { throw e.reason; });
});

export const onSubmit = (form, fn) => form.addEventListener('submit', (e) => {
  e.preventDefault();
  run(e.submitter, () => fn(Object.fromEntries(new FormData(form)), form), form);
});

export const options = (list, selected, blank) => html`${blank !== undefined ? html`<option value="">${blank}</option>` : ''}${list.map((o) => {
  const [value, label] = Array.isArray(o) ? o : [o, o];
  return html`<option value="${value}" ${String(value) === String(selected ?? '') ? html`selected` : ''}>${label}</option>`;
})}`;

/** One form control for a field in the catalogue. */
export function fieldInput(name, value, lists) {
  const f = FIELD[name], id = `f-${name}`;
  const label = html`<label for="${id}">${f.label}${f.required ? '' : f.optional ? html` <span class="muted">(optional)</span>` : ''}</label>`;
  const val = Array.isArray(value) ? value.join(', ') : value ?? '';
  if (f.type === 'textarea') return html`<div class="field field-wide">${label}<textarea id="${id}" name="${name}" rows="4" maxlength="${f.max}">${val}</textarea></div>`;
  if (f.type === 'program') return html`<div class="field">${label}<select id="${id}" name="${name}">${options(lists.shared.program, val, 'Not specified')}</select></div>`;
  const list = { select: f.options, batch: lists.batches?.map((b) => [b, batchLabel({ batchNumber: b, program: lists.batchInfo?.find((x) => x.number === b)?.program })]) }[f.type];
  if (list) return html`<div class="field">${label}<select id="${id}" name="${name}">${options(list, val, f.blank || 'Not specified')}</select></div>`;
  const type = { number: 'number', date: 'date', email: 'email', tel: 'tel', url: 'url' }[f.type] || 'text';
  return html`<div class="field ${f.type === 'tags' ? 'field-wide' : ''}">${label}
    <input id="${id}" name="${name}" type="${type}" value="${val}" ${f.max ? html`maxlength="${f.max}"` : ''} ${f.type === 'number' ? html`min="${f.min}" max="${f.maxValue}" step="${f.step}"` : ''} ${f.list ? html`data-suggest="${f.list}" ${f.type === 'tags' ? html`data-many` : ''} autocomplete="off"` : ''}>
    ${f.hint ? html`<p class="hint">${f.hint}</p>` : ''}</div>`;
}

/** A member may give only the year of birth. With a date, the year follows from it. */
export function linkBirth(form) {
  const { dob, birthYear } = form.elements;
  const sync = () => { if (dob.value) birthYear.value = dob.value.slice(0, 4); birthYear.readOnly = !!dob.value; };
  dob.addEventListener('input', sync);
  sync();
}

/** The value of the "+ Add new…" choice. ui/lists.js does the rest. */
export const ADD = '__add__';
export const addableOptions = (list, selected, blank) => html`<option value="">${blank}</option><option value="${ADD}">+ Add new…</option>${options(list, selected)}`;

/** The same with headings. `groups` comes from core/choices.js. */
export const groupedOptions = (groups, selected, blank) => html`${addableOptions([], '', blank)}${groups.map((g) => html`<optgroup label="${g.label}">${options(g.names, selected)}</optgroup>`)}`;

/** A menu of a shared list inside a form. */
export const listSelect = (kind, label, value, lists, attrs) => html`<select ${attrs} data-list="${kind}" data-label="${label}" data-last="${value ?? ''}">${addableOptions(lists.shared[kind], value, 'Not specified')}</select>`;

export { displayValue };
