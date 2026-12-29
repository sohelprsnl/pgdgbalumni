/**
 * Home (index.html): what this site is for, and what PGD-GB is. Open to visitors too.
 * Facts about the program come from IBA's own pages, listed in docs/HOME_CONTENT.md. Check them there before changing a number.
 */
import { api } from '../api.js';
import { APP } from '../config.js';
import { $, html, render } from '../core/html.js';
import { albumTile } from '../ui/album.js';
import { latest, postLine } from '../ui/posts.js';
import { mountShell } from '../ui/shell.js';

const LINKS = {
  iba: 'https://www.iba-du.edu/localhost/iba/index.php/page/view/386.html',
  notice: 'https://sicip.gov.bd/backend/assets/images/notices/20260831094518_6a954d2e42547_PGD-GB_Advertisement_draft_Final.pdf',
  apply: 'https://sicip.iba-du.edu/',
};
const out = (href, text) => html`<a href="${href}" target="_blank" rel="noopener noreferrer">${text}<span class="sr"> (opens in a new tab)</span></a>`;

const USES = [
  ['Find people', 'Search by name, batch, company or designation.'],
  ['Ask someone who knows', 'Need a supplier, a new job or advice on a problem at work? Ask a PGD-GB graduate in that field.'],
  ['Keep your own details up to date', 'You edit your own profile. Your phone number, email and address stay hidden until you switch them on.'],
  ['Look at the photos', 'Pictures from classes, ceremonies and reunions, sorted by batch and year.'],
];

const MODULES = [
  ['Management basics', 'Communication, accounting, finance, marketing and managing people. Taught by faculty of IBA and other universities.'],
  ['The garment trade', 'Merchandising, production, sourcing, compliance, sustainability and other industry topics. Taught by people who work in the industry.'],
  ['Industry attachment', 'Time inside a garment company or buying office, followed by a report.'],
];

const shell = await mountShell({ active: 'home', title: 'Home', allowPending: true, allowVisitor: true });
const { me, main } = shell;
// The text of this page needs no database, so without an answer only the numbers, posts and photos are left out.
const [data, posts] = me?.verified ? await Promise.all([api.gallery.highlights(), api.posts.list()]).catch(() => [null, null]) : [null, null];
const newest = posts ? latest(posts) : [];
const n = (v) => v.toLocaleString('en');
const join = html`<a class="btn btn-primary" href="claim.html">Claim your profile</a><a class="btn" href="register.html">Register</a>`;

/** An empty gallery is not something to announce, so a zero is left out. */
const numbers = data && [['Alumni', data.members], ['Batches', data.batches], ['Photo albums', data.albums], ['Photos', data.photos]].filter(([, v]) => v);

