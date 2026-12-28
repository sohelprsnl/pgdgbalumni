/**
 * The connection to Supabase: login session, database functions and files.
 * Only plain fetch, so the site loads no outside library.
 */
import { PROJECT_URL, PUBLISHABLE_KEY, REVIEW } from './connection.js';
import { guarded, robotCheck } from './captcha.js';

// GitHub Pages cannot forbid other sites to show this one inside a frame and catch clicks, so the app does not start there.
if (window.top !== window.self) { document.body.textContent = 'Please open the PGD-GB IBA-DU Alumni Network in its own tab.'; throw new Error('Shown inside another page'); }

/** Errors that are safe to show to the user. `details` holds one message per form field. */
export class AppError extends Error {
  constructor(message, code = 'invalid', details = null) {
    super(message);
    this.code = code;
    this.details = details;
  }
}
export const CHECK_FIELDS = 'Please check the highlighted fields.';
export const stopOn = (errors) => { if (Object.keys(errors).length) throw new AppError(CHECK_FIELDS, 'invalid', errors); };

/* ---------- which project ---------- */

const MEMBERS = { url: PROJECT_URL, key: PUBLISHABLE_KEY };
/** The project that made this access token. A token never goes to the other one. */
function projectOf(token) {
  if (!REVIEW || !token) return MEMBERS;
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).iss.startsWith(`${REVIEW.url}/`) ? REVIEW : MEMBERS; } catch { return MEMBERS; }
}
const projectFor = (body, token) => (REVIEW && !token && String(body?.email || '').toLowerCase() === REVIEW.email ? REVIEW : projectOf(token));
/** Google has to be able to use this login again and again, so it cannot be changed. */
const REVIEW_CALLS = /^(token\?|logout)/;

/* ---------- session ---------- */

const KEY = 'pgdgb.online.session';
export const session = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  set(s) { localStorage.setItem(KEY, JSON.stringify(s)); },
  clear() { localStorage.removeItem(KEY); links.clear(); },
};
/** Keeps only what is needed from an answer of the login service. */
export const toSession = (r) => ({ access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Math.floor(Date.now() / 1000) + r.expires_in, user: { id: r.user.id, email: r.user.email } });

const ended = () => { session.clear(); return new AppError('Your session has ended. Please log in again.', 'unauthenticated'); };

/** One refresh at a time, also when several tabs are open: each refresh token works only once. */
const alone = (fn) => (navigator.locks ? navigator.locks.request('pgdgb.refresh', fn) : fn());

async function accessToken(rejected = '') {
  const usable = (s) => s && s.access_token !== rejected && s.expires_at - 30 > Date.now() / 1000;
  if (!session.get()) throw ended();
  if (usable(session.get())) return session.get().access_token;
  return alone(async () => {
    const s = session.get(); // another tab may have refreshed or logged out in the meantime
    if (!s) throw ended();
    if (usable(s)) return s.access_token;
    let r;
    try {
      r = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token }, { project: projectOf(s.access_token) });
    } catch (e) {
      if (['offline', 'server', 'rate_limited'].includes(e.code)) throw e;
      throw ended();
    }
    session.set(toSession(r));
    return r.access_token;
  });
}

/* ---------- requests ---------- */

