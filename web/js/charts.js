/**
 * GoRide · Gráficas SVG generadas en el cliente (sin librerías externas)
 * Cada gráfica incluye role="img", aria-label y una tabla sr-only equivalente.
 */
'use strict';
window.GRCharts = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const fmt = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');

  function niceMax(v) {
    if (v <= 10) return 10;
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / pow;
    const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return nice * pow;
  }
  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, str, cls, anchor) {
    const t = el('text', { x, y, class: cls || 'axis-label', 'text-anchor': anchor || 'middle' }, parent);
    t.textContent = str;
    return t;
  }
  function srTable(container, caption, headers, rows) {
    const wrap = document.createElement('div');
    wrap.className = 'sr-only';
    wrap.innerHTML = `<table><caption>${caption}</caption><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    container.appendChild(wrap);
  }
  function clear(container) { while (container.firstChild) container.removeChild(container.firstChild); }

  /** Barras verticales */
  function barChart(container, opts) {
    clear(container);
    const { labels, values, unit = '', goal = null, goalLabel = '', decimals = 1, barClass = null, ariaLabel = 'Gráfica de barras' } = opts;
    const maxV = niceMax(Math.max(...values, goal || 0) * 1.08);
    const W = Math.max(320, labels.length * 64 + 46), H = 210;
    const mL = 36, mR = 6, mT = goal ? 20 : 12, mB = 30;
    const iw = W - mL - mR, ih = H - mT - mB;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel, preserveAspectRatio: 'xMidYMid meet' });
    container.appendChild(svg);

    for (let i = 0; i <= 4; i++) {
      const v = (maxV / 4) * i, y = mT + ih - (ih * v) / maxV;
      el('line', { x1: mL, y1: y, x2: W - mR, y2: y, class: 'grid-line' }, svg);
      text(svg, mL - 4, y + 3, String(Math.round(v)), 'axis-label', 'end');
    }
    const slot = iw / labels.length, bw = Math.min(38, slot * 0.58);
    labels.forEach((lab, i) => {
      const v = values[i], x = mL + slot * i + (slot - bw) / 2;
      const h = (ih * v) / maxV, y = mT + ih - h;
      const cls = barClass ? (typeof barClass === 'function' ? barClass(v, i) : barClass[i]) : 'bar-fill';
      el('rect', { x, y, width: bw, height: Math.max(h, 1), rx: 5, class: cls || 'bar-fill' }, svg);
      text(svg, x + bw / 2, y - 4, fmt(v, decimals) + (unit ? unit : ''), 'value-label');
      text(svg, x + slot / 2, H - mB + 14, lab, 'axis-label');
    });
    if (goal != null) {
      const gy = mT + ih - (ih * goal) / maxV;
      el('line', { x1: mL, y1: gy, x2: W - mR, y2: gy, class: 'goal-line' }, svg);
      text(svg, W - mR, gy - 4, goalLabel || ('Meta ' + goal), 'goal-label', 'end');
    }
    srTable(container, ariaLabel, ['Categoría', 'Valor'], labels.map((l, i) => [l, fmt(values[i], decimals) + unit]));
  }

  /** Barras horizontales */
  function hBarChart(container, opts) {
    clear(container);
    const { labels, values, unit = '', max = null, badIndex = [], ariaLabel = 'Gráfica de barras horizontales' } = opts;
    const maxV = max || niceMax(Math.max(...values, 1));
    const W = 340, rowH = 30, H = labels.length * rowH + 8, mL = 46, mR = 34;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel });
    container.appendChild(svg);
    labels.forEach((lab, i) => {
      const y = i * rowH + 4, v = values[i];
      const w = ((W - mL - mR) * v) / maxV;
      text(svg, mL - 6, y + rowH / 2 + 3, lab, 'axis-label', 'end');
      el('rect', { x: mL, y: y + 4, width: Math.max(w, v > 0 ? 3 : 0), height: rowH - 12, rx: 4, class: badIndex.includes(i) ? 'bar-fill bad' : 'bar-fill' }, svg);
      text(svg, mL + w + 6, y + rowH / 2 + 3, fmt(v, 0) + unit, 'value-label', 'start');
    });
    srTable(container, ariaLabel, ['Categoría', 'Valor'], labels.map((l, i) => [l, fmt(values[i], 0) + unit]));
  }

  /** Dona */
  function donutChart(container, opts) {
    clear(container);
    const { segments, centerLabel = '', centerValue = '', ariaLabel = 'Gráfica de dona' } = opts;
    const total = segments.reduce((a, s) => a + s.value, 0) || 1;
    const W = 210, H = 170, cx = 105, cy = 78, r = 52, CIRC = 2 * Math.PI * r;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel });
    container.appendChild(svg);
    el('circle', { cx, cy, r, fill: 'none', 'stroke-width': 26, class: 'donut-bg' }, svg);
    let offset = 0;
    segments.forEach(s => {
      const frac = s.value / total, len = frac * CIRC;
      el('circle', {
        cx, cy, r, fill: 'none', 'stroke-width': 26, stroke: s.color,
        'stroke-dasharray': `${Math.max(len - 1.5, 0)} ${CIRC - Math.max(len - 1.5, 0)}`,
        'stroke-dashoffset': -offset, transform: `rotate(-90 ${cx} ${cy})`,
      }, svg);
      offset += len;
    });
    const t1 = el('text', { x: cx, y: cy + 2, class: 'value-label', 'font-size': 19, 'text-anchor': 'middle' }, svg);
    t1.textContent = centerValue;
    const t2 = el('text', { x: cx, y: cy + 17, class: 'axis-label', 'text-anchor': 'middle' }, svg);
    t2.textContent = centerLabel;
    srTable(container, ariaLabel, ['Segmento', 'Valor'], segments.map(s => [s.label, String(s.value)]));
  }

  return { barChart, hBarChart, donutChart };
})();
