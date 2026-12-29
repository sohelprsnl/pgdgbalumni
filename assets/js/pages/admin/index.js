/** Admin panel: one page with a tab per tool. Each tool lives in its own module. */
import { $, $$, html, render } from '../../core/html.js';
import { loadFailed } from '../../ui/components.js';
import { mountShell, pageHead } from '../../ui/shell.js';
import { overview } from './overview.js';
import { membersTab } from './members.js';
import { duplicatesTab, requestsTab } from './review.js';
import { photosTab } from './photos.js';
import { reportsTab } from './reports.js';
import { importTab } from './import.js';
import { batchesTab, companiesTab, listsTab } from './lists.js';
import { namesTab } from './names.js';
import { auditTab, rolesTab, settingsTab } from './system.js';

import { api } from '../../api.js';
import { ROLE_LABEL } from '../../config.js';

/** key: [label, function that draws it, permission it needs] */
const ALL_TABS = {
  overview: ['Overview', overview, 'view'], ...(api.local.status().open ? { source: ['Workbook check', async (...a) => (await import('./source.js')).sourceTab(...a), 'source'] } : {}), members: ['Members', membersTab, 'view'], requests: ['Requests', requestsTab, 'registrations'], photos: ['Photos', photosTab, 'gallery'], reports: ['Reports', reportsTab, 'reports'], import: ['Import', importTab, 'import'],
  duplicates: ['Duplicates', duplicatesTab, 'duplicates'], batches: ['Batches', batchesTab, 'batches'], companies: ['Companies', companiesTab, 'lists'], lists: ['Lists', listsTab, 'lists'], names: ['Similar names', namesTab, 'lists'],
  roles: ['Roles', rolesTab, 'roles'], settings: ['Settings', settingsTab, 'settings'], audit: ['Audit log', auditTab, 'audit'],
};

const shell = await mountShell({ active: 'admin', title: 'Admin panel', needsAdmin: true });
if (shell) {
  const TABS = Object.fromEntries(Object.entries(ALL_TABS).filter(([, [, , need]]) => shell.me.can.includes(need)));
  render(shell.main, html`${pageHead('Admin panel', `Your level: ${ROLE_LABEL[shell.me.role]}. ${shell.me.can.includes('members') ? 'You see complete records here' : 'You see member records here, without private details'}. Important changes are written to the audit log.`)}
    <nav class="tabs" aria-label="Admin tools">${Object.entries(TABS).map(([k, [label]]) => html`<a href="#${k}" data-tab="${k}">${label}</a>`)}</nav><div id="panel"></div>`);
  const open = async () => {
    // Hash form: #members?status=unclaimed
    const [name, query] = location.hash.slice(1).split('?');
    const key = TABS[name] ? name : 'overview';
    $$('[data-tab]').forEach((a) => { if (a.dataset.tab === key) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'center' }); } else a.removeAttribute('aria-current'); });
    // A fresh element per tab drops the previous tab's listeners.
    const panel = Object.assign(document.createElement('div'), { id: 'panel' });
    $('#panel').replaceWith(panel);
    try {
      await TABS[key][1](panel, new URLSearchParams(query || ''), shell.me);
    } catch (e) {
      await loadFailed(panel, e);
      open(); // from the start, because the tool may have connected some of its buttons already
    }
  };
  window.addEventListener('hashchange', open);
  open();
}
