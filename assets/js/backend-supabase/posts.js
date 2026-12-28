/** Events and news, straight from the table "posts". Its row rules let only the permission "posts" write. */
import { clean, parseDate, safeUrl } from '../core/format.js';
import { AppError, stopOn, table } from './client.js';
import { may, needTerms } from './members.js';

const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const order = (a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`) || a.title.localeCompare(b.title, 'en');
const toPost = (r) => ({ id: r.id, kind: r.kind, title: r.title, date: r.post_date, time: (r.post_time || '').slice(0, 5), place: r.place, text: r.body, link: r.link, createdAt: r.created_at });

export async function list() {
  const [rows, mayEdit] = await Promise.all([table('posts?select=*&order=post_date.desc&limit=500'), may('posts')]);
  const posts = rows.map(toPost), day = today(), events = posts.filter((p) => p.kind === 'event').sort(order);
  return { upcoming: events.filter((p) => p.date >= day), past: events.filter((p) => p.date < day).reverse(), news: posts.filter((p) => p.kind === 'news').sort(order).reverse(), mayEdit };
}

function check(form) {
  const errors = {}, event = form.kind === 'event', title = clean(form.title), date = parseDate(form.date) || '', time = event ? clean(form.time) : '', place = event ? clean(form.place) : '', text = String(form.text ?? '').trim();
  let link = clean(form.link);
  if (!['event', 'news'].includes(form.kind)) errors.kind = 'Choose event or news';
  if (title.length < 3) errors.title = 'Write a title';
  else if (title.length > 90) errors.title = 'Use at most 90 characters';
  if (!date) errors.date = 'Enter the date';
  else if (!event && date > today()) errors.date = 'News cannot have a date in the future';
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = 'Enter a time such as 18:30';
  if (event && place.length < 2) errors.place = 'Write where it takes place';
  else if (place.length > 120) errors.place = 'Use at most 120 characters';
  if (text.length < 10) errors.text = 'Write a short description';
  else if (text.length > 2000) errors.text = 'Use at most 2,000 characters';
  if (link) { const url = safeUrl(link); if (url && url.length <= 300) link = url; else errors.link = 'This is not a valid web address'; }
  stopOn(errors);
  return { title, post_date: date, post_time: time || null, place, body: text, link };
}

const gone = () => new AppError('This entry no longer exists.', 'not_found');

/** Adds an entry (id = null) or changes one. The kind stays as it was. */
export async function savePost(id, form) {
  await needTerms();
  const values = check(form);
  if (!id) { await table('posts', { method: 'POST', body: { kind: form.kind, ...values } }); return; }
  if (!(await table(`posts?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: values })).length) throw gone();
}

export async function deletePost(id) {
  if (!(await table(`posts?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' })).length) throw gone();
}
