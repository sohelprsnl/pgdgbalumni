/** Adding an entry to a shared list, from a filter or from a form. */
import { api } from '../api.js';
import { $, $$, html, on, render } from '../core/html.js';
import { ADD, dialog, onSubmit, options, run, toast } from './components.js';
import { mountSuggest } from './suggest.js';

/** Puts a new entry in its alphabetical place, below "All" and "+ Add new…". */
function insertOption(select, value) {
  const list = [...select.options], group = $('optgroup', select);
  if (list.some((o) => o.value === value)) return;
  if (group) { group.before(new Option(value, value)); return; }
  select.insertBefore(new Option(value, value), list.slice(2).find((o) => o.value.localeCompare(value, 'en') > 0) || null);
}


/**
 * Opens the dialog. `kinds` is [[kind, label], …]; with several, the person chooses one.
 * Resolves to { kind, value, added } or null.
 */
export async function askNewOption(title, kinds, typed = '') {
  const lists = await api.members.formOptions();
  return dialog({
    title: `Add ${title}`,
    body: html`<form novalidate>${kinds.length > 1 ? html`<div class="field"><label for="n-kind">Type</label><select id="n-kind" name="kind">${options(kinds)}</select></div>` : ''}
      <div class="field"><label for="n-value">Name</label><input id="n-value" name="value" value="${typed}" maxlength="100" autocomplete="off" data-suggest="${kinds[0][0]}"><p class="hint">Every member can choose it as soon as you add it.</p></div>
      <div data-similar></div>
      <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Add to the list</button></div></form>`,
    setup: (d, close) => {
      const form = $('form', d), kindOf = () => form.elements.kind?.value || kinds[0][0];
      const finish = (kind, r) => {
        close({ kind, ...r });
        toast(r.added ? `“${r.value}” is now in the list for everyone.` : `“${r.value}” is already in the list.`);
      };
      const submit = async (anyway) => {
        const kind = kindOf(), r = await api.members.addOption(kind, form.elements.value.value, anyway);
        if (!r.similar) { finish(kind, r); return; }
        render($('[data-similar]', d), html`<div class="demo-box"><strong>Something similar is in the list</strong><p>Use it if it means the same.</p>
          <div class="actions">${r.similar.map((s) => html`<button type="button" class="btn btn-sm" data-use="${s}">Use “${s}”</button>`)}<button type="button" class="btn btn-sm" data-anyway>Add mine anyway</button></div></div>`);
      };
      mountSuggest(form, lists);
      form.elements.kind?.addEventListener('change', (e) => { form.elements.value.dataset.suggest = e.target.value; });
      form.elements.value.addEventListener('input', () => render($('[data-similar]', d), ''));
      on(d, 'click', '[data-use]', (e, b) => finish(kindOf(), { value: b.dataset.use, added: false }));
      on(d, 'click', '[data-anyway]', (e, b) => run(b, () => submit(true), form));
      onSubmit(form, () => submit(false));
      form.elements.value.focus();
    },
  });
}

/** Makes "+ Add new…" work in every menu of a form that has data-list, and suggests names in its text fields. */
export function enableAdd(form, lists) {
  const LABEL = { position: 'position or role', institute: 'institute' };
  const { set } = mountSuggest(form, lists, async (input, typed) => {
    const kind = input.dataset.suggest, industry = form.elements[input.name.replace(/\w+$/, 'industry')]?.value;
    const r = await askNewOption(LABEL[kind] || kind, [[kind, kind]], typed);
    if (!r) return;
    if (!lists.shared[kind].includes(r.value)) lists.shared[kind].push(r.value);
    if (kind === 'department' && r.added && industry) (lists.departmentIndustries ||= {})[r.value] = [industry]; // the server learns it when the job is saved
    set(input, r.value);
    input.focus();
  });
  on(form, 'change', 'select[data-list]', async (e, select) => {
    if (select.value !== ADD) { select.dataset.last = select.value; return; }
    select.value = select.dataset.last;
    const kind = select.dataset.list, label = select.dataset.label, name = select.name;
    const r = await askNewOption(label.toLowerCase(), [[kind, label]]);
    if (!r) return;
    if (!lists.shared[kind].includes(r.value)) lists.shared[kind].push(r.value);
    $$(`select[data-list="${kind}"]`, form).forEach((s) => insertOption(s, r.value));
    const now = form.elements[name];
    now.value = r.value;
    now.dataset.last = r.value;
    now.focus();
    form.dispatchEvent(new Event('input'));
    now.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

/**
 * The same for a filter form. `kinds` maps a menu name to its [[kind, label], …].
 * A new entry has no members yet, so the filter only changes when the entry existed already.
 */
export function enableFilterAdd(form, kinds, filters, apply) {
  on(form, 'change', 'select', async (e, select) => {
    if (select.value !== ADD) return;
    select.value = filters[select.name];
    const entry = kinds[select.name];
    const r = await askNewOption(entry.map(([, label]) => label.toLowerCase()).join(' or '), entry);
    if (!r) return;
    insertOption(select, r.value);
    if (!r.added) { select.value = filters[select.name] = r.value; apply(); }
    select.focus();
  });
}
