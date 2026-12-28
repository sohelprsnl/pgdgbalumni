/** Photo gallery. The files are in a private bucket, and every link stops working after ten minutes. */
import { GALLERY_TYPES, LIMITS } from '../config.js';
import { clean, compareBatch, parseDate } from '../core/format.js';
import { AppError, removeFiles, rpc, session, signedLinks, smallPath, stopOn, upload } from './client.js';
import { needTerms } from './members.js';
import { needId } from './shared.js';

const linksFor = (paths) => signedLinks('gallery', paths);
async function covers(albums) {
  const map = await linksFor(albums.map((a) => a.cover));
  return albums.map((a) => ({ ...a, cover: map.get(a.cover) || '' }));
}
async function pictures(photos) {
  const map = await linksFor(photos.flatMap((p) => [p.small, p.path])); // photos from before version 1.6.0 have no small copy
  return photos.map(({ path, small, ...p }) => ({ ...p, thumb: map.get(small) || map.get(path) || '', full: map.get(path) || '' }));
}
const drop = (paths) => (paths?.length ? removeFiles('gallery', paths) : undefined);

/* ---------- members ---------- */

export async function albums() {
  const r = await rpc('gallery_home');
  return {
    ...r, albums: await covers(r.albums), batches: [...new Set(r.albums.map((a) => a.batchNumber).filter(Boolean))].sort(compareBatch),
    years: [...new Set(r.albums.map((a) => a.date.slice(0, 4)))].sort().reverse(),
  };
}

export async function album(id) {
  const a = await rpc('gallery_album', { p_album: needId(id, 'This album no longer exists.') });
  return { ...a, photos: await pictures(a.photos) };
}

export async function highlights() {
  const r = await rpc('gallery_highlights');
  return { ...r, latest: await covers(r.latest) };
}

/** Checks the description of an album. Members and administrators use the same rules. */
function checkAlbum(form) {
  const errors = {}, title = clean(form.title), date = parseDate(form.date), d = new Date(), today = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  if (title.length < 3) errors.title = 'Give the album a name, for example the event';
  if (title.length > 90) errors.title = 'Use at most 90 characters';
  if (!Object.hasOwn(GALLERY_TYPES, form.type)) errors.type = 'Choose what kind of event it was';
  if (!date) errors.date = 'Enter the day of the event';
  else if (date > today) errors.date = 'This day is in the future';
  return { errors, values: { title, type: form.type, date, batchNumber: String(form.batchNumber || '') } };
}

/** `chosen` holds the prepared photos as { blob, small, w, h }. The small copy is for lists and covers. */
export async function sendPhotos(form, chosen) {
  await needTerms();
  const { errors, values } = form.albumId ? { errors: {}, values: null } : checkAlbum(form);
  if (!chosen?.length) errors.files = 'Choose at least one photo';
  else if (chosen.length > LIMITS.photosPerRequest) errors.files = `Send at most ${LIMITS.photosPerRequest} photos at a time`;
  else if (chosen.some((c) => c.blob?.type !== 'image/jpeg' || c.blob.size > LIMITS.photoStoredBytes)) errors.files = 'One of these photos cannot be used';
  if (!form.agreed) errors.agreed = 'Please confirm this before sending';
  stopOn(errors);
  const folder = session.get()?.user.id, photos = chosen.map(({ w, h }) => ({ id: crypto.randomUUID(), w, h })), path = (p) => `${folder}/${p.id}.jpg`;
  if (!folder) throw new AppError('Your session has ended. Please log in again.', 'unauthenticated');
  try {
    await Promise.all(photos.flatMap((p, i) => [upload('gallery', path(p), chosen[i].blob), ...(chosen[i].small ? [upload('gallery', smallPath(path(p)), chosen[i].small)] : [])]));
    await rpc('gallery_send', { p: { ...(values ? { album: values } : { albumId: form.albumId }), caption: clean(form.caption), agreed: true, photos } });
  } catch (e) {
    await drop(photos.map(path).flatMap((p) => [p, smallPath(p)])); // nothing half sent stays behind
    throw e;
  }
  return { count: photos.length };
}

export const withdraw = async (id) => { await drop(await rpc('gallery_withdraw', { p_request: id })); };

/** Anyone in a photo can ask to have it taken down. */
export async function askRemoval(photoId, reason) {
  if (clean(reason).length < 5) stopOn({ reason: 'Tell the administrator why' });
  await rpc('gallery_ask_removal', { p_photo: photoId, p_reason: clean(reason) });
}

/* ---------- administrators ---------- */

export async function manage() {
  const r = await rpc('admin_gallery');
  return { ...r, open: await Promise.all(r.open.map(async (q) => ({ ...q, photos: await pictures(q.photos) }))), albums: await covers(r.albums) };
}

/** For an upload, `keep` lists the photos to add. `albumId` sends them to an existing album, otherwise `album` corrects the new one. */
export async function decide(id, approve, { keep = [], albumId = '', album: form, caption, note = '' } = {}) {
  let fresh = null;
  if (approve && form && !albumId) {
    const { errors, values } = checkAlbum(form);
    stopOn(errors);
    fresh = values;
  }
  await drop(await rpc('admin_gallery_decide', { p_request: id, p_approve: approve, p_keep: keep, p_album: albumId || null, p_new: fresh, p_caption: caption === undefined ? null : clean(caption), p_note: clean(note) }));
}

export const removePhoto = async (id) => { await drop(await rpc('admin_gallery_remove', { p_photo: id })); };

export async function saveAlbum(id, form) {
  const { errors, values } = checkAlbum(form);
  stopOn(errors);
  await rpc('admin_gallery_save_album', { p_album: id, p: { ...values, description: clean(form.description).slice(0, 300) } });
}
export const deleteAlbum = async (id) => { await drop(await rpc('admin_gallery_delete_album', { p_album: id })); };
