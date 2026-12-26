/** Similar names: an administrator decides which spellings are one company, one designation and so on. */
import { api } from '../../api.js';
import { lower, plural } from '../../core/format.js';
import { $, $$, debounce, html, on, render } from '../../core/html.js';
import { confirmBox, empty, options, run, toast } from '../../ui/components.js';

export async function namesTab(el, params) {
  let kind = params.get('list') || 'company', data, q = '';

  const group = (g, i) => html`<form class="card name-group" data-group="${i}" novalidate>
    <fieldset class="levels"><legend>Is this one name?</legend>${g.names.map((n) => html`<label class="check"><input type="checkbox" name="pick" value="${n.name}" checked><span>${n.name} <span class="muted small">(used ${plural(n.uses, 'time')})</span></span></label>`)}</fieldset>
    <div class="field"><label for="keep-${i}">Spelling to keep</label><select id="keep-${i}" name="keep">${options(g.names.map((n) => n.name), g.best)}</select></div>
    <div class="actions"><button type="button" class="btn" data-apart>They are different</button><button type="button" class="btn btn-primary" data-combine>Combine</button></div></form>`;

  const drawDone = () => {
    const list = data.aliases.filter((a) => lower(`${a.other} ${a.main}`).includes(lower(q)));
    render($('#done-list', el), list.length ? html`<div class="table-scroll"><table class="stack"><thead><tr><th>Other spelling</th><th>Shown as</th><th>Times changed</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${list.slice(0, 200).map((a) => html`<tr><td data-label="Other spelling">${a.other}</td><td data-label="Shown as"><strong>${a.main}</strong></td><td data-label="Times changed">${a.uses}</td><td class="row-actions"><button class="btn btn-sm" data-undo="${a.other}">Undo</button></td></tr>`)}</tbody></table></div>${list.length > 200 ? html`<p class="muted small">Showing the first 200 of ${list.length}. Search to find another one.</p>` : ''}` : html`<p class="muted">Nothing found.</p>`);
  };
  const draw = () => {
    const label = data.kinds.find((k) => k.kind === kind).label.toLowerCase();
    render(el, html`<p class="muted">Two spellings of one name count as two in every list and chart. Names that were clearly the same, such as “Ltd” and “Limited”, are combined already. Decide here about the rest.</p>
      <div class="card toolbar"><div class="field finder"><label for="n-list">List</label><select id="n-list">${options(data.kinds.map((k) => [k.kind, `${k.label} (${k.open})`]), kind)}</select></div></div>
      ${data.groups.length ? html`<h2>${plural(data.groups.length, 'question')} to answer</h2><p class="muted small">Untick a name that does not belong with the others.</p><div class="name-groups">${data.groups.map(group)}</div>` : empty('Nothing to decide', `No two entries of the list “${label}” look alike.`)}
      ${data.aliases.length ? html`<details class="card" id="done"><summary><strong>Already combined (${data.aliases.length})</strong></summary><p class="muted small">Whoever types one of these spellings gets the name it is shown as. Undo brings the spelling back for the people who had it.</p>
        <div class="field finder"><label for="done-q">Find a spelling</label><input id="done-q" type="search"></div><div id="done-list"></div></details>` : ''}`);
    if (data.aliases.length) drawDone();
  };
  const reload = async (at = -1) => {
    const open = $('#done', el)?.open;
    data = await api.admin.nameGroups(kind);
    draw();
    if (open && $('#done', el)) $('#done', el).open = true;
    if (at >= 0) ($$('[data-group]', el)[at] || $$('[data-group]', el).at(-1))?.querySelector('[data-combine]').focus();
  };

  on(el, 'change', '#n-list', (e, s) => { kind = s.value; q = ''; run(null, () => reload().then(() => $('#n-list', el).focus())); });
  el.addEventListener('input', debounce((e) => { if (e.target.id === 'done-q') { q = e.target.value; drawDone(); } }, 120));
  const picked = (form) => $$('[name="pick"]:checked', form).map((c) => c.value);
  on(el, 'submit', 'form', (e) => e.preventDefault());
  on(el, 'click', '[data-combine]', (e, b) => run(b, async () => {
    const form = b.closest('form'), keep = form.elements.keep.value;
    await api.admin.combineNames(kind, picked(form), keep);
    toast(`Combined as “${keep}”.`);
    await reload(Number(form.dataset.group));
  }));
  on(el, 'click', '[data-apart]', (e, b) => run(b, async () => {
    const form = b.closest('form');
    await api.admin.keepApart(kind, picked(form));
    toast('Kept as different names.');
    await reload(Number(form.dataset.group));
  }));
  on(el, 'click', '[data-undo]', async (e, b) => {
    const { other, main } = data.aliases.find((a) => a.other === b.dataset.undo);
    if (await confirmBox({ title: 'Undo this?', text: `“${other}” becomes its own entry again, next to “${main}”.`, action: 'Undo' })) run(b, async () => { await api.admin.undoAlias(kind, other); toast('Separated again.'); await reload(); });
  });
  await reload();
}
