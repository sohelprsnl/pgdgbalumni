import { api } from '../../api.js';
import { APP, ROLE_LABEL, STATUS_LABEL } from '../../config.js';
import { fileDate, saveFile } from '../../core/download.js';
import { ACHIEVEMENTS } from '../../core/extras.js';
import { FIELDS, SECTIONS, SECTION_TITLE } from '../../core/fields.js';
import { departmentGroups, designationGroups } from '../../core/choices.js';
import { AGE_GROUPS, batchLabel, batchName, displayValue, fmtDateTime, plural } from '../../core/format.js';
import { $, debounce, html, on, render } from '../../core/html.js';
import { WA, waStatus } from '../../core/whatsapp.js';
import { buildXlsx } from '../../core/xlsx.js';
import { ADD, addableOptions, avatar, confirmBox, dialog, empty, fieldInput, groupedOptions, linkBirth, linkWhatsApp, onSubmit, options, pager, run, statusBadge, toast, waButton } from '../../ui/components.js';
import { batchPanel, linkBatch } from '../../ui/batch.js';
import { collect, educationItem, extraList, extraPlaceholder, historyPlaceholder, jobItem, linkRows, mountHistory } from '../../ui/history.js';
import { icon } from '../../ui/icons.js';
import { enableAdd, enableFilterAdd } from '../../ui/lists.js';

const ALL_FILTERS = Object.keys(api.admin.filterLabels);
const PROFILE = [['complete', 'Mostly complete (80% or more)'], ['partial', 'Still incomplete']];
const WA_CHOICES = [['open', 'Not confirmed'], ['yes', WA.YES], ['no', WA.NO], ['none', 'No number']];

/** Chooses the columns and saves the Excel file. `used` is [[filter, value]] in words. */
const exportDialog = (total, filters, used) => dialog({
  title: 'Export to Excel',
  body: html`<form novalidate><p><strong>${plural(total, 'record')}</strong> ${used.length ? 'match your filters:' : 'will be exported. To export only some of them, set the filters above the list first.'}</p>
    ${used.length ? html`<ul class="tags">${used.map(([k, v]) => html`<li class="tag tag-blue">${k}: ${v}</li>`)}</ul>` : ''}
    <fieldset class="levels"><legend>Columns to include</legend>${SECTIONS.map((s) => html`<label class="check"><input type="checkbox" name="${s}" value="1" checked><span>${SECTION_TITLE[s]}</span></label>`)}</fieldset>
    <p class="small muted">Member ID, name and status are always included. The file holds private contact details, so store it safely. The export is recorded in the audit log.</p>
    <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">${icon('download')} Save Excel file</button></div></form>`,
  setup: (d, close) => onSubmit($('form', d), async (v) => {
    const r = await api.admin.exportMembers(filters, SECTIONS.filter((s) => v[s]));
    const about = [['Source', APP.name], ['Records', r.count], ['Exported on', fmtDateTime(r.at)], ['Exported by', r.by], ...(used.length ? used : [['Filters', 'None']])];
    saveFile(`pgd-gb-members-${fileDate()}.xlsx`, await buildXlsx([{ name: 'Members', columns: r.columns, rows: r.rows }, { name: 'About this export', columns: [{ label: 'Detail' }, { label: 'Value' }], rows: about }]));
    close(true);
    toast(`Exported ${plural(r.count, 'record')}.`);
  }),
});

