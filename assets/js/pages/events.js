/** Events and news. Everyone reads the same page. A Main Admin or Moderator also gets the buttons to post. */
import { api } from '../api.js';
import { $, html, on, render } from '../core/html.js';
import { confirmBox, dialog, load, onSubmit, run, toast } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { postItem } from '../ui/posts.js';
import { reportDialog } from '../ui/safety.js';
import { mountShell, pageHead } from '../ui/shell.js';

const SHOWN = 10;

const shell = await mountShell({ active: 'events', title: 'Events and news' });
if (shell) {
  const { main } = shell;
  let data, more = { past: SHOWN, news: SHOWN };

  const form = (kind, p = {}) => dialog({
    title: `${p.id ? 'Edit' : 'Add'} ${kind === 'event' ? 'event' : 'news'}`,
    body: html`<form novalidate>
      <div class="field"><label for="p-title">Title</label><input id="p-title" name="title" maxlength="90" value="${p.title}" autocomplete="off"></div>
      <div class="form-grid"><div class="field"><label for="p-date">Date</label><input id="p-date" name="date" type="date" value="${p.date}"></div>
        ${kind === 'event' ? html`<div class="field"><label for="p-time">Time <span class="muted">(optional)</span></label><input id="p-time" name="time" type="time" value="${p.time}"></div>
        <div class="field field-wide"><label for="p-place">Place</label><input id="p-place" name="place" maxlength="120" value="${p.place}" autocomplete="off"></div>` : ''}</div>
      <div class="field"><label for="p-text">Description</label><textarea id="p-text" name="text" rows="5" maxlength="2000">${p.text}</textarea></div>
      <div class="field"><label for="p-link">Web link <span class="muted">(optional)</span></label><input id="p-link" name="link" type="url" maxlength="300" value="${p.link}" placeholder="https://"></div>
      <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">${p.id ? 'Save' : 'Publish to members'}</button></div></form>`,
    setup: (d, close) => onSubmit($('form', d), async (v) => { await api.posts.save(p.id || null, { ...v, kind }); close(true); }),
  });

  const buttons = (p) => (data.mayEdit ? html`<button class="btn btn-sm" data-edit="${p.id}" aria-label="Edit ${p.title}">Edit</button><button class="btn btn-sm btn-danger-text" data-del="${p.id}" aria-label="Delete ${p.title}">Delete</button>` : html`<button class="btn btn-sm" data-report="${p.id}" aria-label="Report ${p.title}">Report</button>`);
  const items = (list) => html`<ul class="posts">${list.map((p) => postItem(p, buttons(p)))}</ul>`;
  const cut = (key) => html`${items(data[key].slice(0, more[key]))}${data[key].length > more[key] ? html`<p><button class="btn" data-more="${key}">Show more</button></p>` : ''}`;

  const draw = async () => {
    data = await api.posts.list();
    render(main, html`${pageHead('Events and news', '', data.mayEdit ? html`<button class="btn btn-primary" data-add="event">${icon('plus')} Add event</button><button class="btn" data-add="news">${icon('plus')} Add news</button>` : '')}
      <div class="posts-layout"><div>
        <section class="card"><h2>Upcoming events</h2>${data.upcoming.length ? items(data.upcoming) : html`<p class="muted">No events are planned at the moment.</p>`}</section>
        ${data.past.length ? html`<section class="card"><h2>Past events</h2>${cut('past')}</section>` : ''}</div>
        <section class="card"><h2>News</h2>${data.news.length ? cut('news') : html`<p class="muted">There is no news yet.</p>`}</section></div>`);
  };
  const find = (id) => [...data.upcoming, ...data.past, ...data.news].find((p) => p.id === id);

  on(main, 'click', '[data-add]', async (e, b) => { if (await form(b.dataset.add)) { toast('Published. Members can see it now.'); await run(null, draw); } });
  on(main, 'click', '[data-edit]', async (e, b) => { const p = find(b.dataset.edit); if (await form(p.kind, p)) { toast('Saved.'); await run(null, draw); } });
  on(main, 'click', '[data-del]', async (e, b) => {
    const p = find(b.dataset.del);
    if (await confirmBox({ title: `Delete “${p.title}”?`, text: 'It disappears for everyone. This cannot be undone.', action: 'Delete', danger: true })) await run(b, async () => { await api.posts.remove(p.id); toast('Deleted.'); await draw(); });
  });
  on(main, 'click', '[data-report]', (e, b) => reportDialog({ kind: 'post', id: b.dataset.report }));
  on(main, 'click', '[data-more]', (e, b) => { more[b.dataset.more] += SHOWN; run(null, draw); });

  const target = location.hash.slice(3);
  await load(main, async () => { // a link from another page can point to an older entry
    data = await api.posts.list();
    if (target) more = { past: Math.max(SHOWN, data.past.findIndex((p) => p.id === target) + 1), news: Math.max(SHOWN, data.news.findIndex((p) => p.id === target) + 1) };
    await draw();
  });
  if (target) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center' });
}
