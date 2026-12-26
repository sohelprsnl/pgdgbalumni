/**
 * Protection against robots with Cloudflare Turnstile. The login service checks the answer, not this page.
 * Most people see nothing. When Cloudflare is not sure, a small box appears at the bottom of the page.
 * Without a key in connection.js nothing is loaded from Cloudflare.
 */
import { CAPTCHA_KEY } from './connection.js';

const ADDRESS = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** The calls that send an email or try a password. The login service asks for an answer with these only. */
const GUARDED = /^(signup|otp|recover|resend|token\?grant_type=password)$/;
export const guarded = (path) => !!CAPTCHA_KEY && GUARDED.test(path);

let script;
const load = () => (script ||= new Promise((done, fail) => {
  const s = Object.assign(document.createElement('script'), { src: ADDRESS, async: true, onload: () => done(window.turnstile), onerror: () => { script = null; s.remove(); fail(new Error('Turnstile did not load')); } });
  document.head.append(s);
}));

/** A new answer for one call, or an empty text when there is none. Then the login service decides. */
export async function robotCheck() {
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'fixed', left: '50%', bottom: '16px', transform: 'translateX(-50%)', zIndex: '1000' });
  let turnstile, id;
  try {
    turnstile = await load();
    document.body.append(box);
    return await new Promise((done) => {
      const none = () => { done(''); return true; };
      id = turnstile.render(box, { sitekey: CAPTCHA_KEY, appearance: 'interaction-only', callback: done, 'error-callback': none, 'timeout-callback': none, 'unsupported-callback': none });
      setTimeout(none, 120000);
    });
  } catch (e) {
    console.error(e.message);
    return '';
  } finally {
    if (id) turnstile.remove(id);
    box.remove();
  }
}
