/** Photo requests that wait for a check, and the albums of the gallery. */
import { api } from '../../api.js';
import { GALLERY_TYPES } from '../../config.js';
import { batchLabel, fmtDate, plural } from '../../core/format.js';
import { $, html, on, render } from '../../core/html.js';
import { openViewer } from '../../ui/album.js';
import { confirmBox, dialog, empty, onSubmit, options, run, toast } from '../../ui/components.js';

const albumFields = (a, batches) => html`<div class="field field-wide"><label for="a-title">Album name</label><input id="a-title" name="title" maxlength="90" value="${a.title}"></div>
  <div class="field"><label for="a-type">Kind</label><select id="a-type" name="type">${options(Object.entries(GALLERY_TYPES), a.type)}</select></div>
  <div class="field"><label for="a-date">Day of the event</label><input id="a-date" name="date" type="date" value="${a.date}"></div>
  <div class="field"><label for="a-batch">Batch</label><select id="a-batch" name="batchNumber">${options(batches.map((b) => [b, batchLabel({ batchNumber: b })]), a.batchNumber, 'More than one batch')}</select></div>`;

export async function photosTab(el) {
  let data;
  const draw = async () => {
    data = await api.gallery.manage();
    const card = (r) => html`<li class="card"><div class="split"><div><span class="tag tag-blue">${r.type === 'upload' ? (r.albumId ? 'Photos for an album' : 'Photos for a new album') : 'Take a photo down'}</span><h2 class="request-title">${r.title}</h2>
        <p class="muted small">${plural(r.photos.length, 'photo')}, from ${r.name}, ${fmtDate(r.at)}</p>${r.caption ? html`<p>${r.caption}</p>` : ''}</div>
        <div class="actions"><button class="btn" data-no="${r.id}">Decline</button><button class="btn ${r.type === 'upload' ? 'btn-primary' : 'btn-danger'}" data-yes="${r.id}">${r.type === 'upload' ? 'Check photos' : 'Take it down'}</button></div></div>
      <ul class="photos small-photos">${r.photos.map((p, i) => html`<li><button data-look="${r.id}" data-i="${i}"><img src="${p.thumb}" width="${p.w}" height="${p.h}" alt="Photo ${i + 1} from ${r.name}" loading="lazy"></button></li>`)}</ul></li>`;
    render(el, html`${data.open.length ? html`<ul class="plain">${data.open.map(card)}</ul>` : empty('No photos to check', 'Photos that members send, and requests to take a photo down, appear here.')}
      <section class="card"><h2>Albums</h2>${data.albums.length ? html`<ul class="list album-list">${data.albums.map((a) => html`<li class="split"><a class="member-row grow" href="gallery.html?album=${encodeURIComponent(a.id)}">${a.cover ? html`<img class="mini-cover" src="${a.cover}" alt="" loading="lazy">` : html`<span class="mini-cover"></span>`}<span class="grow"><strong>${a.title}</strong><span class="muted small block">${GALLERY_TYPES[a.type]}, ${fmtDate(a.date)}, ${plural(a.count, 'photo')}</span></span></a>
        <span class="actions"><button class="btn btn-sm" data-edit="${a.id}">Edit</button><button class="btn btn-sm btn-danger-text" data-del="${a.id}">Delete</button></span></li>`)}</ul>` : html`<p class="muted">The first album appears when you approve photos.</p>`}</section>
      ${data.closed.length ? html`<section class="card"><h2>Handled</h2><ul class="list">${data.closed.map((r) => html`<li class="split"><span>${r.title}<span class="muted small block">${r.type === 'upload' ? 'Photos' : 'Take a photo down'}, from ${r.name}</span></span><span class="muted small">${r.status}, ${fmtDate(r.closedAt)}</span></li>`)}</ul></section>` : ''}`);
  };
  const find = (id) => data.open.find((r) => r.id === id);

  on(el, 'click', '[data-look]', (e, b) => { const r = find(b.dataset.look); openViewer({ title: r.title, photos: r.photos, start: Number(b.dataset.i) }); });

  on(el, 'click', '[data-yes]', async (e, b) => {
    const r = find(b.dataset.yes);
    if (r.type === 'removal') {
      if (await confirmBox({ title: 'Take this photo down?', text: `${r.name} asked for it. The photo disappears for everyone.`, action: 'Take it down', danger: true })) run(b, async () => { await api.gallery.decide(r.id, true); toast('Photo taken down.'); await draw(); });
      return;
    }
    const done = await dialog({
      title: `Check the photos of ${r.name}`, wide: true,
      body: html`<form novalidate><p>Untick a photo that should not appear. Photos you leave out are deleted.</p>
        <div class="picks">${r.photos.map((p, i) => html`<label class="pick pick-check"><img src="${p.thumb}" alt="Photo ${i + 1}"><span><input type="checkbox" name="keep" value="${p.id}" checked> Photo ${i + 1}</span></label>`)}</div>
        <div class="field"><label for="a-album">Put them in</label><select id="a-album" name="albumId">${options(data.albums.map((a) => [a.id, `${a.title} (${fmtDate(a.date)})`]), r.albumId, 'A new album')}</select></div>
        <fieldset class="form-grid new-album" data-new><legend>New album</legend>${albumFields(r.album || { title: '', type: 'moments', date: '', batchNumber: '' }, data.batches)}</fieldset>
        <div class="field"><label for="a-caption">Description <span class="muted">(shown under each photo)</span></label><input id="a-caption" name="caption" maxlength="200" value="${r.caption}"></div>
        <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Add to the gallery</button></div></form>`,
      setup: (d, close) => {
        const form = $('form', d), toggle = () => { $('[data-new]', d).hidden = !!form.elements.albumId.value; };
        form.elements.albumId.addEventListener('change', toggle);
        toggle();
        onSubmit(form, async (v) => {
          const { title, type, date, batchNumber } = v;
          await api.gallery.decide(r.id, true, { keep: new FormData(form).getAll('keep'), albumId: v.albumId, album: { title, type, date, batchNumber }, caption: v.caption });
          close(true);
        });
      },
    });
    if (done) { toast('The photos are in the gallery now.'); await run(null, draw); }
  });

  on(el, 'click', '[data-no]', async (e, b) => {
    const r = find(b.dataset.no);
    const done = await dialog({
      title: 'Decline this request?',
      body: html`<form novalidate><p>${r.type === 'upload' ? 'The photos are deleted.' : 'The photo stays in the gallery.'} ${r.name} can read your message.</p><div class="field"><label for="a-note">Message <span class="muted">(optional)</span></label><textarea id="a-note" name="note" rows="3" maxlength="300"></textarea></div><div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-danger">Decline</button></div></form>`,
      setup: (d, close) => onSubmit($('form', d), async (v) => { await api.gallery.decide(r.id, false, { note: v.note }); close(true); }),
    });
    if (done) { toast('Request declined.'); await run(null, draw); }
  });

  on(el, 'click', '[data-edit]', async (e, b) => {
    const a = data.albums.find((x) => x.id === b.dataset.edit);
    const done = await dialog({
      title: 'Edit album',
      body: html`<form novalidate><div class="form-grid">${albumFields(a, data.batches)}<div class="field field-wide"><label for="a-text">Description <span class="muted">(optional)</span></label><textarea id="a-text" name="description" rows="2" maxlength="300">${a.description}</textarea></div></div><div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
      setup: (d, close) => onSubmit($('form', d), async (v) => { await api.gallery.saveAlbum(a.id, v); close(true); }),
    });
    if (done) { toast('Album saved.'); await run(null, draw); }
  });

  on(el, 'click', '[data-del]', async (e, b) => {
    const a = data.albums.find((x) => x.id === b.dataset.del);
    if (await confirmBox({ title: `Delete “${a.title}”?`, text: `The album and ${plural(a.count, 'photo')} are deleted for everyone. This cannot be undone.`, action: 'Delete album', danger: true })) run(b, async () => { await api.gallery.deleteAlbum(a.id); toast('Album deleted.'); await draw(); });
  });
  await draw();
}