render(main, html`
  <section class="hero"><div><h1>${APP.name}</h1><p class="hero-kicker">${APP.tagline}</p>
      <p>For graduates of the Post Graduate Diploma in Garment Business (PGD-GB) at IBA, University of Dhaka. Look up a batchmate, see who works where, and get in touch.</p>
      <p class="hero-note">${APP.independent}</p>
      <div class="actions">${me && !me.verified ? html`<a class="btn btn-primary" href="dashboard.html">See the status of my registration</a>` : me ? html`<a class="btn btn-primary" href="directory.html">Search the directory</a><a class="btn" href="gallery.html">See the photos</a>` : join}</div></div>
    ${numbers?.length ? html`<dl class="hero-numbers">${numbers.map(([label, v]) => html`<div><dt>${label}</dt><dd>${n(v)}</dd></div>`)}</dl>`
    : me ? '' : html`<div class="hero-side"><h2>How to get in</h2><ol><li>Many graduates are already listed. Enter your email to claim your profile.</li><li>Not listed? Register with a photo of your PGD-GB student ID card.</li><li>An administrator checks the card and opens your account.</li></ol></div>`}
  </section>

  ${newest.length ? html`<section class="home-part" aria-labelledby="posts"><div class="split"><h2 id="posts">Events and news</h2><a href="events.html">See all</a></div><ul class="post-lines">${newest.map(postLine)}</ul></section>` : ''}

  <section class="home-part" aria-labelledby="why"><h2 id="why">What this site is for</h2>
    <p class="lead">After PGD-GB it is easy to lose touch with people outside your own batch. This site lists graduates from every batch in one place, so you can find them again.</p>
    <dl class="uses">${USES.map(([title, text]) => html`<div><dt>${title}</dt><dd>${text}</dd></div>`)}</dl>
  </section>

  ${data?.latest.length ? html`<section class="home-part" aria-labelledby="photos"><div class="split"><h2 id="photos">Latest photos</h2><a href="gallery.html">See all albums</a></div><div class="albums">${data.latest.map(albumTile)}</div></section>` : ''}

  <section class="home-part" aria-labelledby="what"><h2 id="what">About PGD-GB</h2>
    <p class="lead">PGD-GB is a nine-month diploma for people who manage, or want to manage, in Bangladesh's garment industry. IBA runs the course with support from the Ministry of Finance.</p>
    <dl class="facts-row"><div><dd>9 months</dd><dt>from the first class to the end</dt></div><div><dd>3 modules</dd><dt>of three months each</dt></div><div><dd>30 credits</dd><dt>in total</dt></div></dl>
    <ol class="modules">${MODULES.map(([title, text], i) => html`<li><span class="muted small">Module ${i + 1}</span><h3>${title}</h3><p>${text}</p></li>`)}</ol>
    <p class="muted small">In earlier batches the industry attachment came second and the garment trade third.</p>
    <div class="grid-2 top">
      <div class="plain-part"><h3>Class times</h3><p><strong>If you already work in the industry:</strong> Fridays and Saturdays, and some weekday evenings.</p><p><strong>If you are a fresh graduate:</strong> weekday afternoons and evenings, and some weekend days.</p></div>
      <div class="plain-part"><h3>Batch 11 as an example</h3><p>Batch 11 started in 2025 and had 108 classes: 40 in module 1, 48 in module 2 and 20 in module 3. Other batches can differ.</p></div>
      <div class="plain-part"><h3>SEIP and SICIP</h3><p>The earlier batches studied under SEIP, the Skills for Employment Investment Program. The current ones are supported by SICIP, the Skills for Industry Competitiveness and Innovation Program. Both belong to the Finance Division of the Ministry of Finance.</p></div>
      <div class="plain-part"><h3>IBA's program office</h3><p>PGD-GB Program Office<br>Library (IBA) Building, 1st floor<br>University of Dhaka, Dhaka 1000</p><p>Contact this office about the course. It does not run this site.</p><p>${out(LINKS.iba, 'PGD-GB on the IBA website')}</p></div>
    </div>
  </section>

  <section class="home-part" aria-labelledby="join"><h2 id="join">Who can apply for PGD-GB</h2>
    <p>These were the main conditions for the 2026 intake. They can change, so read the current notice first.</p>
    <ul class="bullets"><li>A bachelor's degree in any subject, with a CGPA of at least 2.50 out of 4.00</li><li>Three years of work in the garment sector, or a degree in IPE, textile or business for applicants without experience</li><li>Not older than 48 years on the day of the application</li><li>No earlier diploma under SEIP or SICIP</li></ul>
    <p>Applicants take a written test and then an interview. The tuition fee was fully waived, and participants received an allowance. Applications go to IBA, not to this site.</p>
    <p class="actions">${out(LINKS.notice, 'Read the 2026 notice (PDF)')}${out(LINKS.apply, "IBA's application website")}</p>
  </section>

  ${me ? '' : html`<section class="home-part last" aria-labelledby="did"><h2 id="did">Did you complete PGD-GB?</h2><p>Check first whether you are already listed. If not, register.</p><div class="actions">${join}</div></section>`}`);

if (location.hash) $(`#${CSS.escape(location.hash.slice(1))}`)?.scrollIntoView();
