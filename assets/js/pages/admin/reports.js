/** Reports from members about a member, a photo or an entry under Events and news. */
import { api } from '../../api.js';
import { REPORT_KINDS, REPORT_OUTCOMES, REPORT_REASONS } from '../../config.js';
import { fmtDate } from '../../core/format.js';
import { $, html, on, render } from '../../core/html.js';
import { dialog, empty, onSubmit, run, toast } from '../../ui/components.js';

export async function reportsTab(el) {
  let data;
  const link = (r) => (r.exists ? { member: html`<a class="btn btn-sm" href="#members?q=${encodeURIComponent(r.memberNo)}">Open record</a>`, post: html`<a class="btn btn-sm" href="events.html#p-${r.targetId}">Open entry</a>` }[r.kind] || '' : '');
  const card = (r) => html`<li class="card request">${r.thumb ? html`<img class="report-photo" src="${r.thumb}" alt="The reported photo">` : ''}<div class="grow"><span class="tag tag-blue">${REPORT_KINDS[r.kind]}</span><h2>${r.title}</h2>
      <p><strong>${REPORT_REASONS[r.reason]}</strong></p>${r.note ? html`<p>${r.note}</p>` : ''}${r.text ? html`<p class="muted small">${r.text.slice(0, 200)}</p>` : ''}
      ${r.kind === 'photo' && r.member ? html`<p class="muted small">Photo sent by ${r.member}</p>` : ''}
      <p class="muted small">${r.own ? 'This report is about you. The sender stays hidden from you' : `Reported by ${r.reporter}`}, ${fmtDate(r.at)}${r.exists ? '' : '. It is already gone'}</p></div>
    <div class="actions">${link(r)}<button class="btn btn-primary" data-decide="${r.id}">Decide</button></div></li>`;
  const draw = async () => {
    data = await api.safety.reports();
    render(el, html`${data.open.length ? html`<p class="muted">Please decide within a few days. The person who reported stays unknown to the reported member, so do not pass the name on.</p><ul class="plain">${data.open.map(card)}</ul>` : empty('No open reports', 'Reports that members send about a profile, a photo or an entry appear here.')}
      ${data.closed.length ? html`<h2>Handled</h2><div class="card"><ul class="list">${data.closed.map((r) => html`<li class="split"><span>${r.title}<span class="muted small block">${REPORT_KINDS[r.kind]}, ${REPORT_REASONS[r.reason]}${r.answer ? `. Note: ${r.answer}` : ''}</span></span><span class="muted small">${REPORT_OUTCOMES[r.outcome]}, ${fmtDate(r.closedAt)}</span></li>`)}</ul></div>` : ''}`);
  };

  on(el, 'click', '[data-decide]', async (e, b) => {
    const r = data.open.find((x) => x.id === b.dataset.decide);
    const choice = (value, text) => html`<label class="check"><input type="radio" name="outcome" value="${value}"><span>${text}</span></label>`;
    const done = await dialog({
      title: 'Decide this report',
      body: html`<form novalidate><p>${REPORT_KINDS[r.kind]}: <strong>${r.title}</strong>. Other open reports about it are closed with the same decision.</p>
        <fieldset class="matches"><legend>What do you do?</legend>${choice('kept', 'Nothing. It does not break the rules.')}
          ${r.canRemove ? choice('removed', r.kind === 'photo' ? 'Remove the photo for everyone. This cannot be undone.' : 'Delete the entry for everyone. This cannot be undone.') : ''}
          ${r.canDeactivate ? choice('deactivated', `Deactivate the account of ${r.member}. The person is logged out and nobody sees the profile. You can reactivate it under Members.`) : ''}
          ${choice('handled', 'I handled it another way, for example with a message or a correction.')}</fieldset>
        <div class="field"><label for="d-note">Note for administrators <span class="muted">(optional)</span></label><textarea id="d-note" name="answer" rows="2" maxlength="300"></textarea></div>
        <div class="actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Save decision</button></div></form>`,
      setup: (d, close) => onSubmit($('form', d), async (v) => {
        if (!v.outcome) { toast('Choose what you do.', 'error'); return; }
        await api.safety.decide(r.id, v.outcome, v.answer);
        close(true);
      }),
    });
    if (done) { toast('Decision saved.'); await run(null, draw); }
  });
  await draw();
}
