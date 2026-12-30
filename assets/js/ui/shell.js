/** Page frame for signed-in pages: side navigation, top search, mobile tab bar and access checks. */
import { APP, MAKERS } from '../config.js';
import { api } from '../api.js';
import { $, $$, html, on, render } from '../core/html.js';
import { avatar, load, noAnswer, onSubmit, toast } from './components.js';
import { idCardField, mountIdCard } from './id-card.js';
import { icon } from './icons.js';
import { registerPwa } from './pwa.js';
import { termsStep } from './safety.js';

const NAV = [
  { key: 'home', href: 'index.html', label: 'Home', icon: 'home' },
  { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: 'grid' },
  { key: 'directory', href: 'directory.html', label: 'Directory', icon: 'users' },
  { key: 'events', href: 'events.html', label: 'Events and news', icon: 'calendar' },
  { key: 'gallery', href: 'gallery.html', label: 'Photo gallery', short: 'Gallery', icon: 'image' },
  { key: 'profile', href: 'profile.html', label: 'My profile', short: 'Profile', icon: 'user' },
  { key: 'settings', href: 'settings.html', label: 'Settings', icon: 'settings' },
  { key: 'admin', href: 'admin.html', label: 'Admin panel', icon: 'shield', admin: true },
];

/** The five ways into the directory share one entry in the menu. */
const DIRECTORY = [['people', 'directory.html', 'People'], ['batch', 'batches.html', 'Batches'], ['company', 'companies.html', 'Companies'], ['industry', 'industries.html', 'Industries'], ['career', 'careers.html', 'Career stages']];
export const directoryTabs = (active) => html`<nav class="tabs" aria-label="Directory">${DIRECTORY.map(([key, href, label]) => html`<a href="${href}" ${key === active ? html`aria-current="page"` : ''}>${label}</a>`)}</nav>`;

/** These three pages open without a login. They are plain HTML, so they also open when the database is away. */
export const legalLinks = () => html`<a href="privacy.html">Privacy policy</a> <a href="terms.html">Terms of use</a> <a href="delete-account.html">Delete account</a>`;

/**
 * Search words are often names, so they stay out of the page address: the web host and the browser history never get them.
 * They travel to the directory in this tab's own storage, and the directory then keeps them in its history entry.
 */
const SEARCH = 'pgdgb.search';
export const takeSearch = () => { const q = sessionStorage.getItem(SEARCH) || ''; sessionStorage.removeItem(SEARCH); return q; };

export const brand = () => html`<img src="assets/icons/icon.svg" alt="" width="36" height="36"><span><strong>PGD-GB IBA-DU</strong> Alumni Network</span>`;

/**
 * Draws the frame and returns { me, main }, or null when the visitor was redirected.
 * With `allowVisitor`, a visitor gets a simple public frame and `me` is null.
 * Hiding a page here is a convenience only: every backend function checks access itself.
 */
