import { api } from '../api.js';
import { $, $$, html, on, render } from '../core/html.js';
import { ACHIEVEMENTS } from '../core/extras.js';
import { previewOf, previewStage, sharingLists } from '../core/preview.js';
import { CATEGORIES, FIELD, CATEGORY, FIELDS, SECTIONS, SECTION_TITLE } from '../core/fields.js';
import { batchLabel, batchName, classOf, displayValue, inline, safeUrl, telHref } from '../core/format.js';
import { openPhoto } from '../core/image.js';
import { LIMITS } from '../config.js';
import { waStatus } from '../core/whatsapp.js';
import { applyWidths, avatar, claimTag, confirmBox, empty, fieldInput, headline, linkBirth, linkWhatsApp, load, meter, noAnswer, onSubmit, roleTag, run, toast, waButton } from '../ui/components.js';
import { linkProgram } from '../ui/batch.js';
import { collect, educationItem, extraList, extraPlaceholder, historyPlaceholder, jobItem, linkRows, mountHistory } from '../ui/history.js';
import { icon } from '../ui/icons.js';
import { enableAdd } from '../ui/lists.js';
import { askBlock, reportDialog } from '../ui/safety.js';
import { mountShell, pageHead } from '../ui/shell.js';

const params = new URLSearchParams(location.search);
const shell = await mountShell({ active: params.get('id') ? 'directory' : 'profile', title: 'Profile', allowPending: true });
if (shell) {
  const id = params.get('id') || shell.me.member.id;
  if (id === shell.me.member.id && params.get('edit')) await edit(shell);
  else await show(shell, id);
}

function value(name, v) {
  const f = FIELD[name];
  if (f.type === 'url') { const u = safeUrl(v); return u ? html`<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>` : v; }
  if (f.type === 'email') return html`<a href="mailto:${v}">${v.split(/(?=[@.])/).map((part) => html`${part}<wbr>`)}</a>`; // a long address breaks before @ or a dot
  if (f.type === 'tel') return html`<a href="${telHref(v)}">${v}</a>`;
  if (Array.isArray(v)) return html`<span class="tags">${v.map((t) => html`<span class="tag">${t}</span>`)}</span>`;
  return displayValue(name, v);
}

