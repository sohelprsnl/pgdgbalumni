import { api } from '../../api.js';
import { $, html, render } from '../../core/html.js';
import { ADMIN_LEVELS, ROLE_GUIDE, ROLE_LABEL } from '../../config.js';
import { barChart, columnChart, lineChart } from '../../ui/charts.js';
import { icon } from '../../ui/icons.js';

/** The short guide for everyone with an admin level. The reader's own level is open. */
const guide = (mine) => html`<section class="card"><h2>Who does what</h2>
  <div class="guide">${ADMIN_LEVELS.map((level) => html`<details ${level === mine ? html`open class="mine"` : ''}><summary><strong>${ROLE_LABEL[level]}</strong>${level === mine ? html` <span class="muted small">(you)</span>` : ''}<span class="block small muted">${ROLE_GUIDE[level].job}</span></summary>
    <ul>${ROLE_GUIDE[level].does.map((t) => html`<li>${icon('check')}<span>${t}</span></li>`)}</ul><p class="small muted">${ROLE_GUIDE[level].note}</p></details>`)}</div>
  <p class="small muted">For every level: use contact details only for alumni work, and do not pass them on. Not sure about a decision? Ask a Main Admin first.</p></section>`;

/** The permission behind each linked tab. A tile without access shows its number only. */
const NEEDS = { '#photos': 'gallery', '#reports': 'reports', '#roles': 'roles', '#batches': 'batches', '#companies': 'lists', '#names': 'lists', '#duplicates': 'duplicates' };

export async function overview(el, params, me) {
  const s = await api.admin.stats();
  const tile = (label, value, href, note = '') => {
    const inner = html`<span class="muted">${label}</span><strong>${value}</strong>${note ? html`<span class="small">${note}</span>` : ''}`;
    return !NEEDS[href] || me.can.includes(NEEDS[href]) ? html`<a class="card stat" href="${href}">${inner}</a>` : html`<div class="card stat">${inner}</div>`;
  };
  render(el, html`
    ${s.rolesToConfirm ? html`<p class="notice"><strong>${s.rolesToConfirm === 1 ? 'One new administrator waits' : `${s.rolesToConfirm} new administrators wait`} for your confirmation.</strong> <a href="#roles">Open Roles</a></p>` : ''}
    <div class="grid-tiles">
      ${tile('Total alumni', s.total, '#members')}
      ${tile('Registered members', s.registered, '#roles', 'Have a login')}
      ${tile('Verified members', s.verified, '#members?status=verified')}
      ${tile('Unclaimed profiles', s.unclaimed, '#members?status=unclaimed')}
      ${tile('Pending registrations', s.pending, '#requests')}
      ${tile('Active members', s.active, '#members?status=verified', 'Logged in within 30 days')}
      ${tile('Batches', s.batches, '#batches')}
      ${tile('Companies', s.companies, '#companies', 'Current employers')}
      ${tile('Open requests', s.openRequests, '#requests')}
      ${me.can.includes('gallery') ? tile('Photo requests', s.openPhotos, '#photos', 'Waiting for a check') : ''}
      ${me.can.includes('reports') ? tile('Open reports', s.openReports, '#reports', 'Sent by members') : ''}
      ${tile('Possible duplicates', s.duplicates, '#duplicates')}
      ${me.can.includes('lists') ? tile('Similar names', s.similarNames, '#names', 'Same company or job?') : ''}
    </div>
    ${guide(me.role)}
    <div class="grid-2">
      <section class="card"><h2>Alumni by batch</h2><p class="muted small">Select a bar to list the members.</p><div id="c-batch"></div></section>
      <section class="card"><h2>Alumni by industry</h2><p class="muted small">Members who stated an industry.</p><div id="c-industry"></div></section>
      ${s.byAge ? html`<section class="card"><h2>Alumni by age</h2><p class="muted small">Worked out from the date of birth or the birth year, where someone has added it.</p><div id="c-age"></div></section>` : ''}
      <section class="card"><h2>Alumni by company</h2><p class="muted small">Ten largest current employers.</p><div id="c-company"></div></section>
      <section class="card"><h2>Profile completion</h2><p class="muted small">Number of profiles at each level. The average is ${s.averageCompletion}%.</p><div id="c-completion"></div></section>
      <section class="card span-2"><h2>Registration growth</h2><p class="muted small">Total verified members over the last 12 months.</p><div id="c-growth"></div></section>
    </div>`);
  barChart($('#c-batch', el), s.byBatch, { href: (r) => `#members?batch=${r.key}` });
  barChart($('#c-industry', el), s.byIndustry, { href: (r) => `#members?industry=${encodeURIComponent(r.label)}` });
  if (s.byAge) barChart($('#c-age', el), s.byAge, { href: (r) => `#members?age=${r.key}` });
  barChart($('#c-company', el), s.byCompany, { href: (r) => `#members?company=${encodeURIComponent(r.label)}` });
  columnChart($('#c-completion', el), s.byCompletion, { unit: 'profiles' });
  lineChart($('#c-growth', el), s.growth, { name: 'Registration growth' });
}
