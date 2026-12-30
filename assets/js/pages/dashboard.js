import { api } from '../api.js';
import { $, html, render } from '../core/html.js';
import { callName, inline, programOf, timeAgo } from '../core/format.js';
import { applyWidths, load, memberRow, meter } from '../ui/components.js';
import { barChart } from '../ui/charts.js';
import { icon } from '../ui/icons.js';
import { latest, postLine } from '../ui/posts.js';
import { mountShell } from '../ui/shell.js';

const shell = await mountShell({ active: 'dashboard', title: 'Dashboard' });
if (shell) {
  const { me, main } = shell;
  const [data, posts] = await load(main, () => Promise.all([api.members.home(), api.posts.list()]));
  const newest = latest(posts, 3);
  const { percent, missing } = me.completion;
  const sharing = Object.values(me.sharing).filter((s) => s.on).length;
  const unlock = (what) => html`<p class="muted">Share your ${what} to see this. <a href="settings.html#visibility">Visibility settings</a></p>`;

  const recent = (list) => (list.length ? html`<ul class="list">${list.map((r) => memberRow(r.view, timeAgo(r.at)))}</ul>` : html`<p class="muted">Nobody has joined yet.</p>`);
  render(main, html`
    <section class="welcome"><h1>Welcome, ${callName(me.member.fullName)}</h1><p>Search all batches by name, company or skill.</p>
      <form action="directory.html" class="welcome-search" role="search"><label class="sr" for="home-q">Quick search</label><input id="home-q" type="search" placeholder="Name, LPP or batch 5"><button class="btn btn-primary">${icon('search')} Search</button></form></section>
    <div class="grid-3">
      <a class="card stat" href="directory.html"><span class="muted">Members in the directory</span><strong>${data.accessible}</strong><span class="small">Open the directory</span></a>
      <a class="card stat" href="profile.html?edit=1"><span class="muted">Profile completion</span><strong>${percent}%</strong>${meter(percent, 'Profile completion')}<span class="small">${missing.length ? `Next: ${inline(missing[0])}` : 'Your profile is complete'}</span></a>
      <a class="card stat" href="settings.html#visibility"><span class="muted">Details you share</span><strong>${sharing} <small>of ${Object.keys(me.sharing).length}</small></strong><span class="small">Choose what others see</span></a>
    </div>
    ${newest.length ? html`<section class="card"><div class="split"><h2>Events and news</h2><a href="events.html">See all</a></div><ul class="post-lines">${newest.map(postLine)}</ul></section>` : ''}
    <div class="grid-2">
      <section class="card"><h2>Recently joined</h2>${recent(data.joined)}</section>
      <section class="card"><h2>Recently updated profiles</h2>${recent(data.updated)}</section>
      <section class="card"><h2>Batches</h2>${data.batches ? html`<div id="batches"></div>` : unlock('batch')}</section>
      <section class="card"><h2>Where members work</h2>${data.companies ? html`<div id="companies"></div>` : unlock('company')}</section>
    </div>`);
  if (data.batches) barChart($('#batches'), data.batches.map((b) => ({ label: [b.program || programOf(b.code), `Batch ${b.number}`].filter(Boolean).join(', '), value: b.count, key: b.code, name: `Batch ${b.number}` })), { href: (r) => (r.name === `Batch ${r.key}` ? `batches.html?open=${r.key}` : `directory.html?q=${encodeURIComponent(r.name)}`) });
  if (data.companies) barChart($('#companies'), data.companies.map((c) => ({ label: c.name, value: c.count })), { href: (r) => `companies.html?open=${encodeURIComponent(r.label)}` });
  applyWidths(main);
}