async function show({ me, main }, id) {
  let data;
  try {
    data = await load(main, () => api.members.profile(id).catch((e) => { if (noAnswer(e)) throw e; return { missing: e }; }));
    if (data.missing) throw data.missing;
  } catch (e) {
    render(main, empty('Profile not available', e.message, html`<a class="btn" href="directory.html">Back to the directory</a>`, true));
    return;
  }
  const { locked } = data, own = data.view.isSelf, asMembers = own && params.get('view') === 'members';
  const view = asMembers ? previewOf(data.view, me.sharing) : data.view, careerStage = asMembers ? previewStage(data.careerStage, data.view, view) : data.careerStage;
  /** On the own page, a detail that members do not see gets this mark. */
  const hiddenOf = (c) => view.isSelf && me.sharing[c.key].completed && !me.sharing[c.key].on;
  const mark = (c) => (hiddenOf(c) ? html` <span class="tag hidden-mark">${icon('lock')} Hidden</span>` : '');
  /** Program, batch and section, each in its own row, also when the batch code holds them together. */
  const { program, batch, section: part } = classOf(view), facts = { ...view, ...(batch ? { ...(program ? { program } : {}), batchNumber: batch, ...(part ? { section: part } : {}) } : {}) };
  if (program === 'SICIP') delete facts.section;
  const lockedKeys = new Map(locked.map((l) => [l.key, l]));
  const section = (name) => {
    const cats = CATEGORIES.filter((c) => c.group === name && c.key !== 'photo');
    const jobs = name === 'Professional' ? [...(view.company || view.designation ? [{ ...view, start: view.joiningDate, current: true }] : []), ...(view.moreJobs || [])] : [];
    const degrees = name === 'Education' ? view.education || [] : [];
    // These appear inside the list of jobs or as the total above it.
    const more = name === 'Achievements' ? cats.map((c) => extraList(c.key, view[c.key], mark(c))).filter(Boolean) : [];
    const inList = [...ACHIEVEMENTS, 'links', 'education', 'moreJobs', 'previousCompany', 'previousDesignation', 'joiningDate', 'experienceYears', ...(jobs.length ? ['company', 'designation', 'department', 'employmentType'] : [])];
    const rows = cats.flatMap((c) => c.fields.map((f) => [f, c])).filter(([f]) => facts[f] !== undefined && !inList.includes(f)).map(([f, c]) => html`<div ${['email', 'url', 'textarea', 'tags'].includes(FIELD[f].type) ? html`class="wide"` : ''}><dt>${FIELD[f].label}${mark(c)}</dt><dd>${f === 'batchNumber' ? facts[f] : value(f, facts[f])}${f === 'whatsapp' ? html` <span class="tag">${waStatus(view)}</span>` : ''}</dd></div>`);
    if (name === 'Contact') rows.push(...linkRows(view.links, mark(CATEGORY.links)));
    // "Not shared" covers both hidden and empty, so it never tells the viewer which one it is.
    const hidden = own || view.unclaimed ? [] : cats.filter((c) => !view.visible.includes(c.key));
    const mine = hidden.filter((c) => lockedKeys.has(c.key)), theirs = hidden.filter((c) => !lockedKeys.has(c.key) && !c.switchOnly);
    // The parts of the list of jobs and degrees have no row of their own, so they are named here.
    const listed = cats.filter((c) => hiddenOf(c) && (c.key === 'educationResult' || c.fields.some((f) => inList.includes(f))) && !c.switchOnly);
    if (name === 'Achievements' && !more.length && !mine.length && !view.isSelf) return ''; // few people have these, so an empty part is left out
    const total = name === 'Professional' && view.experienceYears !== undefined;
    return html`<section class="card ${['Professional', 'Achievements'].includes(name) ? 'field-wide' : ''}"><h2>${SECTION_TITLE[name]}</h2>
      ${total ? html`<div class="total"><strong>Total experience: ${displayValue('experienceYears', view.experienceYears)}</strong></div>` : ''}
      ${jobs.length ? html`<ul class="entries">${jobs.map(jobItem)}</ul>` : ''}${degrees.length ? html`<ul class="entries">${degrees.map(educationItem)}</ul>` : ''}
      ${more}${rows.length ? html`<dl class="facts">${rows}</dl>` : jobs.length || degrees.length || more.length || total ? '' : html`<p class="muted">${view.isSelf ? 'Nothing added yet.' : 'Nothing to show here.'}</p>`}
      ${listed.length ? html`<p class="small muted">${icon('lock')} Hidden from members: ${listed.map((c) => inline(c.label)).join(', ')}</p>` : ''}
      ${theirs.length ? html`<p class="small muted">${icon('eye')} Not shared: ${theirs.map((c) => inline(c.label)).join(', ')}</p>` : ''}
      ${mine.length ? html`<p class="small muted">${icon('lock')} You don't share yours: ${mine.map((c) => inline(c.label)).join(', ')}. <a href="settings.html#visibility">Change this</a></p>` : ''}</section>`;
  };
  const { shared, hidden: kept } = own ? sharingLists(me.sharing) : {};
  const sharingCard = () => html`<section class="card" id="sharing"><div class="split"><h2>Visibility to members</h2><a class="btn btn-sm" href="profile.html">${icon('left')} Back to my full profile</a></div>
      ${me.verified ? '' : html`<p class="notice">Members do not see your profile until an administrator has approved it.</p>`}
      <p>This page shows only what members see of your profile. Sharing works both ways: a member sees a detail of yours only when that member shares the same detail. You see it here like a member who shares everything. Others see less.</p>
      <dl class="facts"><div class="wide"><dt>${icon('eye')} Shared with members</dt><dd>${['your name', ...shared.map((c) => inline(c.label))].join(', ')}</dd></div><div class="wide"><dt>${icon('lock')} Hidden from members</dt><dd>${[...(me.member.dob ? ['full date of birth (always)'] : []), ...kept.map((c) => inline(c.label))].join(', ') || 'Nothing that you filled in is hidden.'}</dd></div></dl>
      <p class="small muted">To change what you share, use <a href="settings.html#visibility">Edit visibility</a>. Administrators can also open your record in the Admin panel.</p></section>`;
  render(main, html`<section class="card profile-head">${avatar(view, 'xl')}<div class="grow"><h1>${view.fullName}${roleTag(view, true)}</h1>
      ${headline(view) ? html`<p>${headline(view)}</p>` : ''}
      <p class="member-meta">${view.batchNumber ? html`<span class="tag tag-blue">${batchLabel(view)}</span>` : ''}${claimTag(view)}${careerStage ? html`<span class="tag">${careerStage.replace(/s$/, '').replace('Professional', 'professional')}</span>` : ''}${view.city ? html`<span class="muted small">${icon('pin')} ${[view.city, view.country].filter(Boolean).join(', ')}</span>` : ''}</p></div>
      ${own ? html`<div class="actions"><a class="btn btn-primary" href="profile.html?edit=1">${icon('edit')} Edit profile</a><a class="btn" href="settings.html#visibility" title="Choose what you share">${icon('settings')} Edit visibility</a><a class="btn" href="profile.html?view=members" title="See your profile as members see it" ${asMembers ? html`aria-current="page"` : ''}>${icon('eye')} Visibility to members</a>${me.can.includes('members') ? html`<button class="btn" data-cv>${icon('download')} CV</button>` : ''}</div>` : html`<div class="actions">${waButton(view, 'Message on WhatsApp')}${me.can.includes('members') ? html`<button class="btn btn-sm" data-cv>${icon('download')} CV</button>` : ''}</div>`}</section>
    ${view.unclaimed ? html`<p class="notice">Nobody has claimed this profile yet, so other members do not see it. Contact details are in the <a href="admin.html#members">Admin panel under Members</a>.</p>` : ''}
    ${asMembers ? sharingCard() : ''}
    ${view.isSelf ? html`<section class="card"><div class="split"><strong>Profile completion</strong><strong>${me.completion.percent}%</strong></div>${meter(me.completion.percent, 'Profile completion')}
      ${me.completion.missing.length ? html`<p class="small muted">Still missing: ${me.completion.missing.join(', ')}</p>` : ''}<p class="small muted">This page shows everything you entered. Details marked “Hidden” are only for you. Member ID ${me.member.memberNo}</p></section>` : ''}
    <div class="grid-2">${SECTIONS.map(section)}</div>
    ${own || view.unclaimed ? '' : html`<p class="safety"><span class="muted small">Is something wrong with this profile?</span> <button class="btn btn-sm" data-report>${icon('flag')} Report</button> <button class="btn btn-sm" data-block>${icon('ban')} Block</button></p>`}`);
  applyWidths(main);
  const gone = () => { toast(`${view.fullName} is blocked.`); setTimeout(() => { location.href = 'directory.html'; }, 900); };
  $('[data-report]', main)?.addEventListener('click', async () => { if (await reportDialog({ kind: 'member', id, name: view.fullName }) === 'blocked') gone(); });
  $('[data-block]', main)?.addEventListener('click', async (e) => { const b = e.currentTarget; if (await askBlock(view.fullName)) await run(b, async () => { await api.safety.block(id); gone(); }); });
  $('[data-cv]', main)?.addEventListener('click', (e) => run(e.currentTarget, () => import('./admin/cv.js').then((s) => s.cvDialog(id))));
}