async function send(path, { method = 'POST', body, token = '', headers = {}, project = projectOf(token) } = {}) {
  const file = body instanceof Blob;
  let res;
  try {
    res = await fetch(`${project.url}${path}`, {
      method, cache: 'no-store',
      headers: { apikey: project.key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(file ? { 'Content-Type': body.type } : body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: file || body === undefined ? body : JSON.stringify(body),
    });
  } catch {
    throw new AppError('There is no connection. Check your internet and try again.', 'offline');
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON: only the status counts */ }
  return { ok: res.ok, status: res.status, data };
}

const failed = (r) => {
  console.error('Server answer', r.status, r.data?.code || r.data?.error_code || r.data?.error || '');
  return new AppError('Something went wrong on the server. Please try again in a moment.', 'server');
};

/** Messages of the login service, in the words of this app. */
const AUTH = {
  invalid_credentials: ['The email or password is not correct.', 'bad_credentials'],
  email_not_confirmed: ['Verify your email first.', 'email_not_confirmed'],
  otp_expired: ['That code is not correct, or it has expired. Check it, or request a new one.', 'wrong_code'],
  over_email_send_rate_limit: ['Too many codes were requested. Try again in an hour.', 'rate_limited'],
  over_sms_send_rate_limit: ['Too many codes were requested. Try again in an hour.', 'rate_limited'],
  over_request_rate_limit: ['Too many attempts. Try again in a few minutes.', 'rate_limited'],
  weak_password: ['Choose a stronger password.', 'invalid', { password: 'This password is too easy to guess, or it was part of a known data leak' }],
  same_password: ['Choose a password that you do not use now.', 'same_password', { password: 'This is your current password' }],
  email_exists: ['That email is already in use. Choose another one.', 'duplicate', { email: 'Already in use' }],
  user_already_exists: ['An account already uses this email. Log in instead.', 'duplicate', { email: 'Already in use' }],
  email_address_invalid: ['Enter a valid email address.', 'invalid', { email: 'Enter a valid email address' }],
  email_address_not_authorized: ['The site cannot send emails to this address yet. Tell an administrator.', 'server'],
  captcha_failed: ['The check against robots did not work. Reload the page and try again. If it happens again, use another browser.', 'captcha'],
  user_banned: ['This account is not active. Contact the administrator.', 'inactive'],
};

/** Login service. `token` is the access token for calls about one's own account. */
export async function auth(path, body, { token, method, project = projectFor(body, token) } = {}) {
  if (project === REVIEW && !REVIEW_CALLS.test(path)) throw new AppError('This is the login for app reviewers. Its email and password stay as they are. Use them on the login page.');
  const checked = project !== REVIEW && guarded(path) ? { ...body, gotrue_meta_security: { captcha_token: await robotCheck() } } : body;
  const r = await send(`/auth/v1/${path}`, { method, body: checked, token, project });
  if (r.ok) return r.data;
  const known = AUTH[r.data?.error_code || r.data?.code];
  if (known) throw new AppError(...known);
  if (r.status === 429) throw new AppError(...AUTH.over_request_rate_limit);
  if (r.status >= 500) throw failed(r);
  console.error('Login service', r.status, r.data?.error_code || '');
  throw new AppError('This did not work. Please try again.', 'auth');
}

/** Texts written in supabase/migrations are for people. Everything the database itself says is not. */
const OWN = ['P0001', 'P0002', '22023', '23505', '42501', '54000'];
const TECHNICAL = /^(permission denied|duplicate key|new row|null value|invalid input|cannot |function |could not )/i;

function databaseError(r) {
  const { code, message = '', hint } = r.data || {};
  if (r.status === 429) return new AppError('Too many requests at the moment. Try again shortly.', 'rate_limited');
  if (code === '23514' || code === '22P02' || code === '22001') return new AppError('One of the values is not accepted. Check what you entered.');
  if (code === '42501' && TECHNICAL.test(message)) return new AppError('You do not have access to this.', 'forbidden');
  if (!OWN.includes(code) || TECHNICAL.test(message)) return failed(r);
  const text = /[.!?]$/.test(message) ? message : `${message}.`;
  if (/^(Your session has ended|Not signed in)/.test(message)) return ended();
  if (/^Please accept the Terms/.test(message)) return new AppError(text, 'terms');
  if (hint && /^[a-zA-Z.0-9]+$/.test(hint)) return new AppError(CHECK_FIELDS, code === '23505' ? 'duplicate' : 'invalid', { [hint]: text.slice(0, -1) });
  return new AppError(text, { P0002: 'not_found', 23505: 'duplicate', 42501: 'forbidden', 54000: 'rate_limited' }[code] || 'invalid');
}

/** Sends with the session, and once more with a new one when the server no longer accepts it. */
async function signed(path, options, given) {
  let token = given || await accessToken(), r = await send(path, { ...options, token });
  const old = r.status === 401 || (r.status === 400 && /jwt|exp/i.test(r.data?.message || '') && path.startsWith('/storage/'));
  if (old && !given) { token = await accessToken(token); r = await send(path, { ...options, token }); }
  return r;
}

/** Calls a function of the database. `token`: null for a visitor, or a session that is not saved yet. */
export async function rpc(name, args = {}, { token } = {}) {
  const path = `/rest/v1/rpc/${name}`, r = token === null ? await send(path, { body: args }) : await signed(path, { body: args }, token);
  if (!r.ok) throw r.status === 401 ? ended() : databaseError(r);
  return r.data;
}

/** Reads or writes a table directly. Its row rules decide. */
export async function table(path, { method = 'GET', body } = {}) {
  const r = await signed(`/rest/v1/${path}`, { method, body, headers: method === 'GET' ? {} : { Prefer: 'return=representation' } });
  if (!r.ok) throw r.status === 401 ? ended() : databaseError(r);
  return r.data;
}

/* ---------- files ---------- */

const place = (bucket, path) => `/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;

export async function upload(bucket, path, blob, { token, replace = false } = {}) {
  const r = await signed(place(bucket, path), { body: blob, headers: { 'x-upsert': String(replace) } }, token);
  if (!r.ok) throw r.status === 413 ? new AppError('This picture is too large.') : r.status >= 500 ? failed(r) : new AppError('The picture could not be saved. Please try again.', 'forbidden');
  links.forget(bucket, path);
}

/** Deletes files after the database has let go of them. A file that stays behind is only waste, so this never stops the person. */
export async function removeFiles(bucket, paths) {
  for (let i = 0; i < paths.length; i += 100) {
    const r = await signed(`/storage/v1/object/${bucket}`, { method: 'DELETE', body: { prefixes: paths.slice(i, i + 100) } }).catch(() => null);
    if (!r?.ok) console.error('Files were not deleted', bucket, paths.length);
  }
}
/** The same for the lists that the database returns: [{ bucket, path }]. */
export async function removeListed(files) {
  for (const bucket of new Set((files || []).map((f) => f.bucket))) await removeFiles(bucket, files.filter((f) => f.bucket === bucket).map((f) => f.path));
}

/** Links that work for ten minutes. They are kept for eight, so the browser does not load the same picture on every page. */
const LINK_KEY = 'pgdgb.online.links', LINK_SECONDS = 600, KEEP_SECONDS = 480;
const links = {
  read() { try { return JSON.parse(sessionStorage.getItem(LINK_KEY)) || {}; } catch { return {}; } },
  write(all) { try { sessionStorage.setItem(LINK_KEY, JSON.stringify(all)); } catch { /* only slower without it */ } },
  clear() { sessionStorage.removeItem(LINK_KEY); },
  forget(bucket, path) { const all = links.read(); delete all[`${bucket}/${path}`]; links.write(all); },
};

/** Map from path to a link. A file that the person may not see is missing from it. */
export async function signedLinks(bucket, paths, { seconds = LINK_SECONDS } = {}) {
  const wanted = [...new Set(paths.filter(Boolean))], now = Date.now() / 1000, keep = seconds === LINK_SECONDS, found = new Map();
  const known = keep ? Object.fromEntries(Object.entries(links.read()).filter(([, v]) => v.until > now)) : {};
  for (const p of wanted) if (known[`${bucket}/${p}`]) found.set(p, known[`${bucket}/${p}`].url);
  const missing = wanted.filter((p) => !found.has(p)), parts = [];
  for (let i = 0; i < missing.length; i += 100) parts.push(missing.slice(i, i + 100));
  await Promise.all(parts.map(async (part) => {
    const r = await signed(`/storage/v1/object/sign/${bucket}`, { body: { expiresIn: seconds, paths: part } });
    if (!r.ok) { console.error('No picture links', r.status); return; } // the page still works without pictures
    for (const { path, signedURL } of r.data) {
      if (!signedURL) continue;
      const url = signedURL.startsWith('/') ? `${projectOf(session.get()?.access_token).url}/storage/v1${signedURL}` : signedURL;
      found.set(path, url);
      if (keep) known[`${bucket}/${path}`] = { url, until: now + KEEP_SECONDS };
    }
  }));
  if (keep && missing.length) links.write(known);
  return found;
}

/** The small copy of a picture lies beside it: "x/avatar.jpg" and "x/avatar-small.jpg". */
export const smallPath = (path) => path.replace(/\.jpg$/, '-small.jpg');

/**
 * Replaces the path in `photo` with a link, for everyone in the list. Lists take the small copy, which saves most of the traffic.
 * Pictures from before version 1.6.0 have none, so the link of the picture itself is asked for in the same request.
 */
export async function withPhotos(people, { small = false } = {}) {
  const paths = people.map((p) => p?.photo).filter(Boolean), map = await signedLinks('avatars', small ? [...paths.map(smallPath), ...paths] : paths);
  for (const p of people) if (p?.photo) p.photo = (small && map.get(smallPath(p.photo))) || map.get(p.photo) || '';
  return people;
}

/** A smaller JPEG of a picture, for lists. */
export async function shrink(blob, width) {
  const b = await createImageBitmap(blob), scale = Math.min(1, width / b.width), c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * scale), height: Math.round(b.height * scale) });
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return new Promise((done, fail) => { c.toBlob((x) => (x ? done(x) : fail(new AppError('The picture could not be saved. Please try again.'))), 'image/jpeg', 0.82); });
}

/** A picture as the pages hold it ("data:image/jpeg;base64,…"), as a file. */
export function toBlob(dataUrl) {
  const [head, data] = dataUrl.split(','), bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: /^data:([^;]+)/.exec(head)[1] });
}

/** Tells the reviewer what this is, on every page after the login. */
if (REVIEW && projectOf(session.get()?.access_token) === REVIEW) {
  const note = Object.assign(document.createElement('p'), { textContent: 'App review login. All members shown here are invented.' });
  Object.assign(note.style, { margin: '0', padding: '6px 12px', textAlign: 'center', fontSize: '14px', background: '#142D50', color: '#fff' });
  document.body.prepend(note);
}
