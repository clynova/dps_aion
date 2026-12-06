/* eslint-disable */
// @ts-nocheck -- port directo de assets/raid.js (web estática). Mismo código de dibujo; solo cambia la entrada:
// los datos llegan como parámetros (desde la base) en vez de pedirse con fetch. Ver docs/adr/0003-port-de-paginas.md.
import * as d3 from 'd3';

/** Dibuja la raid en su plantilla (components/raid/PlantillaRaid.tsx). Devuelve la función que la desmonta. */
export function montarRaid({ D, A, N, soloEs, T, LANG, LOC, rutaPerfil }) {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const nf = new Intl.NumberFormat(LOC, { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat(LOC, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const cmp = new Intl.NumberFormat(LOC, { notation: 'compact', maximumFractionDigits: 1 });
  const int = (v) => nf.format(Number(v));
  const pct = (v) => nf1.format(Number(v)) + (LANG === 'es' ? ' %' : '%');
  const compact = (v) => cmp.format(Number(v));
  const k = (v) => nf.format(Math.round(Number(v) / 1000)) + 'k';
  const ONE_SHOT = Number(A.one_shot) || 100000;
  const zonas = A.zonas || {};
  // Nombre visible de una habilidad: apodo puesto a mano > nombre de Questlog > número
  const skName = (id) => (id ? ((N.apodos || {})[id] || (N.habilidades || {})[id] || String(id)) : T('nodata'));
  // Qué hace el ataque, del glosario (semilla o lo que escriba el grupo): una línea más en los tooltips
  const skDesc = (id) => (id && (N.descripciones || {})[id]) || null;
  const descLine = (id) => { const d = skDesc(id); return d ? [{ cls: 'rx-tip-desc', texto: d }] : []; };
  const orgName = (o) => (o === 'jefe' ? D.meta.jefe : o ? ((N.npcs || {})[o] || T('npc', { id: o })) : T('unknownOrigin'));
  const className = (r) => (r.clase_id ? T('class.' + r.clase_id) : r.clase);
  // Icono de la habilidad en el CDN de questlog.gg (solo las que tienen uno propio)
  const iconUrl = (id) => { const p = (N.iconos || {})[id]; return p ? `https://cdn.questlog.gg/aion-2/assets/Game/UI/Resource/Texture/${p}.webp` : null; };
  const iconImg = (id, size = 20) => {
    const u = iconUrl(id); if (!u) return null;
    const img = el('img', 'rx-icon'); img.src = u; img.alt = skName(id); img.title = skName(id);
    img.width = size; img.height = size; img.decoding = 'async';
    img.addEventListener('error', () => img.remove());
    return img;
  };
  const idLabel = (id) => ((N.apodos || {})[id] || (N.habilidades || {})[id] ? skName(id) : (N.npcs || {})[id] ? orgName(id) : null);
  const M = D.meta, R = D.resumen;
  const npcName = (npc, fallback) => (N.npcs || {})[npc] || fallback;
  M.jefe = npcName(M.npc, M.jefe);
  (D.otros || []).forEach((o) => { o.jefe = npcName(o.npc, o.jefe); });
  const fecha = new Date(M.fecha);
  const fechaTxt = fecha.toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' });

  // Texto con **negritas** sin usar innerHTML. Los números de habilidad o NPC se cambian por su nombre y, si el glosario
  // dice qué hace ese ataque, sale al pasar el ratón.
  const rich = (node, text) => {
    String(text || '').split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      const negrita = /^\*\*[^*]+\*\*$/.test(part);
      const dest = negrita ? node.appendChild(el('b')) : node;
      (negrita ? part.slice(2, -2) : part).split(/\b(\d{6,8})\b/).forEach((x, i) => {
        const l = i % 2 ? idLabel(x) : null;
        if (!l) { if (x) dest.append(document.createTextNode(x)); return; }
        const txt = T('q.open') + l + T('q.close'), d = skDesc(x);
        if (!d) { dest.append(document.createTextNode(txt)); return; }
        const s = el('span', 'rx-ataque', txt); s.title = d; dest.append(s);
      });
    });
    return node;
  };

  // ---------- Cabecera ----------
  $('eyebrow').textContent = T('raid.eyebrow', { fecha: fechaTxt, yo: M.personaje });
  $('jefe').textContent = M.jefe;
  if (A.titular) rich($('lede'), A.titular);
  else $('lede').textContent = R.matado
    ? T('raid.lede.kill', { n: int(R.intentos), min: nf1.format(R.minutos_combate) })
    : T('raid.lede.wipe', { n: int(R.intentos), min: nf1.format(R.minutos_combate), pct: pct(R.mejor_pct), i: int(R.mejor_intento) });
  (D.otros || []).forEach((o) => {
    $('otros').append(el('span', 'rx-pill' + (o.matado ? ' is-ok' : ''),
      o.matado ? T('raid.other.kill', { jefe: o.jefe, s: int(o.kill_s) }) : T('raid.other.wipe', { jefe: o.jefe, n: int(o.intentos) })));
  });

  const tile = (parent, label, value, note, ok) => {
    const t = el('div', 'rx-tile');
    t.append(el('span', 'rx-tile-label', label), el('span', 'rx-tile-value' + (ok ? ' is-ok' : ''), value));
    if (note) t.append(el('span', 'rx-tile-note', note));
    parent.append(t);
  };
  const tiles = $('tiles');
  if (R.matado) tile(tiles, T('tile.result'), T('tile.killed'), T('tile.killIn', { s: int(R.kill_s) }), true);
  else tile(tiles, T('tile.best'), pct(R.mejor_pct), T('tile.best.note', { i: int(R.mejor_intento) }), true);
  tile(tiles, T('tile.tries'), int(R.intentos), T('tile.tries.note', { min: nf1.format(R.minutos_combate) }));
  tile(tiles, T('tile.deaths'), int(R.muertes_grupo), T('tile.deaths.note'));
  tile(tiles, T('tile.dps'), compact(R.dps_grupo_medio), T('tile.dps.note'));
  tile(tiles, T('tile.nodeath'), nf1.format(R.hp_jefe / R.dps_grupo_medio / 60) + ' min', T('tile.nodeath.note'));

  // ---------- Análisis ----------
  if (A.pendiente || !(A.recomendaciones || []).length) $('pendiente').hidden = false;
  else if (soloEs) $('solo-es').hidden = false;
  (A.recomendaciones || []).forEach((r) => {
    const li = el('li');
    if (r.titulo) li.append(rich(el('b'), r.titulo), ' ');
    rich(li, r.texto);
    $('reco').append(li);
  });
  // Arriba, los títulos de las 3 primeras recomendaciones (docs/plan-ui.md); el análisis entero va en su pestaña
  if (!A.pendiente && (A.recomendaciones || []).length) {
    A.recomendaciones.slice(0, 3).forEach((r) => $('reco-top').append(rich(el('li'), r.titulo || r.texto)));
    $('top').hidden = false;
  }
  // Consejos de cada jugador (antes solo estaban en su ficha), en el orden de la tabla; el nombre abre su ficha
  const consejos = A.pendiente ? {} : (A.jugadores || {});
  const orden = D.jugadores.map((j) => j.jugador);
  const pos = (j) => (orden.indexOf(j) + 1) || orden.length + 1;
  const conConsejo = Object.keys(consejos).filter((j) => (consejos[j] || []).length).sort((a, b) => pos(a) - pos(b));
  conConsejo.forEach((j) => {
    const item = el('div', 'rx-reco-jug-item');
    const h = el('h4');
    if (orden.includes(j)) { const a = el('a', 'rx-link rx-jug', j); a.href = '#' + encodeURIComponent(j); a.dataset.jugador = j; h.append(a); } else h.textContent = j;
    const ul = el('ul', 'rx-reco');
    consejos[j].forEach((tx) => ul.append(rich(el('li'), tx)));
    item.append(h, ul);
    $('reco-jug').append(item);
  });
  $('reco-jug-sec').hidden = !conConsejo.length;
  const nota = (t, d) => { $('notas').append(el('dt', null, t)); rich($('notas').appendChild(el('dd')), d); };
  nota(T('note.origin'), T('note.origin.t', { yo: M.personaje }));
  nota(T('note.group'), T('note.group.t', { g: M.grupo.join(', ') }));
  nota(T('note.run'), T('note.run.t', { min: nf1.format(M.run_min), lim: M.limite_min ? T('note.run.limit', { m: int(M.limite_min) }) : '' }));
  nota(T('note.hp'), T('note.hp.t', { hp: compact(R.hp_jefe) }));
  if (M.reseteos) nota(T('note.out'), T('note.out.t', { n: int(M.reseteos) }));
  nota(T('note.skills'), T('note.skills.t'));
  (A.notas || []).forEach((n) => nota(n.termino, n.texto));
  $('foot').textContent = T('foot', { d: new Date(M.extraido).toLocaleString(LOC), run: String(M.run).slice(0, 8) });
  document.querySelectorAll('[data-zona]').forEach((n) => { n.hidden = !zonas[n.dataset.zona]; });

  // ---------- Utilidades de gráficos ----------
  const tipFor = (box) => {
    const t = el('div', 'rx-tip'); t.hidden = true; box.append(t);
    return {
      show(head, lines, x, y) {
        t.replaceChildren(el('div', 'rx-tip-head', head), ...lines.map((l) => (typeof l === 'string' ? el('div', null, l) : el('div', l.cls, l.texto))));
        t.hidden = false;
        const bw = box.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
        let left = x + 12; if (left + tw > bw) left = Math.max(0, x - tw - 12);
        let top = y - th - 8; if (top < 0) top = y + 12;
        t.style.left = left + 'px'; t.style.top = top + 'px';
      },
      hide() { t.hidden = true; }
    };
  };
  const svgIn = (box, W, H, label) => d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', label);
  const measure = (svg, labels) => { const g = svg.append('g').attr('opacity', 0); const w = d3.max(labels, (s) => g.append('text').text(s).node().getComputedTextLength()) || 0; g.remove(); return w; };
  const width = (box) => Math.max(box.clientWidth, 260);
  // Etiqueta que no cabe en `ancho` px: se recorta con «…» y el texto entero queda en su <title> (en móvil se salían por la izquierda)
  const ajustar = (sel, ancho) => sel.each(function () {
    const full = this.textContent;
    if (this.getComputedTextLength() <= ancho) return;
    let s = full;
    while (s.length > 1 && this.getComputedTextLength() > ancho) { s = s.slice(0, -1); this.textContent = s.trimEnd() + '…'; }
    d3.select(this).append('title').text(full);
  });
  const empty = (box, msg) => box.append(el('div', 'rx-empty', msg));
  const yGrid = (svg, y, x0, x1, ticks, fmt) => ticks.forEach((v) => {
    svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', y(v)).attr('y2', y(v)).style('stroke', v ? 'var(--chart-grid)' : 'var(--chart-axis)');
    svg.append('text').attr('x', x0 - 6).attr('y', y(v)).attr('dy', '0.32em').attr('text-anchor', 'end').text(fmt(v));
  });
  const pctTick = (v) => v + (LANG === 'es' ? ' %' : '%');
  const skillNo = (id) => (id ? T('tip.skillno', { id }) : T('tip.noskill'));

  // Barras horizontales con etiqueta (y opcionalmente icono) a la izquierda
  const hbars = (box, rows, { label, value, valueText, critical, tip, ariaLabel, onClick, icon }) => {
    if (!rows.length) return empty(box, T('chart.noData'));
    const withIcons = icon && rows.some((d) => icon(d));
    const IC = 18, ICG = 6; // tamaño del icono y separación con la barra
    const W = width(box), row = withIcons ? 24 : 22, m = { t: 2, r: 44, b: 2 };
    const H = m.t + m.b + rows.length * row;
    const svg = svgIn(box, W, H, ariaLabel);
    m.l = Math.min(W * 0.55, Math.ceil(measure(svg, rows.map(label))) + 10 + (withIcons ? IC + ICG : 0));
    const x = d3.scaleLinear([0, d3.max(rows, value) || 1], [m.l, W - m.r]);
    const y = d3.scaleBand(rows.map((_, i) => i), [m.t, H - m.b]).padding(0.25);
    const t = tipFor(box);
    const g = svg.append('g').selectAll('g').data(rows).join('g');
    g.append('text').attr('x', m.l - 8 - (withIcons ? IC + ICG : 0)).attr('y', (d, i) => y(i) + y.bandwidth() / 2).attr('dy', '0.32em').attr('text-anchor', 'end')
      .attr('class', (d) => (critical && critical(d) ? 'rx-strong' : null)).text(label)
      .call(ajustar, m.l - 8 - (withIcons ? IC + ICG : 0));
    if (withIcons) {
      g.filter((d) => icon(d)).append('image').attr('href', (d) => icon(d))
        .attr('x', m.l - ICG - IC).attr('y', (d) => y(rows.indexOf(d)) + y.bandwidth() / 2 - IC / 2).attr('width', IC).attr('height', IC)
        .attr('preserveAspectRatio', 'xMidYMid meet').on('error', function () { this.remove(); });
    }
    g.append('rect').attr('x', m.l).attr('y', (d, i) => y(i)).attr('height', y.bandwidth()).attr('width', (d) => Math.max(1, x(value(d)) - m.l)).attr('rx', 3)
      .style('fill', (d) => (critical && critical(d) ? 'var(--critical)' : 'var(--chart-muted)'))
      .style('cursor', onClick ? 'pointer' : null)
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, box); t.show(label(d), tip(d), px, py); })
      .on('pointerleave', () => t.hide())
      .on('click', (ev, d) => onClick && onClick(d));
    g.append('text').attr('x', (d) => x(value(d)) + 5).attr('y', (d, i) => y(i) + y.bandwidth() / 2).attr('dy', '0.32em').text(valueText);
  };

  // ---------- Gráficos de la raid ----------
  function drawProgreso(box) {
    const rows = D.intentos;
    const W = width(box), H = 240, m = { t: 18, r: 8, b: 30, l: 40 };
    const svg = svgIn(box, W, H, T('aria.progress'));
    const x = d3.scaleBand(rows.map((d) => d.intento), [m.l, W - m.r]).padding(0.25);
    const y = d3.scaleLinear([0, 100], [H - m.b, m.t]);
    const best = d3.greatest(rows, (d) => d.progreso_pct);
    if (zonas.muro) svg.append('rect').attr('x', m.l).attr('width', W - m.l - m.r).attr('y', y(zonas.muro[1])).attr('height', y(zonas.muro[0]) - y(zonas.muro[1])).style('fill', 'var(--critical)').style('fill-opacity', 0.1);
    yGrid(svg, y, m.l, W - m.r, [0, 25, 50, 75, 100], pctTick);
    const every = Math.ceil(16 / x.bandwidth());
    rows.forEach((d, i) => { if (i % every === 0 || d === best) svg.append('text').attr('x', x(d.intento) + x.bandwidth() / 2).attr('y', H - m.b + 16).attr('text-anchor', 'middle').attr('class', d === best ? 'rx-strong' : null).text(d.intento); });
    const t = tipFor(box);
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', (d) => x(d.intento)).attr('width', x.bandwidth()).attr('y', (d) => y(d.progreso_pct)).attr('height', (d) => Math.max(0, y(0) - y(d.progreso_pct))).attr('rx', 3)
      .style('fill', (d) => (d.matado ? 'var(--ok)' : d === best ? 'var(--series-1)' : 'var(--chart-muted)'))
      .on('pointermove', (ev, d) => {
        const [px, py] = d3.pointer(ev, box);
        t.show(T('tip.try', { i: d.intento }), [
          d.matado ? T('tip.kill') : T('tip.hp', { p: pct(d.progreso_pct) }),
          T('tip.dur', { s: int(d.duracion_s), n: int(d.muertes) }),
          typeof d.rotura_s !== 'number' ? T('tip.nobreak') : T('tip.break', { s: int(d.rotura_s) }),
          T('tip.last', { x: skName(d.ultima_causa) })
        ], px, py);
      })
      .on('pointerleave', () => t.hide());
    svg.append('text').attr('x', x(best.intento) + x.bandwidth() / 2).attr('y', y(best.progreso_pct) - 6).attr('text-anchor', 'middle').attr('class', 'rx-strong').text(pct(best.progreso_pct));
  }

  function drawCurva(box) {
    const pts = D.curva.map((d) => ({ intento: d.intento, t: d.t, p: d.progreso }));
    const series = d3.groups(pts, (d) => d.intento).map(([i, v]) => ({ intento: i, pts: v.sort((a, b) => a.t - b.t) }));
    series.forEach((s) => { s.end = s.pts[s.pts.length - 1]; });
    const best = d3.greatest(series, (s) => s.end.p);
    const last = d3.greatest(series, (s) => s.intento);
    const hi = [best, last].filter((s, i, a) => a.indexOf(s) === i);
    const W = width(box), H = 240, m = { t: 22, r: 12, b: 30, l: 40 };
    const svg = svgIn(box, W, H, T('aria.curve'));
    const x = d3.scaleLinear([0, d3.max(pts, (d) => d.t)], [m.l, W - m.r]).nice();
    const y = d3.scaleLinear([0, 100], [H - m.b, m.t]);
    if (zonas.ventana) svg.append('rect').attr('x', x(zonas.ventana[0])).attr('width', x(zonas.ventana[1]) - x(zonas.ventana[0])).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'var(--critical)').style('fill-opacity', 0.1);
    yGrid(svg, y, m.l, W - m.r, [0, 25, 50, 75, 100], pctTick);
    x.ticks(W < 420 ? 4 : 7).forEach((v) => svg.append('text').attr('x', x(v)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(v + ' s'));
    const line = d3.line().x((d) => x(d.t)).y((d) => y(d.p));
    const color = (s) => (s === best ? 'var(--series-1)' : s === last ? 'var(--series-2)' : 'var(--chart-muted)');
    const isHi = (s) => hi.includes(s);
    const paths = svg.append('g').selectAll('path').data(series.filter((s) => !isHi(s)).concat(hi.slice().reverse())).join('path')
      .attr('d', (s) => line(s.pts)).style('fill', 'none').style('stroke', color).style('stroke-width', (s) => (isHi(s) ? 2.25 : 1.5))
      .style('stroke-linecap', 'round').style('stroke-linejoin', 'round').style('stroke-opacity', (s) => (isHi(s) ? 1 : 0.6));
    hi.forEach((s, i) => {
      svg.append('circle').attr('cx', x(s.end.t)).attr('cy', y(s.end.p)).attr('r', 3.5).style('fill', color(s));
      svg.append('text').attr('x', x(s.end.t)).attr('y', y(s.end.p) + (i && Math.abs(y(s.end.p) - y(best.end.p)) < 16 ? 16 : -8)).attr('text-anchor', 'end').attr('class', 'rx-strong')
        .text(T('chart.tryLabel', { i: s.intento, p: pct(s.end.p) }));
    });
    const t = tipFor(box);
    const del = d3.Delaunay.from(pts, (d) => x(d.t), (d) => y(d.p));
    const dot = svg.append('circle').attr('r', 4).style('fill', 'var(--fg)').attr('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [sx, sy] = d3.pointer(ev);
        const d = pts[del.find(sx, sy)];
        dot.attr('cx', x(d.t)).attr('cy', y(d.p)).attr('opacity', 1);
        paths.style('stroke-opacity', (s) => (s.intento === d.intento ? 1 : 0.2));
        const [px, py] = d3.pointer(ev, box);
        t.show(T('tip.try', { i: d.intento }), [T('tip.curve', { p: pct(d.p), s: int(d.t) })], px, py);
      })
      .on('pointerleave', () => { dot.attr('opacity', 0); t.hide(); paths.style('stroke-opacity', (s) => (isHi(s) ? 1 : 0.6)); });
  }

  function drawCausas(box) {
    hbars(box, D.causas, {
      ariaLabel: T('aria.causes'),
      label: (d) => (d.habilidad || d.origen ? `${skName(d.habilidad)} · ${orgName(d.origen)}` : T('nodata')),
      value: (d) => d.muertes, valueText: (d) => int(d.muertes),
      critical: (d) => d.golpe_max >= ONE_SHOT,
      tip: (d) => [T('tip.deaths', { n: int(d.muertes) }), T('tip.maxhit', { n: int(d.golpe_max) }), skillNo(d.habilidad), ...descLine(d.habilidad)]
    });
  }

  function drawCasteos(box) {
    const casts = D.casteos;
    if (!casts.length) return empty(box, T('chart.noCasts'));
    const killers = new Set(D.causas.filter((d) => d.golpe_max >= ONE_SHOT).map((d) => d.habilidad));
    const skills = d3.groups(casts, (d) => d.habilidad).map(([s, v]) => ({ s, med: d3.median(v, (d) => d.t) })).sort((a, b) => a.med - b.med).map((o) => o.s);
    const W = width(box), row = 20, m = { t: 6, r: 12, b: 28 };
    const H = m.t + m.b + skills.length * row;
    const svg = svgIn(box, W, H, T('aria.casts'));
    m.l = Math.min(W * 0.45, Math.ceil(measure(svg, skills.map(skName))) + 10);
    const x = d3.scaleLinear([0, d3.max(casts, (d) => d.t)], [m.l, W - m.r]).nice();
    const y = d3.scaleBand(skills, [m.t, H - m.b]).padding(0.2);
    if (zonas.ventana) svg.append('rect').attr('x', x(zonas.ventana[0])).attr('width', x(zonas.ventana[1]) - x(zonas.ventana[0])).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'var(--critical)').style('fill-opacity', 0.1);
    x.ticks(W < 420 ? 4 : 7).forEach((v) => {
      svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--chart-grid)');
      svg.append('text').attr('x', x(v)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(v + ' s');
    });
    skills.forEach((s) => {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(s) + y.bandwidth() / 2).attr('y2', y(s) + y.bandwidth() / 2).style('stroke', 'var(--chart-grid)');
      svg.append('text').attr('x', m.l - 8).attr('y', y(s) + y.bandwidth() / 2).attr('dy', '0.32em').attr('text-anchor', 'end').attr('class', killers.has(s) ? 'rx-strong' : null).text(skName(s))
        .call(ajustar, m.l - 8);
    });
    const t = tipFor(box);
    svg.append('g').selectAll('circle').data(casts).join('circle')
      .attr('cx', (d) => x(d.t)).attr('cy', (d) => y(d.habilidad) + y.bandwidth() / 2).attr('r', 3.5)
      .style('fill', (d) => (killers.has(d.habilidad) ? 'var(--critical)' : 'var(--series-1)')).style('fill-opacity', 0.55)
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, box); t.show(skName(d.habilidad), [T('tip.cast', { i: d.intento, s: int(d.t) }), skillNo(d.habilidad), ...descLine(d.habilidad)], px, py); })
      .on('pointerleave', () => t.hide());
  }

  // DPS de la party (pestaña Resumen): una barra por jugador, la media del grupo como línea y su % de críticos a la derecha
  function drawDpsParty(box) {
    const rows = D.jugadores.slice().sort((a, b) => b.dps - a.dps);
    if (!rows.length) return empty(box, T('chart.noData'));
    const W = width(box), row = 26, m = { t: 22, r: 8, b: 4 }, CR = W < 420 ? 72 : 96; // CR: columna del crítico
    const H = m.t + m.b + rows.length * row;
    const svg = svgIn(box, W, H, T('raid.dps.aria'));
    m.l = Math.min(W * 0.4, Math.ceil(measure(svg, rows.map((r) => r.jugador))) + 10);
    const xMax = W - m.r - CR - 44; // hueco para la cifra de DPS tras la barra
    const x = d3.scaleLinear([0, d3.max(rows, (r) => r.dps) || 1], [m.l, xMax]);
    const y = d3.scaleBand(rows.map((r) => r.jugador), [m.t, H - m.b]).padding(0.28);
    const avg = d3.mean(rows, (r) => r.dps);
    const t = tipFor(box);
    svg.append('text').attr('x', W - m.r).attr('y', 10).attr('text-anchor', 'end').text(T('th.crit'));
    // Media del grupo, detrás de las barras
    svg.append('line').attr('x1', x(avg)).attr('x2', x(avg)).attr('y1', m.t - 4).attr('y2', H - m.b).style('stroke', 'var(--fg-muted)').style('stroke-dasharray', '3 3').style('pointer-events', 'none');
    svg.append('text').attr('x', x(avg)).attr('y', 10).attr('text-anchor', 'middle').text(T('raid.dps.media', { n: k(avg) }));
    const g = svg.append('g').selectAll('g').data(rows).join('g').style('cursor', 'pointer').on('click', (ev, r) => abrirFicha(r.jugador, true))
      .on('pointermove', (ev, r) => {
        const [px, py] = d3.pointer(ev, box);
        t.show(r.jugador, [`${int(r.dps)} DPS · ${int(r.hps)} HPS`, T('raid.dps.tip', { c: pct(r.crit_pct), e: pct(r.espalda_pct) }), T('tip.deaths', { n: int(r.muertes) }), T('tip.clickCard')], px, py);
      })
      .on('pointerleave', () => t.hide());
    g.append('text').attr('x', m.l - 8).attr('y', (r) => y(r.jugador) + y.bandwidth() / 2).attr('dy', '0.32em').attr('text-anchor', 'end')
      .attr('class', (r) => (r.jugador === yo() ? 'rx-strong' : null)).text((r) => r.jugador).call(ajustar, m.l - 8);
    g.append('rect').attr('x', m.l).attr('y', (r) => y(r.jugador)).attr('height', y.bandwidth()).attr('width', (r) => Math.max(1, x(r.dps) - m.l)).attr('rx', 3)
      .style('fill', (r, i) => (i === 0 ? 'var(--series-1)' : 'var(--chart-muted)'));
    g.append('text').attr('x', (r) => x(r.dps) + 5).attr('y', (r) => y(r.jugador) + y.bandwidth() / 2).attr('dy', '0.32em').text((r) => k(r.dps));
    // Crítico: cifra y una barrita de 0 a 100 %
    const cx0 = W - m.r - CR + 4, cw = CR - 40;
    g.append('rect').attr('x', cx0).attr('y', (r) => y(r.jugador) + y.bandwidth() / 2 - 2).attr('width', cw).attr('height', 4).attr('rx', 2).style('fill', 'var(--chart-grid)');
    g.append('rect').attr('x', cx0).attr('y', (r) => y(r.jugador) + y.bandwidth() / 2 - 2).attr('width', (r) => cw * Math.min(100, r.crit_pct) / 100).attr('height', 4).attr('rx', 2).style('fill', 'var(--series-2)');
    g.append('text').attr('x', W - m.r).attr('y', (r) => y(r.jugador) + y.bandwidth() / 2).attr('dy', '0.32em').attr('text-anchor', 'end').text((r) => nf.format(r.crit_pct) + (LANG === 'es' ? ' %' : '%'));
  }

  function drawTabla(tb) {
    tb.replaceChildren();
    const rows = D.jugadores;
    const maxDps = d3.max(rows, (r) => r.dps), maxDeaths = d3.max(rows, (r) => r.muertes);
    rows.forEach((r) => {
      const tr = el('tr', r.jugador === yo() ? 'is-self' : null);
      tr.dataset.jugador = r.jugador; tr.tabIndex = 0;
      if (r.jugador === abierto) tr.classList.add('is-open');
      const td = (text, cls) => tr.appendChild(el('td', cls, text));
      td(r.jugador); td(className(r));
      const ic = el('td', 'rx-opt rx-left'); const wrapIc = el('span', 'rx-skillicons');
      (((D.detalle || {})[r.jugador] || {}).habilidades || []).filter((s) => iconUrl(s.habilidad)).slice(0, 3)
        .forEach((s) => { const im = iconImg(s.habilidad, 22); if (im) { im.title = `${skName(s.habilidad)} · ${pct(s.pct)}`; wrapIc.append(im); } });
      ic.append(wrapIc); tr.append(ic);
      td(r.cp ? int(r.cp) : '—', 'rx-opt'); td(int(r.gs), 'rx-opt');
      const c = el('td'); const w = el('span', 'rx-dpscell'); const b = el('span', 'rx-bar');
      b.style.width = (r.dps / maxDps * 4) + 'rem'; if (r.dps === maxDps) b.style.background = 'var(--series-1)';
      w.append(b, document.createTextNode(int(r.dps))); c.append(w); tr.append(c);
      td(int(r.hps)); td(compact(r.dano_recibido), 'rx-opt');
      td(int(r.muertes), r.muertes === maxDeaths ? 'rx-bad' : null);
      td(pct(r.crit_pct), 'rx-opt'); td(pct(r.espalda_pct), 'rx-opt');
      tr.addEventListener('click', () => abrirFicha(r.jugador, true));
      tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirFicha(r.jugador, true); } });
      tb.append(tr);
    });
  }

  function drawMapa(box) {
    const rows = D.dps_intento;
    const players = d3.groups(rows, (d) => d.jugador).map(([p, v]) => ({ p, m: d3.mean(v, (d) => d.dps) })).sort((a, b) => b.m - a.m).map((o) => o.p);
    const tries = Array.from(new Set(rows.map((d) => d.intento))).sort((a, b) => a - b);
    const W = width(box), row = 34, m = { t: 4, r: 4, b: 26 };
    const H = m.t + m.b + players.length * row;
    const svg = svgIn(box, W, H, T('aria.map'));
    m.l = Math.ceil(measure(svg, players)) + 10;
    const x = d3.scaleBand(tries, [m.l, W - m.r]).padding(0.08);
    const y = d3.scaleBand(players, [m.t, H - m.b]).padding(0.08);
    const op = d3.scaleLinear(d3.extent(rows, (d) => d.dps), [0.12, 0.9]);
    players.forEach((p) => svg.append('text').attr('x', m.l - 8).attr('y', y(p) + y.bandwidth() / 2).attr('dy', '0.32em').attr('text-anchor', 'end')
      .attr('class', p === yo() ? 'rx-strong' : null).style('cursor', 'pointer').text(p).on('click', () => abrirFicha(p, true)));
    const every = Math.ceil(16 / x.bandwidth());
    tries.forEach((tr, i) => { if (i % every === 0) svg.append('text').attr('x', x(tr) + x.bandwidth() / 2).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(tr); });
    const t = tipFor(box);
    const cells = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.intento)},${y(d.jugador)})`).style('cursor', 'pointer')
      .on('click', (ev, d) => abrirFicha(d.jugador, true));
    cells.append('rect').attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 3).style('fill', 'var(--series-1)').style('fill-opacity', (d) => op(d.dps))
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, box); t.show(T('tip.mapHead', { p: d.jugador, i: d.intento }), [`${int(d.dps)} DPS`, T('tip.deaths', { n: int(d.muertes) }), T('tip.clickCard')], px, py); })
      .on('pointerleave', () => t.hide());
    cells.each(function (d) {
      const g = d3.select(this);
      for (let i = 0; i < d.muertes; i++) g.append('circle').attr('cx', 5 + i * 6).attr('cy', 5).attr('r', 2).style('fill', 'var(--bg)').style('stroke', 'var(--fg)').style('stroke-width', 0.75).style('pointer-events', 'none');
      if (x.bandwidth() >= 34) g.append('text').attr('x', x.bandwidth() / 2).attr('y', y.bandwidth() / 2 + 4).attr('dy', '0.32em').attr('text-anchor', 'middle').style('fill', 'var(--fg)').style('pointer-events', 'none').text(k(d.dps));
    });
  }

  // ---------- «Soy…» ----------
  // Quien mira elige su personaje: se resalta en toda la página y su resumen sale arriba del Resumen. Solo en este
  // navegador (localStorage, con try/catch: puede no estar disponible). Sin elegir, se destaca a quien grabó la raid.
  const CLAVE_SOY = 'dps-aion:soy';
  const leerSoy = () => { try { return localStorage.getItem(CLAVE_SOY) || ''; } catch { return ''; } };
  const guardarSoy = (v) => { try { if (v) localStorage.setItem(CLAVE_SOY, v); else localStorage.removeItem(CLAVE_SOY); } catch { /* sin almacenamiento */ } };
  let soy = D.jugadores.some((j) => j.jugador === leerSoy()) ? leerSoy() : '';
  const yo = () => soy || M.personaje;

  // ---------- Ficha de jugador ----------
  let abierto = null;
  const media = (f) => d3.mean(D.jugadores, f);
  const vs = (v, m, fmt) => {
    const diff = m ? (v - m) / m * 100 : 0;
    const word = Math.abs(diff) < 3 ? T('f.avg') : T(diff > 0 ? 'f.above' : 'f.below', { p: nf.format(Math.abs(diff)) });
    return `${word} (${fmt(m)})`;
  };
  // «Tu raid»: arriba del Resumen, las cifras y los consejos de quien eligió «Soy…»
  function drawMio() {
    const r = soy && D.jugadores.find((j) => j.jugador === soy);
    $('mio').hidden = !r;
    if (!r) return;
    const puesto = D.jugadores.slice().sort((a, b) => b.dps - a.dps).indexOf(r) + 1;
    $('mio-sub').textContent = `${T('soy.t')} · ${className(r)} · ${T('soy.puesto', { n: puesto, de: D.jugadores.length })}`;
    $('mio-nombre').textContent = r.jugador;
    $('mio-ficha').href = '#' + encodeURIComponent(r.jugador);
    const mt = $('mio-tiles'); mt.replaceChildren();
    tile(mt, 'DPS', int(r.dps), vs(r.dps, media((j) => j.dps), int));
    tile(mt, 'HPS', int(r.hps), vs(r.hps, media((j) => j.hps), int));
    tile(mt, T('f.deaths.tile'), int(r.muertes), vs(r.muertes, media((j) => j.muertes), (v) => nf1.format(v)));
    tile(mt, T('th.crit'), pct(r.crit_pct), vs(r.crit_pct, media((j) => j.crit_pct), pct));
    const recos = A.pendiente ? [] : ((A.jugadores || {})[r.jugador] || []);
    $('mio-reco').replaceChildren(...recos.map((tx) => rich(el('li'), tx)));
    $('mio-reco-pend').hidden = recos.length > 0;
  }
  function aplicarSoy() {
    document.querySelectorAll('.rx-jug').forEach((a) => a.classList.toggle('is-yo', !!soy && a.dataset.jugador === soy));
    drawMio();
  }
  {
    const sel = $('soy');
    sel.append(el('option', null, T('soy.nadie')));
    sel.firstChild.value = '';
    D.jugadores.map((j) => j.jugador).sort((a, b) => a.localeCompare(b, LOC)).forEach((n) => { const o = el('option', null, n); o.value = n; sel.append(o); });
    sel.value = soy;
    sel.addEventListener('change', () => { soy = sel.value; guardarSoy(soy); aplicarSoy(); dibujarPestana(actual); });
    $('soy-box').hidden = false;
  }

  function drawFicha() {
    const r = D.jugadores.find((j) => j.jugador === abierto);
    if (!r) { $('ficha').hidden = true; return; }
    const det = (D.detalle || {})[r.jugador] || { habilidades: [], recibido: [], muertes: [] };
    $('ficha').hidden = false;
    $('f-clase').textContent = className(r) + (r.jugador === yo() ? ' · ' + T('f.you') : '');
    $('f-nombre').textContent = r.jugador;
    $('f-equipo').textContent = `GS ${int(r.gs)} · CP ${int(r.cp)}`;
    const slug = r.jugador.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    $('f-perfil').href = rutaPerfil(slug);
    const ft = $('f-tiles'); ft.replaceChildren();
    tile(ft, 'DPS', int(r.dps), vs(r.dps, media((j) => j.dps), int));
    tile(ft, 'HPS', int(r.hps), vs(r.hps, media((j) => j.hps), int));
    tile(ft, T('f.deaths.tile'), int(r.muertes), vs(r.muertes, media((j) => j.muertes), (v) => nf1.format(v)));
    tile(ft, T('f.taken.tile'), compact(r.dano_recibido), vs(r.dano_recibido, media((j) => j.dano_recibido), compact));
    tile(ft, T('f.critback'), `${nf.format(r.crit_pct)} · ${nf.format(r.espalda_pct)}${LANG === 'es' ? ' %' : '%'}`, T('f.critback.note'));

    const recos = ((A.jugadores || {})[r.jugador]) || [];
    $('f-reco').replaceChildren(...recos.map((t) => rich(el('li'), t)));
    $('f-reco-pend').hidden = recos.length > 0;

    // DPS por intento frente a la media del grupo
    const box = $('f-dps'); box.replaceChildren();
    const mine = D.dps_intento.filter((d) => d.jugador === r.jugador);
    const avg = d3.rollup(D.dps_intento, (v) => d3.mean(v, (d) => d.dps), (d) => d.intento);
    const W = width(box), H = 170, m = { t: 12, r: 8, b: 26, l: 40 };
    const svg = svgIn(box, W, H, T('aria.fdps', { p: r.jugador }));
    const x = d3.scaleBand(mine.map((d) => d.intento), [m.l, W - m.r]).padding(0.25);
    const y = d3.scaleLinear([0, d3.max(D.dps_intento, (d) => d.dps)], [H - m.b, m.t]).nice();
    yGrid(svg, y, m.l, W - m.r, y.ticks(4), k);
    const every = Math.ceil(16 / x.bandwidth());
    mine.forEach((d, i) => { if (i % every === 0) svg.append('text').attr('x', x(d.intento) + x.bandwidth() / 2).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(d.intento); });
    const t = tipFor(box);
    svg.append('g').selectAll('rect').data(mine).join('rect')
      .attr('x', (d) => x(d.intento)).attr('width', x.bandwidth()).attr('y', (d) => y(d.dps)).attr('height', (d) => y(0) - y(d.dps)).attr('rx', 3)
      .style('fill', 'var(--series-1)').style('fill-opacity', 0.85)
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, box); t.show(T('tip.try', { i: d.intento }), [`${int(d.dps)} DPS`, T('tip.groupAvg', { n: int(avg.get(d.intento)) }), T('tip.deaths', { n: int(d.muertes) })], px, py); })
      .on('pointerleave', () => t.hide());
    svg.append('path').datum(mine).attr('d', d3.line().x((d) => x(d.intento) + x.bandwidth() / 2).y((d) => y(avg.get(d.intento))))
      .style('fill', 'none').style('stroke', 'var(--series-2)').style('stroke-width', 2).style('stroke-linejoin', 'round').style('pointer-events', 'none');
    mine.forEach((d) => { for (let i = 0; i < d.muertes; i++) svg.append('circle').attr('cx', x(d.intento) + x.bandwidth() / 2).attr('cy', y(d.dps) - 6 - i * 6).attr('r', 2.2).style('fill', 'var(--critical)').style('pointer-events', 'none'); });

    const hb = $('f-habilidades'); hb.replaceChildren();
    hbars(hb, det.habilidades, { ariaLabel: T('aria.fskills'), label: (d) => skName(d.habilidad), value: (d) => d.pct, valueText: (d) => pct(d.pct), icon: (d) => iconUrl(d.habilidad),
      tip: (d) => [T('tip.dmg', { d: compact(d.dano), p: pct(d.pct) }), T('tip.hits', { n: int(d.golpes), c: pct(d.crit_pct) }), skillNo(d.habilidad)] });
    const rb = $('f-recibido'); rb.replaceChildren();
    hbars(rb, det.recibido, { ariaLabel: T('aria.ftaken'), label: (d) => skName(d.habilidad), value: (d) => d.dano, valueText: (d) => compact(d.dano),
      critical: (d) => d.golpe_max >= ONE_SHOT, tip: (d) => [T('tip.takenHits', { d: compact(d.dano), n: int(d.golpes) }), T('tip.maxhit', { n: int(d.golpe_max) }), skillNo(d.habilidad), ...descLine(d.habilidad)] });

    const mb = $('f-muertes'); mb.replaceChildren();
    if (!det.muertes.length) { const tr = el('tr'); const c = el('td', null, T('f.nodeaths')); c.colSpan = 4; tr.append(c); mb.append(tr); }
    det.muertes.forEach((d) => {
      const tr = el('tr');
      const causa = d.habilidad || d.origen ? `${skName(d.habilidad)} · ${orgName(d.origen)}` : T('nodata');
      tr.append(el('td', null, int(d.intento)), el('td', null, int(d.t) + ' s'), el('td', null, causa),
        el('td', d.golpe_max >= ONE_SHOT ? 'rx-bad' : null, d.golpe_max ? int(d.golpe_max) : '—'));
      mb.append(tr);
    });
  }
  function abrirFicha(nombre, desplazar) {
    abierto = abierto === nombre && desplazar ? null : nombre;
    abrirPestana('jugadores', false);
    history.replaceState(null, '', location.pathname + location.search + '#' + encodeURIComponent(abierto || 'jugadores'));
    drawTabla($('tabla'));
    drawFicha();
    if (abierto && desplazar) $('ficha').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  $('f-cerrar').addEventListener('click', () => abrirFicha(abierto, true));

  // ---------- Pestañas ----------
  // Como en el perfil: solo se dibuja la pestaña visible (en un panel oculto los gráficos no tienen ancho) y va en el #hash.
  // Un #hash con el nombre de un jugador abre su ficha en «Jugadores» (los enlaces de antes siguen valiendo).
  const porPestana = {
    resumen: [['ch-progreso', drawProgreso], ['ch-dps-party', drawDpsParty], ['ch-causas', drawCausas]], intentos: [['ch-curva', drawCurva]], muertes: [['ch-casteos', drawCasteos]],
    mecanicas: [], dano: [], jugadores: [['ch-mapa', drawMapa]], analisis: []
  };
  // «Sin filtro» solo existe si el grupo la tiene activa (sin su panel, un #toxico abre el resumen)
  if ($('toxico')) porPestana.toxico = [];
  const tabs = [...document.querySelectorAll('#tabs [data-tab]')];
  let actual = null;
  function dibujarPestana(nombre) {
    porPestana[nombre].forEach(([id, fn]) => { const b = $(id); b.replaceChildren(); fn(b); });
    if (nombre === 'jugadores') { drawTabla($('tabla')); drawFicha(); }
  }
  /** `escribir`: deja la pestaña en el #hash; `llevar`: baja hasta ella (al llegar desde un enlace de la página). */
  function abrirPestana(nombre, escribir, llevar) {
    if (!porPestana[nombre]) nombre = 'resumen';
    const cambia = nombre !== actual;
    actual = nombre;
    tabs.forEach((b) => { const on = b.dataset.tab === nombre; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.dataset.tab).hidden = !on; });
    // En el móvil la barra se desplaza en horizontal: que se vea la pestaña abierta (sin mover la página)
    const nav = $('tabs'), btn = tabs.find((b) => b.dataset.tab === nombre);
    if (btn && (btn.offsetLeft < nav.scrollLeft || btn.offsetLeft + btn.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = Math.max(0, btn.offsetLeft - 16);
    if (cambia) dibujarPestana(nombre);
    if (escribir) history.replaceState(null, '', nombre === 'resumen' ? location.pathname + location.search : '#' + nombre);
    // Las pestañas se quedan pegadas arriba: si ya se ha bajado más allá, la nueva empieza desde su principio
    const y = $(nombre).getBoundingClientRect().top + scrollY - $('tabs').offsetHeight - 8;
    if (llevar || (cambia && scrollY > y)) scrollTo({ top: y });
  }
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => abrirPestana(b.dataset.tab, true));
    b.addEventListener('keydown', (ev) => {
      const j = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : null; if (j == null) return;
      const nb = tabs[(j + tabs.length) % tabs.length]; nb.focus(); abrirPestana(nb.dataset.tab, true);
    });
  });
  function desdeHash(llevar) {
    const h = decodeURIComponent(location.hash.slice(1));
    if (D.jugadores.some((j) => j.jugador === h)) {
      abierto = h; abrirPestana('jugadores', false); drawTabla($('tabla')); drawFicha(); $('ficha').scrollIntoView();
    } else abrirPestana(h, false, llevar && !!porPestana[h]);
  }
  desdeHash(false);
  aplicarSoy();
  const alCambiarHash = () => desdeHash(true);
  addEventListener('hashchange', alCambiarHash);

  let lastW = innerWidth, timer;
  const alCambiarTamano = () => { clearTimeout(timer); timer = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; dibujarPestana(actual); } }, 150); };
  addEventListener('resize', alCambiarTamano);
  return () => { clearTimeout(timer); removeEventListener('resize', alCambiarTamano); removeEventListener('hashchange', alCambiarHash); };
}
