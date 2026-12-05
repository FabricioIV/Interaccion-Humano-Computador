/**
 * GoRide · Mapa SVG estilizado de Lima (sin tiles externos ni dependencias)
 * Dibuja calles, ruta entre puntos y marcadores A/B, conductores cercanos,
 * puntos seleccionables y zoom básico.
 */
'use strict';
window.GRMap = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  // Coordenadas estilizadas en el lienzo 640×420 (el cálculo real usa lat/lng del backend)
  const POINTS = {
    'upn-oli': { x: 150, y: 92, label: 'UPN · Los Olivos' },
    'upn-brena': { x: 300, y: 198, label: 'UPN · Breña' },
    'upn-ate': { x: 508, y: 105, label: 'UPN · Ate' },
    'upn-chorrillos': { x: 245, y: 372, label: 'UPN · Chorrillos' },
    'cp-lima': { x: 332, y: 208, label: 'Centro de prácticas' },
    'jorge-chavez': { x: 88, y: 172, label: 'Aeropuerto Jorge Chávez' },
    'miraflores': { x: 322, y: 348, label: 'Miraflores' },
    'san-borja': { x: 482, y: 163, label: 'Av. Javier Prado E.' },
    'san-isidro': { x: 418, y: 258, label: 'San Isidro' },
    'san-miguel': { x: 208, y: 163, label: 'Plaza San Miguel' },
    'lince': { x: 368, y: 190, label: 'Lince' },
    'callao': { x: 76, y: 128, label: 'Plaza Grau' },
    'surco': { x: 516, y: 330, label: 'Surco · Primavera' },
  };

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const routeD = (a, b) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, bow = Math.min(60, len * 0.22);
    return `M${a.x},${a.y} Q${mx + nx * bow},${my + ny * bow} ${b.x},${b.y}`;
  };

  function base(svg) {
    el('rect', { x: 0, y: 0, width: 640, height: 420, fill: '#E4F0EC' }, svg);
    // parques
    el('ellipse', { cx: 500, cy: 80, rx: 95, ry: 48, fill: '#CDE7D6' }, svg);
    el('ellipse', { cx: 105, cy: 330, rx: 80, ry: 55, fill: '#CDE7D6' }, svg);
    el('ellipse', { cx: 330, cy: 60, rx: 70, ry: 32, fill: '#D8EDDE' }, svg);
    // río (Rímac) – franja
    el('path', { d: 'M-20,262 C140,240 260,300 420,282 C520,270 600,300 660,288', stroke: '#CBE3EE', 'stroke-width': 26, fill: 'none', 'stroke-linecap': 'round' }, svg);
    // diagonales principales (estética del wireframe)
    el('path', { d: 'M-30,378 L672,88', stroke: '#FFFFFF', 'stroke-width': 30, fill: 'none' }, svg);
    el('path', { d: 'M-30,378 L672,88', stroke: '#DDE8E4', 'stroke-width': 2, fill: 'none', 'stroke-dasharray': '10 12' }, svg);
    el('path', { d: 'M-30,118 L672,398', stroke: '#FFFFFF', 'stroke-width': 22, fill: 'none' }, svg);
    // avenidas
    [90, 170, 255, 345].forEach(y => el('path', { d: `M-20,${y} H660`, stroke: '#FFFFFF', 'stroke-width': 14, fill: 'none' }, svg));
    [140, 330, 470].forEach(x => el('path', { d: `M${x},-20 V440`, stroke: '#FFFFFF', 'stroke-width': 14, fill: 'none' }, svg));
    // etiquetas de vías
    const label = (x, y, txt, rotate) => {
      const t = el('text', { x, y, class: 'map-road-label', transform: rotate ? `rotate(${rotate} ${x} ${y})` : '' }, svg);
      t.textContent = txt;
    };
    label(500, 152, 'Av. Javier Prado', -25);
    label(178, 300, 'Av. Arequipa', -25);
    label(140, 46, 'N ↑', 0);
    // brújula
    const g = el('g', { transform: 'translate(596,26)' }, svg);
    el('circle', { cx: 0, cy: 0, r: 15, fill: '#FFFFFF', stroke: '#9FB8B4' }, g);
    const t = el('text', { x: 0, y: 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: '#05302F' }, g);
    t.textContent = 'N';
  }

  function render(container, opts = {}) {
    const W = 640, H = 420;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.ariaLabel || 'Mapa de Lima con la ruta y conductores cercanos', preserveAspectRatio: 'xMidYMid slice' });
    container.innerHTML = '';
    base(svg);

    const o = opts.originId && POINTS[opts.originId] ? POINTS[opts.originId] : POINTS['upn-oli'];
    const d = opts.destinationId && POINTS[opts.destinationId] ? POINTS[opts.destinationId] : null;
    const dEff = d || (opts.placeholderDestination || POINTS['cp-lima']);

    // Conductores cercanos
    (opts.drivers || []).forEach(dr => {
      const p = POINTS[dr.at] || { x: dr.x, y: dr.y };
      if (!p) return;
      const g = el('g', { transform: `translate(${p.x},${p.y})` }, svg);
      el('rect', { x: -9, y: -6, width: 18, height: 12, rx: 4, fill: dr.adaptado ? '#00808F' : '#05302F' }, g);
      el('rect', { x: -5, y: -9, width: 10, height: 6, rx: 2, fill: dr.adaptado ? '#00808F' : '#05302F' }, g);
      el('circle', { cx: -5, cy: 7, r: 2.2, fill: '#111' }, g);
      el('circle', { cx: 5, cy: 7, r: 2.2, fill: '#111' }, g);
      const tt = el('title', {}, g); tt.textContent = `${dr.nombre} · ${dr.carro} · ${dr.etaMin} min`;
    });

    // Ruta
    const pathD = routeD(o, dEff);
    if (d) {
      el('path', { d: pathD, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 11, 'stroke-linecap': 'round', opacity: 0.9 }, svg);
      el('path', { id: 'gr-route-path', d: pathD, fill: 'none', stroke: '#2E6BFF', 'stroke-width': 6, 'stroke-linecap': 'round' }, svg);
    } else {
      el('path', { id: 'gr-route-path', d: pathD, fill: 'none', stroke: '#2E6BFF', 'stroke-width': 4, 'stroke-dasharray': '2 10', 'stroke-linecap': 'round' }, svg);
    }

    // Marcador A (origen)
    const ga = el('g', { class: 'pin-a', transform: `translate(${o.x},${o.y})` }, svg);
    el('circle', { cx: 0, cy: 0, r: 13, fill: '#05302F', stroke: '#FFFFFF', 'stroke-width': 2.5 }, ga);
    const ta = el('text', { x: 0, y: 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: '#FFFFFF' }, ga);
    ta.textContent = 'A';

    // Marcador B (destino)
    const gb = el('g', { class: 'pin-b', transform: `translate(${dEff.x},${dEff.y})` }, svg);
    el('circle', { cx: 0, cy: 0, r: 13, fill: '#2E6BFF', stroke: '#FFFFFF', 'stroke-width': 2.5, opacity: d ? 1 : 0.75 }, gb);
    const tb = el('text', { x: 0, y: 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: '#FFFFFF' }, gb);
    tb.textContent = 'B';

    // Vehículo animado (modo seguimiento)
    if (opts.animateCar) {
      const car = el('g', {}, svg);
      el('circle', { cx: 0, cy: 0, r: 10, fill: '#00A88F', stroke: '#FFFFFF', 'stroke-width': 2.5 }, car);
      const tc = el('text', { x: 0, y: 4, 'text-anchor': 'middle', 'font-size': 11, fill: '#03211D', 'font-weight': 800 }, car);
      tc.textContent = '▲';
      const anim = el('animateMotion', { dur: (opts.carDuration || 14) + 's', repeatCount: 'indefinite', rotate: 'auto', path: pathD }, car);
      anim.setAttribute('keyPoints', '0;1'); anim.setAttribute('keyTimes', '0;1'); anim.setAttribute('calcMode', 'linear');
    }

    // Punto de usuario pulsante (si origen = ubicación actual)
    if (opts.pulseAtOrigin) {
      el('circle', { cx: o.x, cy: o.y, r: 22, fill: '#00808F', opacity: 0.22 }, svg);
    }

    // Puntos seleccionables ("marcar destino en el mapa")
    if (opts.selectable) {
      Object.entries(POINTS).forEach(([id, p]) => {
        if (id === opts.originId) return;
        const c = el('circle', { cx: p.x, cy: p.y, r: 8, fill: '#FFFFFF', stroke: '#00808F', 'stroke-width': 2, class: 'map-point', tabindex: 0, role: 'button', 'aria-label': 'Elegir destino: ' + p.label }, svg);
        const tt = el('title', {}, c); tt.textContent = p.label;
        const pick = () => opts.onSelect && opts.onSelect(id);
        c.addEventListener('click', pick);
        c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
    }

    container.appendChild(svg);

    // Zoom básico (controles creados por el propio helper)
    if (opts.zoomable) {
      let scale = 1;
      const setZoom = (s) => {
        scale = Math.min(2.4, Math.max(1, s));
        const vw = W / scale, vh = H / scale;
        svg.setAttribute('viewBox', `${(W - vw) / 2} ${(H - vh) / 2} ${vw} ${vh}`);
      };
      const zoomBox = document.createElement('div');
      zoomBox.className = 'map-zoom';
      zoomBox.innerHTML = '<button type="button" data-zoom="in" aria-label="Acercar mapa">+</button><button type="button" data-zoom="out" aria-label="Alejar mapa">−</button>';
      zoomBox.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => setZoom(scale + (btn.dataset.zoom === 'in' ? 0.5 : -0.5))));
      container.appendChild(zoomBox);
    }
    return { svg, routeD: pathD };
  }

  return { render, POINTS };
})();
