import { api } from '../api.js';
import { ROLE } from '../config.js';
import { $, $$, debounce, html, on, render } from '../core/html.js';
import { downloadCsv } from '../core/csv.js';
import { departmentGroups, designationGroups } from '../core/choices.js';
import { batchLabel, plural } from '../core/format.js';
import { ADD, addableOptions, confirmBox, empty, groupedOptions, load, memberCard, options, pager, run, toast } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { enableFilterAdd } from '../ui/lists.js';
import { directoryTabs, mountShell, pageHead, takeSearch } from '../ui/shell.js';

const KEYS = ['q', 'program', 'batch', 'company', 'designation', 'industry', 'department', 'location', 'level', 'career', 'completion', 'sort'];
/** The category a filter depends on. Without it, the filter would always come back empty. */
const NEEDS = { program: 'batch', batch: 'batch', company: 'company', designation: 'designation', department: 'department', industry: 'industry', location: 'location', level: 'experience' };

/** Filters whose list every member can extend. */
const ADDABLE = {
  company: [['company', 'Company']], designation: [['designation', 'Designation']],
  department: [['department', 'Department']],
  industry: [['industry', 'Industry']], location: [['city', 'City'], ['country', 'Country']],
};

const shell = await mountShell({ active: 'directory', title: 'Directory' });
if (shell) {
  const { main } = shell;
  const params = new URLSearchParams(location.search);
  const filters = Object.fromEntries(KEYS.map((k) => [k, params.get(k) || '']));
  filters.q = takeSearch() || history.state?.q || filters.q; // a new search, then a reload or the back button, then an old link
  let page = Number(params.get('page')) || 1;
  const [opt, first] = await load(main, () => Promise.all([api.members.filterOptions(), api.members.directory()]));
  const isLocked = (k) => first.locked.includes(NEEDS[k]);
  const lists = { shared: { department: opt.departments, designation: opt.designations }, departmentIndustries: opt.departmentIndustries };
  const grouped = { designation: () => groupedOptions(designationGroups(lists), filters.designation, 'All designations'), department: () => groupedOptions(departmentGroups(lists, filters.industry), filters.department, 'All departments') };
  const select = (name, label, list, blank) => html`<div class="field"><label for="x-${name}">${label}</label><select id="x-${name}" name="${name}" ${isLocked(name) ? html`disabled` : ''}>${isLocked(name) ? options(list, filters[name], 'Share yours to use this') : grouped[name] ? grouped[name]() : ADDABLE[name] ? addableOptions(list, filters[name], blank) : options(list, filters[name], blank)}</select></div>`;

  render(main, html`${pageHead('Directory', shell.me.role === ROLE.MAIN ? 'As Main Admin you see everyone. Other members see claimed profiles only.' : 'You see a detail on another profile only if you share the same detail on yours.', first.canExport ? html`<button class="btn" data-export>${icon('download')} Export results</button>` : '')}${directoryTabs('people')}
    <form class="card filters">
      <div class="filter-top"><div class="field grow"><label for="x-q">Search</label><input id="x-q" name="q" type="search" value="${filters.q}" placeholder="Name, company, batch or skill" autocomplete="off"></div>
      <button type="button" class="btn" data-toggle aria-expanded="false" aria-controls="more-filters">${icon('filter')} Filters <span data-count></span></button></div>
      <div id="more-filters" class="filter-grid" hidden>
        ${select('program', 'Program', opt.programs, 'All programs')}
        ${select('batch', 'Batch', opt.batches.map((b) => [b, batchLabel({ batchNumber: b })]), 'All batches')}
        ${select('company', 'Company', opt.companies, 'All companies')}
        ${select('designation', 'Designation', opt.designations)}
        ${select('industry', 'Industry', opt.industries, 'All industries')}
        ${select('department', 'Department', opt.departments)}
        ${select('location', 'Location', opt.locations, 'All locations')}
        ${select('level', 'Experience', [['fresher', 'Fresher'], ['experienced', 'Experienced']], 'Any')}
        ${select('career', 'Career stage', opt.careers, 'Any')}
        ${select('completion', 'Profile status', [['complete', 'Mostly complete (80% or more)'], ['partial', 'Still incomplete']], 'Any')}
        ${select('sort', 'Sort by', [['name', 'Name'], ['company', 'Company'], ['batch', 'Batch'], ['designation', 'Designation']])}
        <button type="button" class="btn" data-clear>Clear filters</button>
      </div>
    </form><div id="results" aria-live="polite"></div>`);

  const form = $('form.filters', main), results = $('#results', main);
  const active = () => KEYS.filter((k) => !['q', 'sort'].includes(k) && filters[k]).length;

  const update = async () => {
    const r = await api.members.directory({ filters, page });
    page = r.page;
    const q = new URLSearchParams(KEYS.filter((k) => k !== 'q' && filters[k]).map((k) => [k, filters[k]]));
    if (page > 1) q.set('page', page);
    history.replaceState({ q: filters.q }, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
    $('[data-count]', main).textContent = active() ? `(${active()})` : '';
    render(results, r.total ? html`<p class="muted small">${plural(r.total, 'member')} found</p><div class="cards">${r.items.map(memberCard)}</div>${r.pages > 1 ? pager(r) : ''}`
      : html`${empty('No members match', 'Try fewer words or filters. The search leaves out details that a member hides, and details you do not share yourself.', html`<button class="btn" data-clear>Clear search and filters</button>`)}`);
  };
  const toggle = (open) => { $('#more-filters').hidden = !open; $('[data-toggle]').setAttribute('aria-expanded', String(open)); };
  const refresh = debounce(() => run(null, update), 180);
  const sortDepartments = () => { if (!isLocked('department')) render(form.elements.department, grouped.department()); }; // those of the industry first

  form.addEventListener('submit', (e) => e.preventDefault());
  enableFilterAdd(form, ADDABLE, filters, () => { sortDepartments(); page = 1; refresh(); });
  form.addEventListener('input', (e) => { if (e.target.value === ADD) return; filters[e.target.name] = e.target.value; if (e.target.name === 'industry') sortDepartments(); page = 1; refresh(); });
  $('[data-toggle]').addEventListener('click', (e) => toggle(e.currentTarget.getAttribute('aria-expanded') !== 'true'));
  on(main, 'click', '[data-clear]', () => {
    KEYS.forEach((k) => { filters[k] = ''; });
    $$('input, select', form).forEach((el) => { if (el.tagName === 'SELECT') el.selectedIndex = 0; else el.value = ''; });
    sortDepartments();
    page = 1;
    refresh();
  });
  on(results, 'click', '[data-page]', async (e, b) => { page = Number(b.dataset.page); await run(b, update); window.scrollTo({ top: 0 }); });
  $('[data-export]')?.addEventListener('click', async (e) => {
    const ok = await confirmBox({ title: 'Export these results?', text: 'The file holds only what you can already see. Emails, phone numbers and other sensitive details are left out, and the export is recorded.', action: 'Download CSV' });
    if (ok) run(e.target, async () => { const r = await api.members.exportDirectory(filters); downloadCsv('pgd-gb-directory.csv', r.csv); toast(`Exported ${plural(r.count, 'member')}.`); });
  });
  toggle(active() > 0);
  await load(results, update);
}
