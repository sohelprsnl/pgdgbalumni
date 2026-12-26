/** One event or news item, as the events page, the home page and the dashboard show it. */
import { fmtDate } from '../core/format.js';
import { html } from '../core/html.js';

const day = (iso, options) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', options);
const time = (t) => new Date(`2000-01-01T${t}:00`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const when = (p) => [day(p.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), p.time && time(p.time)].filter(Boolean).join(', ');

/** The full entry. `actions` holds the buttons of the people who may edit. */
export const postItem = (p, actions = '') => html`<li class="post" id="p-${p.id}">
  ${p.kind === 'event' ? html`<span class="post-day" aria-hidden="true"><strong>${day(p.date, { day: 'numeric' })}</strong>${day(p.date, { month: 'short' })}</span>` : ''}
  <div class="grow"><h3>${p.title}</h3><p class="muted">${p.kind === 'event' ? `${when(p)}. ${p.place}` : fmtDate(p.date)}</p>
    <p class="post-text">${p.text}</p>${p.link ? html`<p><a href="${p.link}" target="_blank" rel="noopener noreferrer">More information<span class="sr"> about ${p.title} (opens in a new tab)</span></a></p>` : ''}
    ${actions ? html`<div class="actions">${actions}</div>` : ''}</div></li>`;

/** A line with a link, for the home page and the dashboard. */
export const postLine = (p) => html`<li><a class="post-line" href="events.html#p-${p.id}"><strong>${p.title}</strong><span class="muted small block">${p.kind === 'event' ? `${when(p)}. ${p.place}` : `News, ${fmtDate(p.date)}`}</span></a></li>`;

/** The next events first, then the newest news. */
export const latest = (d, n = 4) => { const events = d.upcoming.slice(0, Math.max(n - d.news.length, Math.ceil(n / 2))); return [...events, ...d.news.slice(0, n - events.length)]; };