async function edit({ me, main }) {
  const lists = await load(main, api.members.formOptions);
  const m = me.member;
  let photo = m.photo || '', dirty = false;
  const studied = classOf(m), CLASS = ['program', 'section'];
  const input = (f) => fieldInput(f.name, { program: m.ownProgram, section: studied.section }[f.name] ?? m[f.name], lists);
  const readonly = (f) => html`<div><dt>${f.label}</dt><dd>${f.name === 'batchNumber' && studied.batch ? `Batch ${studied.batch}` : displayValue(f.name, m[f.name]) || (f.name === 'batchNumber' && m.newBatch ? `${batchName(m.newBatch)}, waits for approval` : 'Not set')}</dd></div>`;

  render(main, html`${pageHead('Edit profile', 'Fill in what you like. What others see is set separately in Settings.')}
    <form novalidate class="edit-form">
      ${SECTIONS.map((s) => html`<section class="card"><h2>${SECTION_TITLE[s]}</h2>
        ${{ Professional: historyPlaceholder('jobs'), Education: html`<p class="hint">Your exams and degrees apart from PGD-GB, for example SSC, HSC, BSc or MSc. Leave this out if you prefer. Results stay hidden from other members until you share them under Settings.</p>${historyPlaceholder('education')}`, Achievements: html`<p class="hint">All of this is optional. Members see it unless you hide it under Settings. Tick “Show on CV” for the entries that belong on your CV.</p>${ACHIEVEMENTS.map(extraPlaceholder)}` }[s] || ''}
        ${s === 'Personal' ? html`<div class="photo-edit"><span id="photo-preview"></span><div><label class="btn btn-sm file-btn">${icon('camera')} Choose picture<input type="file" id="photo-file" accept="image/jpeg,image/png,image/webp"></label>
          <button type="button" class="btn btn-sm" data-remove-photo>Remove</button>
          <div class="crop" id="crop" hidden>${[['zoom', 'Zoom'], ['x', 'Left and right'], ['y', 'Up and down']].map(([k, label]) => html`<label>${label}<input type="range" data-crop="${k}" min="0" max="1" step="0.01"></label>`)}</div>
          <p class="hint">Passport size, 35 x 45 mm. JPG, PNG or WebP, at least ${LIMITS.photoWidthPx} by ${LIMITS.photoHeightPx} pixels and up to 5 MB. It is saved when you save the profile.</p></div></div>` : ''}
        ${s === 'Academic' ? html`<div class="form-grid">${CLASS.map((name) => input(FIELD[name]))}</div><dl class="facts">${FIELDS.filter((f) => f.name === 'batchNumber' || f.fromBatch).map(readonly)}</dl><p class="hint">These come from your batch and are the same for everyone in it. Ask an administrator if something is wrong.</p>` : ''}
        <div class="form-grid">${FIELDS.filter((f) => f.section === s && !f.fromBatch && !f.derived && f.type !== 'entries' && !['photo', 'batchNumber', 'jobs', 'education', ...CLASS].includes(f.name)).map(input)}</div>${s === 'Contact' ? extraPlaceholder('links') : ''}</section>`)}
      <div class="save-bar"><a class="btn" href="profile.html">Cancel</a><button class="btn btn-primary">Save profile</button></div>
    </form>`);

  const preview = () => { render($('#photo-preview'), avatar({ fullName: m.fullName, photo }, 'xl')); $('[data-remove-photo]').hidden = !photo; };
  preview();
  $('#photo-file').addEventListener('change', (e) => run(null, async () => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    const picture = await openPhoto(file), sliders = $$('[data-crop]', main);
    $('#crop').hidden = false;
    sliders.forEach((s) => { s.value = { zoom: 0, x: 0.5, y: 0.3 }[s.dataset.crop]; s.disabled = s.dataset.crop === 'zoom' && picture.maxZoom < 1.02; });
    const cut = () => { const at = Object.fromEntries(sliders.map((s) => [s.dataset.crop, Number(s.value)])); photo = picture.crop({ ...at, zoom: 1 + at.zoom * (picture.maxZoom - 1) }); dirty = true; preview(); };
    sliders.forEach((s) => { s.oninput = cut; });
    cut();
  }));
  on(main, 'click', '[data-remove-photo]', () => { photo = ''; dirty = true; $('#crop').hidden = true; preview(); });
  const form = $('form.edit-form', main);
  linkProgram(form, lists.batchInfo.find((b) => b.number === m.batchNumber));
  mountHistory(form, m, lists);
  linkWhatsApp(form);
  linkBirth(form);
  enableAdd(form, lists);
  form.addEventListener('input', () => { dirty = true; });
  window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
  $$('.save-bar a', main).forEach((a) => a.addEventListener('click', async (e) => {
    if (!dirty) return;
    e.preventDefault();
    if (await confirmBox({ title: 'Leave without saving?', text: 'Your changes will be lost.', action: 'Leave', danger: true })) { dirty = false; location.href = a.href; }
  }));
  onSubmit(form, async (v) => {
    await api.members.updateMe({ ...collect(v), photo });
    dirty = false;
    toast('Profile saved.');
    location.href = 'profile.html';
  });
}
