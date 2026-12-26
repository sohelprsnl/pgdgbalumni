/**
 * Small dependency-free charts. Every chart shows one series, so it uses one
 * colour, needs no legend, and prints its values as text beside the marks.
 */
import { $, $$, html, render } from '../core/html.js';
import { applyWidths } from './components.js';

/** Horizontal bars. With `href`, each row opens the matching member list. */
export function barChart(el, rows, { unit = 'members', href } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((n, r) => n + r.value, 0);
  render(el, rows.length ? html`<ul class="bars">${rows.map((r) => {
    const inner = html`<span class="bar-label">${r.label}</span><span class="bar-track"><span class="bar" data-width="${(r.value / max) * 100}"></span></span><span class="bar-value">${r.value}</span>`;
    const tip = `${r.label}: ${r.value} ${unit} (${Math.round((r.value / total) * 100) || 0}%)`;
    return html`<li>${href ? html`<a class="bar-row" href="${href(r)}" title="${tip}">${inner}</a>` : html`<span class="bar-row" title="${tip}">${inner}</span>`}</li>`;
  })}</ul>` : html`<p class="muted">No data yet.</p>`);
  applyWidths(el);
}

/** Cumulative line with a crosshair for mouse, touch and keyboard, plus a table of the same values. */
export function lineChart(el, rows, { name }) {
  const W = 640, H = 220, L = 34, R = 14, T = 14, B = 28;
  const max = Math.max(4, ...rows.map((r) => r.value));
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * 4;
  const x = (i) => L + (i * (W - L - R)) / Math.max(1, rows.length - 1);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const path = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.value).toFixed(1)}`).join('');
  render(el, html`<div class="line-wrap" tabindex="0" role="group" aria-label="${name}. Use the left and right arrow keys to read values.">
    <svg viewBox="0 0 ${W} ${H}" class="line-chart" aria-hidden="true">
      ${[0, 1, 2, 3, 4].map((n) => html`<line class="grid" x1="${L}" x2="${W - R}" y1="${y(n * step)}" y2="${y(n * step)}"/><text x="${L - 8}" y="${y(n * step) + 4}" text-anchor="end">${n * step}</text>`)}
      ${rows.map((r, i) => (i % 2 ? '' : html`<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${r.label}</text>`))}
      <path class="area" d="${path}L${x(rows.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z"/><path class="line" d="${path}"/>
      <line class="cross" y1="${T}" y2="${H - B}" visibility="hidden"/><circle class="dot" r="5" visibility="hidden"/>
    </svg><div class="tip" hidden></div></div>
    <details class="table-view"><summary>Show as table</summary><table><thead><tr><th>Month</th><th>New</th><th>Total</th></tr></thead><tbody>${rows.map((r) => html`<tr><td>${r.label}</td><td>${r.added}</td><td>${r.value}</td></tr>`)}</tbody></table></details>`);

  const wrap = $('.line-wrap', el), svg = $('svg', el), cross = $('.cross', el), dot = $('.dot', el), tip = $('.tip', el);
  let at = rows.length - 1;
  const show = (i) => {
    at = Math.max(0, Math.min(rows.length - 1, i));
    const r = rows[at], cx = x(at), cy = y(r.value);
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx);
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy);
    for (const m of [cross, dot]) m.setAttribute('visibility', 'visible');
    render(tip, html`<strong>${r.value} members</strong><span>${r.label}, ${r.added} new</span>`);
    tip.hidden = false;
    const scale = svg.clientWidth / W;
    tip.style.left = `${Math.max(60, Math.min(svg.clientWidth - 60, cx * scale))}px`;
    tip.style.top = `${cy * scale}px`;
    tip.classList.toggle('below', cy < 70);
  };
  const hide = () => { for (const m of [cross, dot]) m.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  svg.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect();
    show(Math.round((((e.clientX - box.left) / box.width) * W - L) / ((W - L - R) / Math.max(1, rows.length - 1))));
  });
  svg.addEventListener('pointerleave', hide);
  wrap.addEventListener('focus', () => show(at));
  wrap.addEventListener('blur', hide);
  wrap.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); show(at + d); }
  });
}

/** Vertical columns for a short ordered scale. */
export function columnChart(el, rows, { unit = 'members' } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  render(el, html`<ul class="cols">${rows.map((r) => html`<li title="${r.label}: ${r.value} ${unit}"><span class="col-value">${r.value}</span><span class="col-track"><span class="col" data-height="${(r.value / max) * 100}"></span></span><span class="col-label">${r.label}</span></li>`)}</ul>`);
  $$('[data-height]', el).forEach((c) => { c.style.height = `${c.dataset.height}%`; });
}
