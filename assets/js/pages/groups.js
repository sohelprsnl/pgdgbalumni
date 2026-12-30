/** One module for the batch, company, industry and career pages of the directory. */
import { api } from '../api.js';
import { $, $$, debounce, html, on, render } from '../core/html.js';
import { FIELD } from '../core/fields.js';
import { batchLabel, fold, plural } from '../core/format.js';
import { telHref } from '../core/format.js';
import { avatar, claimTag, empty, headline, load, lockedNotice, roleTag, waButton } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { directoryTabs, mountShell, pageHead } from '../ui/shell.js';

const KINDS = {
  batch: { title: 'Batches', text: 'Open a batch to see who studied in it.', what: 'The list of batches', needs: 'Batch', link: (g) => `batch=${g.name}`, find: 'Find a batch, session, SEIP or SICIP' },
  company: { title: 'Companies', text: 'Where members work now.', what: 'The list of companies', needs: 'Current company', link: (g) => `company=${encodeURIComponent(g.name)}`, find: 'Find a company' },
  industry: { title: 'Industries', text: 'Members by the industry they work in.', what: 'The list of industries', needs: 'Industry', link: (g) => `industry=${encodeURIComponent(g.name)}`, find: 'Find an industry' },
  career: { title: 'Career stages', text: 'Grouped by the experience members entered in their profiles.', what: 'This page', needs: 'Total experience', link: (g) => `career=${encodeURIComponent(g.name)}`, find: 'Find a career stage' },
};
const CONTACT = ['officialEmail', 'personalEmail', 'mobile', 'officePhone'];
const SHOW = 50, STEP = 30;

const kind = document.body.dataset.kind, k = KINDS[kind];
const shell = await mountShell({ active: 'directory', title: k.title });
if (shell) {
  const { main } = shell;
  const { groups, locked } = await load(main, () => api.members.groups(kind));
  const label = (g) => (kind === 'batch' ? batchLabel({ batchNumber: g.name, program: g.program }) : g.name);
  const letter = (g) => (/^[a-z]/i.exec(g.name)?.[0].toUpperCase() || '#');
  const contactLine = (m) => CONTACT.filter((f) => m[f]).map((f) => html`<a href="${FIELD[f].type === 'email' ? `mailto:${m[f]}` : telHref(m[f])}">${m[f]}</a>`);
  const row = (m) => html`<li class="group-member">${avatar(m, 'sm')}<span class="grow"><a href="profile.html?id=${encodeURIComponent(m.id)}"><strong>${m.fullName}</strong></a>${roleTag(m)}${claimTag(m)}
    <span class="muted small block">${kind === 'company' ? m.designation || '' : headline(m)}</span></span><span class="contacts small">${contactLine(m)}${waButton(m)}</span></li>`;
  const byLetter = kind === 'company' && groups.length > STEP, letters = byLetter ? [...new Set(groups.map(letter))].sort() : [];

  render(main, html`${pageHead(k.title, k.text)}${directoryTabs(kind)}${locked ? lockedNotice(k.needs, k.what) : html`
    <div class="field finder"><label class="sr" for="find">${k.find}</label><input id="find" type="search" placeholder="${k.find}"></div>
    ${byLetter ? html`<div class="chips letters" role="group" aria-label="First letter"><button class="chip" data-letter="" aria-pressed="true">Largest first</button>${letters.map((l) => html`<button class="chip" data-letter="${l}" aria-pressed="false" aria-label="${l === '#' ? 'Other first characters' : `Companies with ${l}`}">${l}</button>`)}</div>` : ''}
    <p class="muted small" id="shown" role="status"></p><div id="groups"></div><p id="more"></p>`}`);

  $('.tabs [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' }); // on a phone the last tabs are out of view

  if (!locked) {
    const wanted = new URLSearchParams(location.search).get('open');
    const isOpen = (g) => wanted !== null && fold(wanted) === fold(g.name);
    let q = '', first = '', limit = Math.max(STEP, groups.findIndex(isOpen) + 1);
    const draw = () => {
      let list = groups.filter((g) => (!first || letter(g) === first) && fold(`${label(g)} ${g.name} ${g.session || ''} ${g.program || ''}`).includes(fold(q)));
      if (first) list = list.sort((a, b) => a.name.localeCompare(b.name, 'en'));
      $('#shown').textContent = list.length > limit ? `Showing ${limit} of ${list.length}` : '';
      render($('#groups'), list.length ? list.slice(0, limit).map((g) => html`<details class="card group" ${isOpen(g) ? html`open` : ''}>
        <summary><span class="grow"><strong>${label(g)}</strong>${g.session ? html`<span class="muted small block">Session ${g.session}</span>` : ''}</span>
          <span class="muted small nowrap">${plural(g.members.length, 'member')}</span>${icon('right', 'chevron')}</summary>
        ${g.members.length ? html`<ul class="list">${g.members.slice(0, SHOW).map(row)}</ul><p><a href="directory.html?${k.link(g)}">${g.members.length > SHOW ? `See all ${g.members.length} in the directory` : 'Open in the directory with filters'}</a></p>` : html`<p class="muted">You cannot see any members here yet.</p>`}
      </details>`) : empty('Nothing found', 'Try a shorter search.'));
      render($('#more'), list.length > limit ? html`<button class="btn" data-more>Show ${Math.min(STEP, list.length - limit)} more</button>` : '');
    };
    draw();
    $$('details[open]')[0]?.scrollIntoView({ block: 'center' });
    $('#find').addEventListener('input', debounce((e) => { q = e.target.value; limit = STEP; draw(); }, 120));
    on(main, 'click', '[data-letter]', (e, b) => { first = b.dataset.letter; limit = STEP; $$('[data-letter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
    on(main, 'click', '[data-more]', () => { const at = limit; limit += STEP; draw(); $$('#groups summary')[at]?.focus(); });
  }
}
