/** Managing batches, companies and the shared lists. */
import { api } from '../../api.js';
import { batchName, fmtDate, lower, plural } from '../../core/format.js';
import { $, debounce, html, on, render } from '../../core/html.js';
import { confirmBox, dialog, empty, onSubmit, options, run, toast } from '../../ui/components.js';
import { batchProgram } from '../../ui/batch.js';
import { icon } from '../../ui/icons.js';
import { askNewOption } from '../../ui/lists.js';

const input = (name, label, value = '', type = 'text') => html`<div class="field"><label for="d-${name}">${label}</label><input id="d-${name}" name="${name}" type="${type}" value="${value}"></div>`;
const buttons = (label) => html`<div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">${label}</button></div>`;

/** Adds a batch, or fills in the information of one. Resolves to true when it was saved. */
export const batchForm = (programs, b = {}) => dialog({
  title: b.id ? `Information for batch ${b.number}` : 'Add batch',
  body: html`<form novalidate><p class="muted">${b.id ? 'The batch number is fixed. What you save here applies to everyone in this batch, and is filled in for anyone who chooses it later.' : 'The number cannot be changed later.'} Leave out what you do not know yet.</p>
    <div class="form-grid">${b.id ? html`<div class="field"><label for="d-number">Batch number</label><input id="d-number" value="${b.number}" disabled></div>` : input('number', 'Batch number or code')}<div class="field"><label for="d-program">Program</label><select id="d-program" name="program">${options(programs, batchProgram(b), 'Not set')}</select></div>
    ${input('session', 'Academic session', b.session)}${input('startDate', 'Course starting date', b.startDate, 'date')}${input('completionDate', 'Course completion date', b.completionDate, 'date')}${input('closingDate', 'Closing ceremony date', b.closingDate, 'date')}</div>${buttons('Save batch')}</form>`,
  setup: (d, close) => onSubmit($('form', d), async (v) => { const r = await api.admin.saveBatch(b.id || null, v); close(true); toast(r.members ? `Batch saved for ${plural(r.members, 'member')}.` : 'Batch saved.'); }),
});
/** True while the administrator still has something to fill in. */
export const isIncomplete = (b) => ['program', 'session', 'startDate', 'completionDate', 'closingDate'].some((f) => !(f === 'program' ? batchProgram(b) : b[f]));

export async function batchesTab(el) {
  let data;
  const draw = async () => {
    data = await api.admin.listBatches();
    render(el, html`<div class="split"><p class="muted">Members take their session and dates from the batch, and its program until they choose their own.</p><button class="btn btn-primary" data-new>${icon('plus')} Add batch</button></div>
      <div class="card table-scroll"><table class="stack"><thead><tr><th>Program</th><th>Batch</th><th>Session</th><th>Started</th><th>Completed</th><th>Closing ceremony</th><th>Records</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${data.batches.map((b) => html`<tr><td data-label="Program">${batchProgram(b) || 'Not set'}</td><td data-label="Batch"><strong>${batchName(b.number)}</strong></td><td data-label="Session">${b.session || 'Not set'}</td><td data-label="Started">${fmtDate(b.startDate) || 'Not set'}</td><td data-label="Completed">${fmtDate(b.completionDate) || 'Not set'}</td><td data-label="Closing ceremony">${fmtDate(b.closingDate) || 'Not set'}</td><td data-label="Records">${b.count}</td>
        <td class="row-actions"><button class="btn btn-sm" data-edit="${b.id}">Edit</button>${b.count ? '' : html`<button class="btn btn-sm btn-danger-text" data-delete="${b.id}">Delete</button>`}</td></tr>`)}</tbody></table></div>`);
  };
  const form = (b) => batchForm(data.programs, b).then((ok) => ok && draw());
  on(el, 'click', '[data-new]', () => form());
  on(el, 'click', '[data-edit]', (e, b) => form(data.batches.find((x) => x.id === b.dataset.edit)));
  on(el, 'click', '[data-delete]', async (e, b) => {
    if (await confirmBox({ title: 'Delete this batch?', text: 'It has no members, so no profile changes.', action: 'Delete', danger: true })) run(b, async () => { await api.admin.deleteBatch(b.dataset.delete); toast('Batch deleted.'); await draw(); });
  });
  await draw();
}

const KINDS = [['industry', 'Industry'], ['designation', 'Designation'], ['department', 'Department'], ['city', 'City'], ['country', 'Country'], ['degree', 'Degree'], ['institute', 'Institute'], ['subject', 'Subject'], ['group', 'Group'], ['board', 'Education board'], ['skill', 'Skill'], ['office', 'Office location']];

