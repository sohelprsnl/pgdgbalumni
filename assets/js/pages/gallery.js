/** Photo gallery: all albums, one album (?album=), sending photos and following the own requests. */
import { api } from '../api.js';
import { GALLERY_TYPES, LIMITS } from '../config.js';
import { batchLabel, fmtDate, lower, plural } from '../core/format.js';
import { $, $$, debounce, html, on, render } from '../core/html.js';
import { prepareGalleryPhoto } from '../core/image.js';
import { albumTile, openViewer, photoAlt } from '../ui/album.js';
import { confirmBox, dialog, empty, load, noAnswer, onSubmit, options, run, showErrors, toast } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { reportDialog } from '../ui/safety.js';
import { mountShell, pageHead } from '../ui/shell.js';

const STATUS = { open: 'Waiting for a check', approved: 'Approved', declined: 'Declined' };
const BADGE = { open: 'badge-review', approved: 'badge-ready', declined: 'badge-error' };

const shell = await mountShell({ active: 'gallery', title: 'Photo gallery' });
if (shell) {
  const { me, main } = shell, wanted = new URLSearchParams(location.search).get('album');
  let data = await load(main, api.gallery.albums);

  /* ---------- sending photos ---------- */

  function sendForm(albumId = '') {
    let chosen = [];
    return dialog({
      title: 'Send photos', wide: true,
      body: html`<form novalidate>
        <p>An administrator looks at your photos first. After that every member can see them.</p>
        <div class="field" data-files-field><span class="label" id="files-label">Photos</span><div class="picks" data-picks></div>
          <label class="btn file-btn">${icon('camera')} <span data-files-text>Choose photos</span><input type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple aria-labelledby="files-label" aria-describedby="files-hint"></label>
          <p class="hint" id="files-hint">Up to ${LIMITS.photosPerRequest} photos, JPG, PNG or WebP. Location data is removed from every photo.</p></div>
        <div class="field"><label for="g-album">Album</label><select id="g-album" name="albumId">${options(data.albums.map((a) => [a.id, `${a.title} (${fmtDate(a.date)})`]), albumId, 'A new album')}</select></div>
        <fieldset class="form-grid new-album" data-new><legend>New album</legend>
          <div class="field field-wide"><label for="g-title">Name</label><input id="g-title" name="title" maxlength="90" placeholder="Batch 12 orientation" autocomplete="off"></div>
          <div class="field"><label for="g-type">Kind</label><select id="g-type" name="type">${options(Object.entries(GALLERY_TYPES), '', 'Choose')}</select></div>
          <div class="field"><label for="g-date">Day of the event</label><input id="g-date" name="date" type="date" max="${new Date().toISOString().slice(0, 10)}"></div>
          <div class="field"><label for="g-batch">Batch</label><select id="g-batch" name="batchNumber">${options(data.allBatches.map((b) => [b, batchLabel({ batchNumber: b })]), '', 'More than one batch')}</select></div></fieldset>
        <div class="field"><label for="g-caption">Description <span class="muted">(optional)</span></label><input id="g-caption" name="caption" maxlength="200" autocomplete="off"></div>
        <div class="field"><label class="check"><input type="checkbox" name="agreed" value="1"><span>I took these photos or may share them, and the people in them are fine with alumni seeing them.</span></label></div>
        <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Send for approval</button></div></form>`,
      setup: (d, close) => {
        const form = $('form', d), part = $('[data-new]', d), pics = $('[data-picks]', d);
        const toggle = () => { part.hidden = !!form.elements.albumId.value; };
        const draw = () => {
          render(pics, chosen.map((c, i) => html`<span class="pick"><img src="${c.url}" alt="Chosen photo ${i + 1}"><button type="button" class="icon-btn" data-drop="${i}" aria-label="Remove photo ${i + 1}">${icon('close')}</button></span>`));
          $('[data-files-text]', d).textContent = chosen.length ? 'Add more photos' : 'Choose photos';
        };
        form.elements.albumId.addEventListener('change', toggle);
        toggle();
        on(pics, 'click', '[data-drop]', (e, b) => { URL.revokeObjectURL(chosen[b.dataset.drop].url); chosen.splice(b.dataset.drop, 1); draw(); });
        form.elements.files.addEventListener('change', (e) => run(null, async () => {
          const files = [...e.target.files];
          e.target.value = '';
          const text = $('[data-files-text]', d);
          for (const [i, f] of files.entries()) {
            if (chosen.length >= LIMITS.photosPerRequest) { toast(`Only the first ${LIMITS.photosPerRequest} photos were taken.`, 'error'); break; }
            text.textContent = `Preparing ${i + 1} of ${files.length}`;
            try { const p = await prepareGalleryPhoto(f); chosen.push({ ...p, url: URL.createObjectURL(p.blob) }); } catch (err) { toast(`${f.name}: ${err.message}`, 'error'); }
          }
          showErrors(form);
          draw();
        }));
        onSubmit(form, async (v) => {
          const { files, ...rest } = v;
          const { count } = await api.gallery.send({ ...rest, agreed: v.agreed === '1' }, chosen.map(({ blob, w, h }) => ({ blob, w, h })));
          chosen.forEach((c) => URL.revokeObjectURL(c.url));
          close(true);
          toast(`${plural(count, 'photo')} sent. You can follow the request under “My requests”.`);
        });
      },
    });
  }

  const requestList = () => (data.mine.length ? html`<section class="card" id="mine"><h2>My requests</h2><ul class="list">${data.mine.map((r) => html`<li class="split"><span class="grow"><strong>${r.title}</strong>
      <span class="muted small block">${r.type === 'upload' ? plural(r.count, 'photo') : 'Take a photo down'}, sent on ${fmtDate(r.at)}${r.status === 'approved' && r.type === 'upload' && r.added < r.count ? `. ${r.added} of ${r.count} were added` : ''}</span>${r.note ? html`<span class="small block">Message from the administrator: ${r.note}</span>` : ''}</span>
      <span class="badge ${BADGE[r.status]}">${STATUS[r.status]}</span>${r.status === 'open' ? html`<button class="btn btn-sm" data-withdraw="${r.id}">Withdraw</button>` : ''}</li>`)}</ul></section>` : '');

  on(main, 'click', '[data-send]', async (e, b) => {
    if (!(await sendForm(b.dataset.send))) return;
    data = await api.gallery.albums();
    if (wanted) location.href = 'gallery.html#mine'; else drawMine();
  });
  on(main, 'click', '[data-withdraw]', async (e, b) => {
    if (await confirmBox({ title: 'Withdraw this request?', text: 'Photos that wait for a check are deleted.', action: 'Withdraw' })) run(b, async () => { await api.gallery.withdraw(b.dataset.withdraw); data = await api.gallery.albums(); drawMine(); toast('Request withdrawn.'); });
  });
  function drawMine() {
    render($('#requests'), requestList());
    render($('#to-mine'), data.mine.length ? html`<a href="#mine">My requests (${data.mine.length})</a>` : '');
  }

  /* ---------- all albums ---------- */

  function showAll() {
    const f = { q: '', type: '', batch: '', year: '' };
    render(main, html`${pageHead('Photo gallery', 'Photos from classes, ceremonies and reunions. Send yours and an administrator will check them.', html`<button class="btn btn-primary" data-send="">${icon('upload')} Send photos</button>`)}
      <div class="toolbar"><div class="chips" role="group" aria-label="Kind of album"><button class="chip" data-type="" aria-pressed="true">All</button>${Object.entries(GALLERY_TYPES).map(([k, label]) => html`<button class="chip" data-type="${k}" aria-pressed="false">${label}</button>`)}</div>
        <div class="filter-grid gallery-filter"><div class="field"><label for="g-q">Search albums</label><input id="g-q" type="search" placeholder="Iftar, reunion, a lecturer" autocomplete="off"></div>
          <div class="field"><label for="g-b">Batch</label><select id="g-b">${options([...data.batches.map((b) => [b, batchLabel({ batchNumber: b })]), ['-', 'More than one batch']], '', 'All albums')}</select></div>
          <div class="field"><label for="g-y">Year</label><select id="g-y">${options(data.years, '', 'All years')}</select></div></div></div>
      <div class="split small"><p class="muted" id="count" role="status"></p><p id="to-mine"></p></div><div id="albums"></div><div id="requests"></div>`);
    const draw = () => {
      const q = lower(f.q);
      const list = data.albums.filter((a) => (!f.type || a.type === f.type) && (!f.year || a.date.startsWith(f.year))
        && (!f.batch || (f.batch === '-' ? !a.batchNumber : String(a.batchNumber) === f.batch)) && (!q || lower(`${a.title} ${a.description}`).includes(q)));
      $('#count').textContent = `${plural(list.length, 'album')}, ${plural(list.reduce((t, a) => t + a.count, 0), 'photo')}`;
      const years = [...new Set(list.map((a) => a.date.slice(0, 4)))];
      render($('#albums'), list.length ? years.map((y) => html`<section class="year"><h2>${y}</h2><div class="albums">${list.filter((a) => a.date.startsWith(y)).map(albumTile)}</div></section>`)
        : data.albums.length ? empty('No album matches', 'Try another word, batch or year.') : empty('No photos yet', 'Send the first photos of your batch. They appear here after an administrator has checked them.'));
    };
    $$('[data-type]').forEach((b) => b.addEventListener('click', () => { f.type = b.dataset.type; $$('[data-type]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
    $('#g-q').addEventListener('input', debounce((e) => { f.q = e.target.value; draw(); }));
    $('#g-b').addEventListener('change', (e) => { f.batch = e.target.value; draw(); });
    $('#g-y').addEventListener('change', (e) => { f.year = e.target.value; draw(); });
    draw();
    drawMine();
    if (location.hash === '#mine') $('#mine')?.scrollIntoView();
  }

  /* ---------- one album ---------- */

  async function showAlbum(id) {
    const back = html`<a href="gallery.html">${icon('left')} All albums</a>`;
    const a = await load(main, () => api.gallery.album(id).catch((e) => { if (noAnswer(e)) throw e; render(main, html`<p>${back}</p>${empty('Album not found', e.message, '', true)}`); }));
    if (!a) return;
    document.title = `${a.title} | ${document.title.split(' | ').pop()}`;
    const mayEdit = me.can.includes('gallery');
    render(main, html`<p>${back}</p>${pageHead(a.title, `${fmtDate(a.date)}, ${batchLabel(a) || 'several batches'}, ${plural(a.photos.length, 'photo')}`, html`<button class="btn" data-send="${a.id}">${icon('upload')} Add photos</button>`)}
      ${a.description ? html`<p class="lead">${a.description}</p>` : ''}
      ${a.photos.length ? html`<ul class="photos">${a.photos.map((p, i) => html`<li><button data-open="${i}"><img src="${p.thumb}" width="${p.w}" height="${p.h}" alt="${p.caption || photoAlt(a.title, i, a.photos.length)}" loading="lazy"></button></li>`)}</ul>` : empty('This album is empty', 'Its photos were taken down.')}`);
    on(main, 'click', '[data-open]', (e, b) => openViewer({
      title: a.title, photos: a.photos, start: Number(b.dataset.open),
      actions: () => (mayEdit ? html`<button class="btn btn-sm" data-act="remove">Remove photo</button>` : html`<button class="btn btn-sm" data-act="ask">Ask to take this photo down</button><button class="btn btn-sm" data-act="report">Report</button>`),
      onAction: async (what, p, close) => {
        if (what === 'report') await reportDialog({ kind: 'photo', id: p.id });
        else if (what === 'ask') {
          await dialog({
            title: 'Ask to take this photo down',
            body: html`<form novalidate><p>An administrator reads your message and decides. The other members do not see it.</p><div class="field"><label for="reason">Why should it be removed?</label><textarea id="reason" name="reason" rows="3" maxlength="300"></textarea></div><div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Send request</button></div></form>`,
            setup: (d, done) => onSubmit($('form', d), async (v) => { await api.gallery.askRemoval(p.id, v.reason); done(true); toast('Request sent.'); }),
          });
        } else if (await confirmBox({ title: 'Remove this photo?', text: 'It is deleted for everyone. This cannot be undone.', action: 'Remove photo', danger: true })) {
          await run(null, async () => { await api.gallery.removePhoto(p.id); close(); location.reload(); });
        }
      },
    }));
  }

  if (wanted) await showAlbum(wanted); else showAll();
}