export async function mountShell({ active, title, needsAdmin = false, allowPending = false, allowVisitor = false }) {
  registerPwa();
  document.title = `${title} | ${APP.name}`;
  // Without an answer nobody knows whether the login is still good, so only a clear "no" leads to the login page.
  const me = await load($('#app'), () => api.members.me().catch((e) => { if (noAnswer(e) && !allowVisitor) throw e; return null; }));
  if (!me) {
    if (allowVisitor) return publicFrame();
    const here = location.pathname.split('/').pop() + location.search + location.hash;
    location.replace(`login.html?next=${encodeURIComponent(here)}`);
    return null;
  }
  if (needsAdmin && !me.isAdmin) { location.replace('dashboard.html'); return null; }

  const items = NAV.filter((n) => !n.admin || me.isAdmin);
  const link = (n) => html`<a href="${n.href}" class="nav-link" ${n.key === active ? html`aria-current="page"` : ''}>${icon(n.icon)}<span>${n.label}</span></a>`;

  render($('#app'), html`
    <a class="skip" href="#main">Skip to content</a>
    <aside class="sidebar" id="sidebar">
      <a class="brand" href="index.html">${brand()}</a>
      <nav aria-label="Main">${items.map(link)}</nav>
      <div class="sidebar-foot"><p class="made-by"><a href="index.html#made">Made by ${MAKERS.map((m) => m.name).join(' and ')}</a></p><button class="nav-link" data-logout>${icon('logout')}<span>Log out</span></button></div>
    </aside>
    <div class="scrim" data-menu-close></div>
    <div class="page">
      <header class="topbar">
        <button class="icon-btn only-mobile" data-menu aria-label="Open menu" aria-expanded="false" aria-controls="sidebar">${icon('menu')}</button>
        <form class="search" role="search" action="directory.html"><label class="sr" for="global-q">Search alumni</label>${icon('search')}<input id="global-q" type="search" placeholder="Search alumni" autocomplete="off"></form>
        <a class="me" href="profile.html" aria-label="My profile">${avatar(me.member, 'sm')}</a>
      </header>
      ${api.local.status().open ? html`<p class="demo-strip real-strip"><strong>Real alumni records, on this computer only.</strong> As administrator you see every detail here. Members would not. Do not share this screen.</p>` : APP.demo ? html`<p class="demo-strip">Test version. The people and events are invented, and everything stays in this browser.</p>` : ''}
      <main id="main" tabindex="-1"></main>
    </div>
    <nav class="tabbar" aria-label="Quick navigation">
      ${items.filter((n) => ['home', 'dashboard', 'directory', 'gallery', 'profile'].includes(n.key)).map((n) => html`<a href="${n.href}" ${n.key === active ? html`aria-current="page"` : ''}>${icon(n.icon)}<span>${n.short || n.label}</span></a>`)}
    </nav>`);

  const setMenu = (open) => {
    if (open === document.body.classList.contains('menu-open')) return;
    document.body.classList.toggle('menu-open', open); // also keeps the page behind from scrolling
    $('[data-menu]').setAttribute('aria-expanded', String(open));
    for (const part of [$('.page'), $('.tabbar')]) part.inert = open;
    (open ? $('.sidebar a') : $('[data-menu]')).focus();
  };
  matchMedia('(min-width: 1000px)').addEventListener('change', () => setMenu(false));
  $('[data-menu]').addEventListener('click', () => setMenu(true));
  on(document, 'click', '[data-menu-close]', () => setMenu(false));
  $('.made-by a').addEventListener('click', () => setMenu(false)); // on the home page itself nothing loads again
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  on(document, 'submit', 'form[role="search"]', (e, form) => { e.preventDefault(); sessionStorage.setItem(SEARCH, $('input', form).value.trim()); location.href = 'directory.html'; });
  $$('[data-logout]').forEach((b) => b.addEventListener('click', async () => { await api.auth.logout(); location.href = 'login.html'; }));

  const main = $('#main');
  if (me.termsDue && !allowVisitor && active !== 'settings') { termsStep(main); return null; } // leaving stays possible without accepting
  if (!me.verified && !allowPending) {
    render(main, html`<div class="empty">${icon('clock')}<h1>Your account is awaiting approval</h1>
      ${me.idCardNote && !me.idCardSent ? html`<p class="notice"><strong>An administrator asks for a new photo.</strong> ${me.idCardNote}</p>` : ''}
      <p>${me.idCardSent ? 'We have your ID card photo. An administrator will check it, and then the directory opens for you. You can fill in your profile in the meantime.' : 'Add a photo of your ID card. The directory opens after an administrator has checked it.'}</p>
      <a class="btn ${me.idCardSent ? 'btn-primary' : ''}" href="profile.html?edit=1">Complete my profile</a></div>
      <form class="card" novalidate><h2>${me.idCardSent ? 'Send a clearer photo' : 'Your ID card'}</h2>${idCardField()}<button class="btn ${me.idCardSent ? '' : 'btn-primary'}">Send photo</button></form>`);
    const form = $('form', main), idCard = mountIdCard(form);
    onSubmit(form, async () => { await api.auth.submitIdCard(idCard()); toast('Photo sent.'); setTimeout(() => location.reload(), 900); });
    return null;
  }
  return { me, main };
}

const credit = () => html`<p class="credit muted small">Made by ${MAKERS.map((m, i) => html`${i ? ' and ' : ''}<span class="maker">${m.name} (<a href="https://${m.site}" target="_blank" rel="noopener">${m.site}</a>)</span>`)}, PGD-GB Batch 11</p>`;

function publicFrame() {
  render($('#app'), html`<a class="skip" href="#main">Skip to content</a>
    <header class="public-bar"><a class="brand" href="index.html">${brand()}</a><a class="btn" href="login.html">Log in</a></header>
    ${APP.demo ? html`<p class="demo-strip">Test version. The people in it are invented, and everything stays in this browser.</p>` : ''}
    <div class="page public"><main id="main" tabindex="-1"></main></div>
    <footer class="public-foot"><p>${APP.name}<br><span class="muted small">${APP.independent}</span></p><p class="legal-links"><a href="login.html">Log in</a> ${legalLinks()}</p>${credit()}</footer>`);
  return { me: null, main: $('#main') };
}

export const pageHead = (title, text = '', actions = '') => html`<div class="page-head"><div><h1>${title}</h1>${text ? html`<p class="muted">${text}</p>` : ''}</div>${actions ? html`<div class="actions">${actions}</div>` : ''}</div>`;