/** Members add entries themselves. This is where an administrator tidies them up. */
export async function listsTab(el) {
  let kind = KINDS[0][0], list, q = '';
  render(el, html`<div class="card toolbar"><div class="filter-grid grow"><div class="field"><label for="l-kind">List</label><select id="l-kind">${options(KINDS, kind)}</select></div>
      <div class="field"><label for="l-q">Find an entry</label><input id="l-q" type="search"></div></div><div class="actions"><button class="btn btn-primary" data-new>${icon('plus')} Add entry</button></div></div>
    <p class="muted small">Members can add entries, and everyone sees them at once. To merge two spellings, rename one so that it matches the other, or open <a href="#names">Similar names</a>. Companies have their own tab.</p><div id="l-list"></div>`);
  const draw = () => {
    const found = list.filter((x) => lower(x.name).includes(lower(q)));
    render($('#l-list', el), found.length ? html`<div class="card table-scroll"><table class="stack"><thead><tr><th>Entry</th><th>Times used</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${found.map((x) => html`<tr><td data-label="Entry"><strong>${x.name}</strong></td><td data-label="Times used">${x.uses}</td>
      <td class="row-actions">${x.fixed ? html`<span class="muted small">Needed by the import</span>` : html`<button class="btn btn-sm" data-edit="${x.name}">Rename</button>${x.uses ? '' : html`<button class="btn btn-sm btn-danger-text" data-delete="${x.name}">Delete</button>`}`}</td></tr>`)}</tbody></table></div><p class="muted small">${plural(found.length, 'entry', 'entries')}</p>` : empty('Nothing found', 'Try a shorter search, or add an entry.'));
  };
  const reload = async () => { list = await api.admin.listEntries(kind); draw(); };
  $('#l-kind', el).addEventListener('change', (e) => { kind = e.target.value; run(null, reload); });
  $('#l-q', el).addEventListener('input', debounce((e) => { q = e.target.value; draw(); }, 120));
  on(el, 'click', '[data-new]', async () => {
    const entry = KINDS.find(([k]) => k === kind);
    if (await askNewOption(entry[1].toLowerCase(), [entry])) await reload();
  });
  on(el, 'click', '[data-edit]', async (e, b) => {
    const from = b.dataset.edit;
    const done = await dialog({
      title: 'Rename entry',
      body: html`<form novalidate>${input('name', 'Name', from)}<p class="hint">Every profile that uses it changes too.</p>${buttons('Save')}</form>`,
      setup: (d, close) => onSubmit($('form', d), async ({ name }) => {
        const twin = list.find((x) => x.name !== from && lower(x.name) === lower(name));
        if (twin && !(await confirmBox({ title: 'Merge these entries?', text: `Everyone with ${from} gets ${twin.name}. You can undo it under Similar names.`, action: 'Merge' }))) return;
        const r = await api.admin.renameEntry(kind, from, name);
        close(true);
        toast(r.merged ? `Merged into “${r.name}”.` : 'Entry renamed.');
      }),
    });
    if (done) await reload();
  });
  on(el, 'click', '[data-delete]', async (e, b) => {
    if (await confirmBox({ title: `Delete “${b.dataset.delete}”?`, text: 'No profile uses it.', action: 'Delete', danger: true })) run(b, async () => { await api.admin.deleteEntry(kind, b.dataset.delete); toast('Entry deleted.'); await reload(); });
  });
  await reload();
}

export async function companiesTab(el) {
  let data, q = '';
  render(el, html`<div class="split"><div class="field finder"><label class="sr" for="co-q">Find a company</label><input id="co-q" type="search" placeholder="Find a company"></div><button class="btn btn-primary" data-new>${icon('plus')} Add company</button></div>
    <p class="muted small">To merge two spellings, rename one so that it matches the other, or open <a href="#names">Similar names</a>.</p><div id="co-list"></div>`);
  const draw = () => {
    const list = data.companies.filter((c) => lower(c.name).includes(lower(q)));
    render($('#co-list', el), list.length ? html`<div class="card table-scroll"><table class="stack"><thead><tr><th>Company</th><th>Industry</th><th>Current</th><th>Previous</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${list.map((c) => html`<tr><td data-label="Company"><strong>${c.name}</strong></td><td data-label="Industry">${c.industry || 'Not set'}</td><td data-label="Current">${c.current}</td><td data-label="Previous">${c.previous}</td>
      <td class="row-actions"><button class="btn btn-sm" data-edit="${c.id}">Edit</button>${c.current + c.previous ? '' : html`<button class="btn btn-sm btn-danger-text" data-delete="${c.id}">Delete</button>`}</td></tr>`)}</tbody></table></div><p class="muted small">${plural(list.length, 'company', 'companies')}</p>` : empty('No company found', 'Try a shorter search.'));
  };
  const reload = async () => { data = await api.admin.listCompanies(); draw(); };
  const form = (c = {}) => dialog({
    title: c.id ? 'Edit company' : 'Add company',
    body: html`<form novalidate>${input('name', 'Company name', c.name)}<div class="field"><label for="d-industry">Industry</label><select id="d-industry" name="industry">${options(data.industries, c.industry, 'Not set')}</select></div>${buttons('Save company')}</form>`,
    setup: (d, close) => onSubmit($('form', d), async (v) => {
      const twin = c.id && data.companies.find((x) => x.id !== c.id && lower(x.name) === lower(v.name));
      if (twin && !(await confirmBox({ title: 'Merge these companies?', text: `Members of ${c.name} move to ${twin.name}. You can undo it under Similar names.`, action: 'Merge' }))) return;
      const r = await api.admin.saveCompany(c.id || null, v);
      close(true);
      toast(r.merged ? 'Companies merged.' : 'Company saved.');
    }),
  }).then((ok) => ok && reload());
  $('#co-q', el).addEventListener('input', debounce((e) => { q = e.target.value; draw(); }, 120));
  on(el, 'click', '[data-new]', () => form());
  on(el, 'click', '[data-edit]', (e, b) => form(data.companies.find((x) => x.id === b.dataset.edit)));
  on(el, 'click', '[data-delete]', async (e, b) => {
    if (await confirmBox({ title: 'Delete this company?', text: 'No member lists it.', action: 'Delete', danger: true })) run(b, async () => { await api.admin.deleteCompany(b.dataset.delete); toast('Company deleted.'); await reload(); });
  });
  await reload();
}