/** Records whether a number is on WhatsApp. The person looks, the app does not ask WhatsApp. */
const checkWhatsApp = (m) => dialog({
  title: `WhatsApp number of ${m.fullName}`,
  body: html`<p>1. Open <a href="https://wa.me/${m.whatsapp.slice(1)}" target="_blank" rel="noopener noreferrer">${m.whatsapp} in WhatsApp</a>. WhatsApp tells you when a number has no account. You do not have to send anything.</p><p>2. Record what you saw.</p>
    <form novalidate><fieldset class="levels"><legend class="sr">Answer</legend>${[[WA.YES, WA.YES], [WA.NO, `${WA.NO}. The message button is hidden`], ['', 'Not confirmed']].map(([v, label]) => html`<label class="check"><input type="radio" name="status" value="${v}" ${m.whatsappStatus === v ? html`checked` : ''}><span>${label}</span></label>`)}</fieldset>
      <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
  setup: (d, close) => onSubmit($('form', d), async ({ status }) => { await api.admin.setWhatsApp(m.id, status); close(true); toast('WhatsApp answer saved.'); }),
});

/** The add and edit form. Resolves to true when something was saved. */
export async function memberForm(id) {
  const [m, lists] = await Promise.all([id ? api.admin.getMember(id) : {}, api.members.formOptions()]);
  return dialog({
    title: id ? `Edit ${m.fullName}` : 'Add member', wide: true,
    body: html`<form novalidate><p class="muted">${id ? `${m.memberNo}, ${STATUS_LABEL[m.status].toLowerCase()}` : 'The record starts as an unclaimed profile. The member then claims it with the email address you enter.'}</p>
      ${m.newBatch && !m.batchNumber ? html`<p class="notice">Typed at registration: ${batchName(m.newBatch)}. It is not in the list yet, and is added when the registration is approved under Requests.</p>` : ''}
      ${SECTIONS.map((s) => html`<h3>${SECTION_TITLE[s]}</h3>${{ Professional: historyPlaceholder('jobs'), Education: historyPlaceholder('education'), Achievements: ACHIEVEMENTS.map(extraPlaceholder) }[s] || ''}<div class="form-grid">${FIELDS.filter((f) => f.section === s && !f.fromBatch && !f.derived && f.type !== 'entries' && !['photo', 'jobs', 'education'].includes(f.name)).map((f) => fieldInput(f.name, f.name === 'program' ? m.ownProgram : m[f.name], lists))}${s === 'Academic' ? batchPanel() : ''}</div>${s === 'Contact' ? extraPlaceholder('links') : ''}`)}
      <div class="actions sticky-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">${id ? 'Save changes' : 'Add member'}</button></div></form>`,
    setup: (d, close) => {
      linkBatch($('form', d), lists.batchInfo);
      linkWhatsApp($('form', d));
      linkBirth($('form', d));
      mountHistory($('form', d), m, lists);
      enableAdd($('form', d), lists);
      onSubmit($('form', d), async (v) => { await api.admin.saveMember(id, collect(v)); close(true); toast(id ? 'Changes saved.' : 'Member added.'); });
    },
  });
}

/** The full record without any way to change it. */
async function viewMember(id, mayEdit) {
  const m = await api.admin.getMember(id);
  const text = (f) => (Array.isArray(m[f.name]) ? m[f.name].join(', ') : displayValue(f.name, m[f.name]));
  return dialog({
    title: m.fullName, wide: true,
    body: html`<p class="muted">${m.memberNo}, ${STATUS_LABEL[m.status].toLowerCase()}${m.role && m.role !== 'member' ? `, ${ROLE_LABEL[m.role]}` : ''}</p>${SECTIONS.map((s) => {
      const items = { Professional: (m.jobs || []).map(jobItem), Education: (m.education || []).map(educationItem) }[s] || [];
      const more = s === 'Achievements' ? ACHIEVEMENTS.map((k) => extraList(k, m[k])).filter(Boolean) : [], links = s === 'Contact' ? linkRows(m.links) : [];
      const rows = FIELDS.filter((f) => f.section === s && f.type !== 'entries' && (!f.derived || f.name === 'age') && !['photo', 'jobs', 'education', m.dob ? 'birthYear' : ''].includes(f.name)).map((f) => [f.label, text(f)]).filter(([, v]) => v);
      if (more.length) return html`${more}`;
      return items.length || rows.length || links.length ? html`<h3>${SECTION_TITLE[s]}</h3>${items.length ? html`<ul class="entries">${items}</ul>` : ''}${rows.length || links.length ? html`<dl class="facts">${rows.map(([label, v]) => html`<div><dt>${label}</dt><dd>${v}</dd></div>`)}${links}</dl>` : ''}` : '';
    })}<div class="actions">${waButton(m, 'Message on WhatsApp')}<button type="button" class="btn" data-close>Close</button></div>${mayEdit ? '' : html`<p class="small muted">Private details such as birth date, results and address are not shown at your level.</p>`}`,
  });
}

export async function membersTab(el, params, me) {
  const can = (p) => me.can.includes(p), ages = can('members');
  /** Nobody ends a protected account, and only a protected account ends another Main Admin. */
  const mayEnd = (m) => !m.isProtected && (me.isProtected || m.id === me.member.id || m.role !== 'super_admin');
  const FILTERS = ALL_FILTERS.filter((k) => k !== 'age' || ages);
  const filters = { ...Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || ''])), sort: '' };
  let page = 1;
  const lists = await api.members.formOptions();
  const status = Object.entries(STATUS_LABEL);
  render(el, html`<div class="card toolbar"><form class="filter-grid grow" novalidate>
      <div class="field"><label for="m-q">Search</label><input id="m-q" name="q" type="search" value="${filters.q}" placeholder="Name, ID, phone" title="Name, ID, roll, email, mobile or company"></div>
      <div class="field"><label for="m-status">Status</label><select id="m-status" name="status">${options(status, filters.status, 'All')}</select></div>
      <div class="field"><label for="m-program">Program</label><select id="m-program" name="program">${options(lists.shared.program, filters.program, 'All')}</select></div>
      <div class="field"><label for="m-batch">Batch</label><select id="m-batch" name="batch">${options(lists.batches.map((b) => [b, batchLabel({ batchNumber: b, program: lists.batchInfo.find((x) => x.number === b)?.program })]), filters.batch, 'All')}</select></div>
      <div class="field"><label for="m-company">Company</label><select id="m-company" name="company">${addableOptions(lists.shared.company, filters.company, 'All')}</select></div>
      <div class="field"><label for="m-designation">Designation</label><select id="m-designation" name="designation">${groupedOptions(designationGroups(lists), filters.designation, 'All')}</select></div>
      <div class="field"><label for="m-industry">Industry</label><select id="m-industry" name="industry">${addableOptions(lists.shared.industry, filters.industry, 'All')}</select></div>
      <div class="field"><label for="m-department">Department</label><select id="m-department" name="department">${groupedOptions(departmentGroups(lists, filters.industry), filters.department, 'All')}</select></div>
      <div class="field"><label for="m-location">City or country</label><select id="m-location" name="location">${options([...new Set([...lists.shared.city, ...lists.shared.country])], filters.location, 'All')}</select></div>
      <div class="field"><label for="m-completion">Profile</label><select id="m-completion" name="completion">${options(PROFILE, filters.completion, 'All')}</select></div>
      <div class="field"><label for="m-whatsapp">WhatsApp</label><select id="m-whatsapp" name="whatsapp">${options(WA_CHOICES, filters.whatsapp, 'All')}</select></div>
      ${ages ? html`<div class="field"><label for="m-age">Age</label><select id="m-age" name="age">${options(AGE_GROUPS.map(([k, label]) => [k, label]), filters.age, 'All')}</select></div>
      <div class="field"><label for="m-sort">Order</label><select id="m-sort" name="sort">${options([['youngest', 'Youngest first'], ['oldest', 'Oldest first']], '', 'Name')}</select></div>` : ''}</form>
      <div class="actions">${can('members') ? html`<button class="btn btn-primary" data-add>${icon('plus')} Add member</button>` : ''}${can('export') ? html`<button class="btn" data-export>${icon('download')} Export to Excel</button>` : ''}<button class="btn" data-clear hidden>Clear filters</button></div></div><div id="m-list"></div>`);

  let shown = [], total = 0;
  const form = $('form', el);
  const whatsApp = (m) => (m.whatsapp ? html`<span class="wa-line">${m.whatsapp !== m.mobile ? html`<span class="small">${m.whatsapp}</span>` : ''}${waButton(m)}${m.canEdit ? html`<button class="btn btn-sm" data-whatsapp="${m.id}" title="Record whether this number is on WhatsApp">${waStatus(m)}</button>` : html`<span class="tag">${waStatus(m)}</span>`}</span>` : '');
  const update = async () => {
    const r = await api.admin.listMembers(filters, page);
    shown = r.items;
    page = r.page;
    total = r.total;
    $('[data-clear]', el).hidden = !FILTERS.some((k) => filters[k]);
    render($('#m-list', el), r.total ? html`<div class="card table-scroll"><table class="stack"><thead><tr><th>Member</th><th>Batch</th>${ages ? html`<th>Age</th>` : ''}<th>Contact</th><th>Status</th><th>Profile</th><th><span class="sr">Actions</span></th></tr></thead><tbody>
      ${r.items.map((m) => html`<tr><td data-label="Member"><span class="who">${avatar(m, 'sm')}<span><strong>${m.fullName}</strong><span class="muted small block">${m.memberNo}${m.company ? `, ${m.company}` : ''}</span></span></span></td>
        <td data-label="Batch">${batchLabel(m) || (m.newBatch ? html`${m.newBatch} <span class="tag tag-blue">New batch</span>` : 'None')}</td>${ages ? html`<td data-label="Age">${m.age === '' ? html`<span class="muted small">Not given</span>` : m.age}</td>` : ''}<td data-label="Contact"><span class="small">${m.email || 'No email'}<br>${m.mobile || 'No mobile'}</span>${whatsApp(m)}</td>
        <td data-label="Status">${statusBadge(m.status)}${m.role && m.role !== 'member' ? html` <span class="tag tag-blue">${m.isOwner ? 'Owner, ' : m.isProtected ? 'Protected, ' : ''}${ROLE_LABEL[m.role]}</span>` : ''}</td><td data-label="Profile">${m.percent}%</td>
        <td class="row-actions wrap">${m.canCompare && can('source') ? html`<button class="btn btn-sm" data-compare="${m.id}">Compare</button>` : ''}${m.canEdit ? html`<button class="btn btn-sm" data-edit="${m.id}">Edit</button>` : html`<button class="btn btn-sm" data-view="${m.id}">View</button>`} ${can('members') ? html`<button class="btn btn-sm" data-cv="${m.id}" title="Print, PDF or Word">CV</button>` : ''}
          ${m.status === 'pending_approval' ? html`<a class="btn btn-sm" href="#requests">Check ID card</a>` : ''}
          ${m.canEdit && mayEnd(m) && ['verified', 'unclaimed'].includes(m.status) ? html`<button class="btn btn-sm" data-status="deactivated" data-id="${m.id}">Deactivate</button>` : ''}
          ${m.canEdit && ['deactivated', 'rejected'].includes(m.status) ? html`<button class="btn btn-sm" data-status="verified" data-id="${m.id}">Reactivate</button>` : ''}
          ${can('deleteMembers') && mayEnd(m) ? html`<button class="btn btn-sm btn-danger-text" data-delete="${m.id}" data-name="${m.fullName}">Delete</button>` : ''}</td></tr>`)}</tbody></table></div>${pager(r, 'record')}`
      : empty('No records match', 'Change the search or the filters.'));
  };
  const refresh = debounce(() => run(null, update), 180);
  form.addEventListener('submit', (e) => e.preventDefault());
  const sortDepartments = () => render(form.elements.department, groupedOptions(departmentGroups(lists, filters.industry), filters.department, 'All')); // those of the industry first
  enableFilterAdd(form, { company: [['company', 'Company']], designation: [['designation', 'Designation']], industry: [['industry', 'Industry']], department: [['department', 'Department']] }, filters, () => { sortDepartments(); page = 1; refresh(); });
  on(el, 'click', '[data-clear]', () => { for (const k of FILTERS) filters[k] = form.elements[k].value = ''; sortDepartments(); page = 1; run(null, update); });
  form.addEventListener('input', (e) => { if (e.target.value === ADD) return; filters[e.target.name] = e.target.value; if (e.target.name === 'industry') sortDepartments(); page = 1; refresh(); });
  on(el, 'click', '[data-page]', (e, b) => { page = Number(b.dataset.page); run(b, update); });
  on(el, 'click', '[data-add]', async () => { if (await memberForm(null)) update(); });
  on(el, 'click', '[data-edit]', (e, b) => run(b, async () => { if (await memberForm(b.dataset.edit)) await update(); }));
  on(el, 'click', '[data-whatsapp]', (e, b) => run(b, async () => { if (await checkWhatsApp(shown.find((m) => m.id === b.dataset.whatsapp))) await update(); }));
  on(el, 'click', '[data-view]', (e, b) => run(b, () => viewMember(b.dataset.view, can('members'))));
  on(el, 'click', '[data-cv]', (e, b) => run(b, () => import('./cv.js').then((s) => s.cvDialog(b.dataset.cv))));
  on(el, 'click', '[data-compare]', (e, b) => run(b, () => import('./source.js').then((s) => s.compareDialog(b.dataset.compare))));
  on(el, 'click', '[data-status]', async (e, b) => {
    const off = b.dataset.status === 'deactivated';
    if (off && !(await confirmBox({ title: 'Deactivate this member?', text: 'They can no longer log in or be found, and they lose any admin role. You can reactivate them later.', action: 'Deactivate', danger: true }))) return;
    run(b, async () => { const now = await api.admin.setStatus(b.dataset.id, b.dataset.status); toast(off ? 'Member deactivated.' : now === 'pending_approval' ? 'Registration opened again. You find it under Requests. Without an ID card photo there, the person logs in and sends a new one.' : 'Member is active again.'); await update(); });
  });
  on(el, 'click', '[data-delete]', async (e, b) => {
    if (!(await confirmBox({ title: `Delete ${b.dataset.name}?`, text: 'This removes the profile and login permanently. To keep the record, deactivate it instead.', action: 'Delete permanently', danger: true }))) return;
    run(b, async () => { await api.admin.deleteMember(b.dataset.delete); toast('Member deleted.'); await update(); });
  });
  const inWords = (k) => (form.elements[k].tagName === 'SELECT' ? form.elements[k].selectedOptions[0].textContent : filters[k]);
  on(el, 'click', '[data-export]', (e, b) => run(b, async () => {
    await update(); // the last letters typed in the search count as well
    if (!total) { toast('No records match, so there is nothing to export.', 'error'); return; }
    await exportDialog(total, { ...filters }, FILTERS.filter((k) => filters[k]).map((k) => [api.admin.filterLabels[k], inWords(k)]));
  }));
  await update();
}
