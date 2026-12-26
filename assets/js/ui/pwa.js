/** Service worker registration and the install prompt. */
let promptEvent = null;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn(installState()));

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; tell(); });
window.addEventListener('appinstalled', () => { promptEvent = null; tell(); });

export function registerPwa() {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('service-worker.js').catch((e) => console.warn('Offline support is unavailable:', e.message));
  }
}

/** installed | ready (the browser can show its prompt) | ios | manual */
export function installState() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'installed';
  if (promptEvent) return 'ready';
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'manual';
}

export const onInstallChange = (fn) => { listeners.add(fn); fn(installState()); };

export async function install() {
  if (!promptEvent) return;
  const e = promptEvent;
  promptEvent = null;
  await e.prompt();
  tell();
}
