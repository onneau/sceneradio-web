// De tuner (Idee 46 en 47): een glazen schaal met wijzer, een metalen draaiknop, een naaldmeter voor de "signaalsterkte" en een FM/DAB+-keuze.
// Hij is een keuze voor de afspeelbediening (Instellingen > Weergave): hij komt in de plaats van de knoppen vorige, afspelen/pauze en volgende,
// boven de onderbalk van de speler, en verschijnt en verdwijnt met de bediening. Elke zender heeft een vaste frequentie
// (zie dial.js); aan de knop draaien, over de schaal slepen of de pijltjes gebruiken stemt af, en een halve seconde later speelt die zender.
// De drukknop in het midden van de draaiknop pauzeert en hervat.
import { h } from '../dom.js';
import { state, subscribe, setBand, currentStation } from '../state.js';
import { play, toggle } from '../player.js';
import { tr } from '../i18n.js';
import {
  DAB_BLOCKS, DAB_PER_BLOCK, FM_SLOTS, SETTLE_MS, buildTable, nearestIndex, seekFrom, turnKnob, knobDegrees,
  tuneQuality, needleTarget, needleJitter, Needle, approach, shortName, fraction
} from '../dial.js';

const NS = 'http://www.w3.org/2000/svg';
const DESIGN_W = 382;       // het ontwerp is 382 x 248 beeldpunten (met de houten rand) en wordt als geheel geschaald
const DESIGN_H = 248;
const GLASS_W = 346;
const GLASS_H = 78;
const MARGIN = 14;          // lege rand links en rechts in de schaal
const SPAN = GLASS_W - 2 * MARGIN;
const GLOW = '#86ffb4';         // groene verlichting van de schaal
const GLOW_DIM = '#3fb07a';
const GLASS_LINE = '#2f6a50';
const CHIP = '#0a2217';
const CHIP_LINE = '#2f7a57';
const POINTER = '#58e0f5';       // de wijzer en de naald zijn cyaan

/** Een SVG-element bouwen (zonder innerHTML). */
function s(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs || {})) if (value !== undefined && value !== null && value !== false) el.setAttribute(key, String(value));
  for (const child of children.flat(Infinity)) if (child !== null && child !== undefined && child !== false) el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return el;
}

const sx = (x) => MARGIN + x * SPAN;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** De schaal van een band: streepjes, getallen, de zenders (stippellijntjes) en vlaggetjes voor favorieten en de zender die speelt. */
function buildScale(band, entries, favorites, currentId) {
  const svg = s('svg', { viewBox: `0 0 ${GLASS_W} ${GLASS_H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const base = GLASS_H - 4;
  const font = "Roboto Condensed, 'Liberation Sans Narrow', 'Arial Narrow', sans-serif";
  if (band === 'fm') {
    for (let slot = 0; slot < FM_SLOTS; slot += 2) {
      const whole = (slot - 10) % 20 === 0;   // 88,0 MHz = plek 10
      const half = slot % 20 === 0;           // 87,5 MHz = plek 0
      const x = sx(fraction('fm', slot));
      svg.append(s('line', {
        x1: x, x2: x, y1: base, y2: base - (whole ? 16 : half ? 10 : 4), stroke: GLOW,
        'stroke-opacity': whole ? 0.95 : half ? 0.7 : 0.38, 'stroke-width': whole ? 1.4 : 1
      }));
    }
    for (let slot = 10; slot < FM_SLOTS; slot += 40) {   // 88, 90, ... 108
      svg.append(s('text', { x: sx(fraction('fm', slot)), y: GLASS_H - 24, fill: GLOW, 'font-size': 10, 'text-anchor': 'middle', 'font-family': font }, String(88 + (slot - 10) / 20)));
    }
  } else {
    DAB_BLOCKS.forEach(([label], block) => {
      const x = sx(fraction('dab', block * DAB_PER_BLOCK + (DAB_PER_BLOCK - 1) / 2));
      const labelled = label.endsWith('A') || block === DAB_BLOCKS.length - 1;   // 5A, 6A ... 13A en het laatste blok
      svg.append(s('line', { x1: x, x2: x, y1: base, y2: base - (labelled ? 16 : 7), stroke: GLOW, 'stroke-opacity': labelled ? 0.95 : 0.5, 'stroke-width': labelled ? 1.4 : 1 }));
      if (labelled) svg.append(s('text', { x, y: GLASS_H - 24, fill: GLOW, 'font-size': 10, 'text-anchor': block === DAB_BLOCKS.length - 1 ? 'end' : 'middle', 'font-family': font }, label));
    });
  }
  if (entries.length) {
    svg.append(s('path', {
      d: entries.map((e) => `M${sx(e.x).toFixed(1)} 20V${GLASS_H - 28}`).join(''), stroke: GLOW, 'stroke-opacity': 0.3,
      'stroke-dasharray': '2 2', 'stroke-width': 1, fill: 'none'
    }));
  }
  // De vlaggetjes: de zender die speelt gaat voor, daarna de favorieten; wat het vorige vlaggetje raakt blijft weg.
  const flagged = entries.filter((e) => e.id === currentId || favorites.has(e.id)).sort((a, b) => (b.id === currentId) - (a.id === currentId) || a.slot - b.slot);
  const placed = [];
  for (const e of flagged) {
    const x = clamp(sx(e.x), 12, GLASS_W - 12);
    if (placed.some((other) => Math.abs(other - x) < 24)) continue;
    placed.push(x);
    const on = e.id === currentId;
    svg.append(
      s('rect', { x: x - 11, y: 3, width: 22, height: 13, rx: 3, fill: on ? GLOW : CHIP, stroke: on ? GLOW : CHIP_LINE }),
      s('text', { x, y: 13, 'font-size': 8, 'font-weight': 700, 'text-anchor': 'middle', fill: on ? '#03160d' : GLOW_DIM, 'font-family': font }, shortName(e.name)));
  }
  return svg;
}

const METER = { w: 96, h: 68 };
const METER_CX = METER.w / 2;
const METER_CY = METER.h - 8;
const METER_R = METER.h - 18;
const meterAngle = (v) => ((-50 + v * 100) * Math.PI) / 180;

/** De naaldmeter: een schaal van 0 tot 10 met een rode zone; het draaiende deel is `needle`. */
function buildMeter() {
  const svg = s('svg', { viewBox: `0 0 ${METER.w} ${METER.h}`, width: METER.w, height: METER.h, role: 'img' });
  const label = s('title', {}, '');
  svg.append(label,
    s('defs', {}, s('linearGradient', { id: 'tn-mg', x1: 0, y1: 0, x2: 1, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#071611' }), s('stop', { offset: 1, 'stop-color': '#030a08' }))),
    s('rect', { x: 1, y: 1, width: METER.w - 2, height: METER.h - 2, rx: 8, fill: 'url(#tn-mg)', stroke: GLASS_LINE }),
    s('rect', { x: 1, y: 1, width: METER.w - 2, height: (METER.h - 2) / 2, rx: 8, fill: 'rgba(255,255,255,.07)' }));
  const point = (v, r) => [METER_CX + Math.sin(meterAngle(v)) * r, METER_CY - Math.cos(meterAngle(v)) * r];
  const [x0, y0] = point(0, METER_R);
  const [xr, yr] = point(0.8, METER_R);
  const [x1, y1] = point(1, METER_R);
  svg.append(
    s('path', { d: `M${x0} ${y0} A${METER_R} ${METER_R} 0 0 1 ${xr} ${yr}`, fill: 'none', stroke: GLOW, 'stroke-opacity': 0.7, 'stroke-width': 1.2 }),
    s('path', { d: `M${xr} ${yr} A${METER_R} ${METER_R} 0 0 1 ${x1} ${y1}`, fill: 'none', stroke: '#ff5a3a', 'stroke-width': 2.6 }));
  for (let i = 0; i <= 10; i++) {
    const major = i % 2 === 0;
    const red = i >= 8;
    const [ax, ay] = point(i / 10, METER_R);
    const [bx, by] = point(i / 10, METER_R - (major ? 9 : 5));
    svg.append(s('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: red ? '#ff5a3a' : GLOW, 'stroke-width': major ? 1.3 : 0.9 }));
    if (major) {
      const [tx, ty] = point(i / 10, METER_R - 17);
      svg.append(s('text', { x: tx, y: ty + 3, 'font-size': 8, 'text-anchor': 'middle', fill: red ? '#ff8a6a' : GLOW_DIM, 'font-family': "Roboto Condensed, 'Liberation Sans Narrow', sans-serif" }, String(i)));
    }
  }
  const caption = s('text', { x: 9, y: METER.h - 6, 'font-size': 6.5, 'letter-spacing': 0.8, fill: GLOW_DIM, 'font-family': 'Roboto, sans-serif' }, '');
  const tipY = METER_CY - (METER_R + 2);
  const needle = s('g', {},
    s('line', { x1: METER_CX, y1: METER_CY, x2: METER_CX, y2: tipY, stroke: '#000', 'stroke-opacity': 0.5, 'stroke-width': 3, transform: 'translate(1.5 1.5)' }),
    s('line', { x1: METER_CX, y1: METER_CY, x2: METER_CX, y2: tipY, stroke: POINTER, 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
  svg.append(caption, needle, s('circle', { cx: METER_CX, cy: METER_CY, r: 5, fill: '#2a2a30', stroke: '#8d8d96' }));
  return { svg, needle, caption, label };
}

/** De metalen knop. Het licht (face, ring, spec) staat stil; alleen `rot` (ribbels en streepje) draait. */
function buildKnob() {
  const rot = h('div', { class: 'rot' }, h('div', { class: 'flutes' }), h('div', { class: 'notch' }));
  const kn = h('div', { class: 'kn' }, h('div', { class: 'well' }), h('div', { class: 'metal' }), rot, h('div', { class: 'ring' }), h('div', { class: 'face' }), h('div', { class: 'spec' }));
  return { kn, rot };
}

/** Het teken op de drukknop: twee streepjes (speelt of verbindt) of een driehoek (gepauzeerd). */
function capGlyph(playing) {
  const fill = '#2a2c33';
  return s('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' },
    playing
      ? [s('rect', { x: 2.5, y: 1.5, width: 3.2, height: 11, rx: 0.6, fill }), s('rect', { x: 8.3, y: 1.5, width: 3.2, height: 11, rx: 0.6, fill })]
      : s('path', { d: 'M3.4 1.4 12 7 3.4 12.6Z', fill }));
}

function arrowIcon(direction) {
  const d = direction < 0 ? 'M15 5v14L6 12z' : 'M9 5v14l9-7z';
  return s('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' }, s('path', { d }));
}

export function createTuner() {
  let tables = null;
  let tablesFor = null;
  let band = state.band;
  let p = 0.5;                 // de wijzer: 0 (links) tot 1 (rechts)
  let target = 0.5;            // waar de wijzer heen glijdt als niemand eraan draait
  let knobAngle = 0;           // graden, loopt mee met de wijzer
  let drag = null;             // { kind: 'knob' | 'glass', ... } zolang er een vinger of muis op zit
  let commitTimer = 0;
  let lastCurrentId;
  let placed = false;          // de wijzer heeft zijn eerste plek gekregen (zodra de zenders er zijn)
  let rebuilt = false;         // de tabel is opnieuw gemaakt (nieuwe zenderlijst)
  let lastFrame = 0;
  let scaleKey = '';
  let lastWheel = 0;
  const needle = new Needle();

  const bandButtons = {
    fm: h('button', { class: 'tn-band', type: 'button', onclick: () => chooseBand('fm') }, 'FM'),
    dab: h('button', { class: 'tn-band', type: 'button', onclick: () => chooseBand('dab') }, 'DAB+')
  };
  const lamp = h('div', { class: 'tn-lamp' }, h('u'), 'STEREO');
  const glass = h('div', { class: 'tn-glass' });
  const pointer = h('div', { class: 'tn-ptr' });
  const meter = buildMeter();
  const vu = h('div', { class: 'tn-vu' }, meter.svg);
  const prev = h('button', { class: 'tn-arrow l', type: 'button', onclick: () => seek(-1) }, arrowIcon(-1));
  const next = h('button', { class: 'tn-arrow r', type: 'button', onclick: () => seek(1) }, arrowIcon(1));
  const { kn, rot } = buildKnob();
  const knob = h('div', { class: 'tn-knob', role: 'slider', tabindex: '0', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '50' }, kn);
  const cap = h('button', { class: 'tn-cap', type: 'button', onclick: toggle });   // de drukknop in het midden van de draaiknop
  const nameText = h('div', { class: 'n' });
  const freqText = h('div', { class: 'g' });
  const dial = h('div', { class: 'tn', role: 'group' },
    h('div', { class: 'tn-bands' }, bandButtons.fm, bandButtons.dab), lamp, glass,
    h('div', { class: 'tn-row' }, vu, prev, knob, cap, next, h('div', { class: 'tn-stn' }, nameText, freqText)));
  const el = h('div', { class: 'tuner' }, dial);
  glass.append(pointer);

  // ---------------------------------------------------------------- de schaal en de zenders

  function table() {
    if (tablesFor !== state.stations) {
      tables = buildTable(state.stations);
      tablesFor = state.stations;
      scaleKey = '';
      rebuilt = true;
    }
    return tables[band];
  }

  const entryAt = (x) => {
    const entries = table().entries;
    const i = nearestIndex(entries, x);
    return i < 0 ? null : entries[i];
  };

  /** De wijzer verplaatsen; de knop draait mee, als bij een echte radio. */
  function movePointer(next) {
    const clamped = clamp(next, 0, 1);
    knobAngle += knobDegrees(p, clamped, band);
    p = clamped;
  }

  function jumpTo(x) {
    p = target = clamp(x, 0, 1);
  }

  const busy = () => drag !== null || commitTimer !== 0;

  function scheduleCommit(ms) {
    clearTimeout(commitTimer);
    commitTimer = setTimeout(commit, ms);
  }

  /** Klaar met afstemmen: de wijzer klikt vast op de dichtstbijzijnde zender en die gaat spelen. */
  function commit() {
    commitTimer = 0;
    const entry = entryAt(p);
    if (!entry) return;
    if (!drag) target = entry.x;
    if (entry.id !== state.currentId) play(entry.id);
  }

  function chooseBand(next) {
    if (next === band) return;
    band = next;
    setBand(next);
    scaleKey = '';
    const entry = table().byId.get(state.currentId);
    jumpTo(entry ? entry.x : 0.5);
    render();
  }

  function seek(direction) {
    const entries = table().entries;
    const i = seekFrom(entries, target, direction);
    if (i < 0) return;
    target = entries[i].x;
    drag = null;
    scheduleCommit(SETTLE_MS - 150);
  }

  // ---------------------------------------------------------------- bediening: knob, schaal, wiel en toetsen

  const angleOf = (event) => {
    const box = knob.getBoundingClientRect();
    return Math.atan2(event.clientY - (box.top + box.height / 2), event.clientX - (box.left + box.width / 2));
  };

  knob.addEventListener('pointerdown', (event) => {
    if (event.button > 0) return;
    event.preventDefault();
    knob.setPointerCapture?.(event.pointerId);
    knob.focus({ preventScroll: true });
    drag = { kind: 'knob', id: event.pointerId, angle: angleOf(event) };
    clearTimeout(commitTimer);
    commitTimer = 0;
  });
  knob.addEventListener('pointermove', (event) => {
    if (!drag || drag.kind !== 'knob' || drag.id !== event.pointerId) return;
    const angle = angleOf(event);
    let delta = angle - drag.angle;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    drag.angle = angle;
    movePointer(turnKnob(p, (delta * 180) / Math.PI, band));
    target = p;
    scheduleCommit(SETTLE_MS);
  });

  const fractionAt = (event) => {
    const box = glass.getBoundingClientRect();
    return clamp((((event.clientX - box.left) / box.width) * GLASS_W - MARGIN) / SPAN, 0, 1);
  };
  glass.addEventListener('pointerdown', (event) => {
    if (event.button > 0) return;
    event.preventDefault();
    glass.setPointerCapture?.(event.pointerId);
    drag = { kind: 'glass', id: event.pointerId };
    movePointer(fractionAt(event));
    target = p;
    scheduleCommit(SETTLE_MS);
  });
  glass.addEventListener('pointermove', (event) => {
    if (!drag || drag.kind !== 'glass' || drag.id !== event.pointerId) return;
    movePointer(fractionAt(event));
    target = p;
    scheduleCommit(SETTLE_MS);
  });
  const release = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    scheduleCommit(120);   // de wijzer klikt vast en de zender speelt
  };
  for (const part of [knob, glass]) {
    part.addEventListener('pointerup', release);
    part.addEventListener('pointercancel', release);
  }

  // Het wiel stemt af: een stap per tik. De toetsen werken op de knop (tab ernaartoe); de pijltoetsen zijn dan voor de tuner en
  // niet voor "vorige/volgende in de lijst".
  dial.addEventListener('wheel', (event) => {
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheel < 120 || event.deltaY === 0) return;
    lastWheel = now;
    seek(event.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  knob.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    seek(step);
  });

  // ---------------------------------------------------------------- tekenen

  function render() {
    el.hidden = state.vis.controls !== 'tuner';
    if (el.hidden) return;
    band = state.band;
    const { entries, byId } = table();
    const favorites = state.favorites;
    const key = `${band}|${state.currentId ?? ''}|${[...favorites].filter((id) => byId.has(id)).sort().join(',')}|${entries.length}`;
    if (key !== scaleKey) {
      scaleKey = key;
      glass.replaceChildren(buildScale(band, entries, favorites, state.currentId), pointer);
    }
    dial.setAttribute('aria-label', tr('Tuner', 'Tuner'));
    for (const id of ['fm', 'dab']) {
      bandButtons[id].setAttribute('aria-pressed', String(band === id));
      bandButtons[id].setAttribute('aria-label', id === 'fm' ? tr('FM-band', 'FM band') : tr('DAB+-band', 'DAB+ band'));
    }
    prev.setAttribute('aria-label', tr('Vorige zender op de schaal', 'Previous station on the dial'));
    next.setAttribute('aria-label', tr('Volgende zender op de schaal', 'Next station on the dial'));
    knob.setAttribute('aria-label', tr('Afstemknop', 'Tuning knob'));
    const playing = state.status === 'playing' || state.status === 'loading';
    const glyph = playing ? 'pause' : 'play';
    if (cap.getAttribute('data-glyph') !== glyph) {
      cap.setAttribute('data-glyph', glyph);
      cap.replaceChildren(capGlyph(playing));
    }
    cap.classList.toggle('busy', state.status === 'loading');   // groene ring terwijl er verbonden wordt
    cap.setAttribute('aria-label', playing ? tr('Pauze', 'Pause') : tr('Afspelen', 'Play'));
    meter.label.textContent = tr('Signaalsterkte', 'Signal strength');
    meter.caption.textContent = tr('SIGNAAL', 'SIGNAL');
    // De zender die speelt is veranderd (lijst, vorige/volgende, een andere band) of de lijst is nieuw: de wijzer glijdt erheen,
    // tenzij je er zelf aan draait. De allereerste keer springt hij er meteen heen.
    const entry = byId.get(state.currentId);
    if (!placed && state.stations.length) {
      placed = true;
      lastCurrentId = state.currentId;
      rebuilt = false;
      jumpTo(entry ? entry.x : 0.5);
    } else if ((state.currentId !== lastCurrentId || rebuilt) && !busy()) {
      lastCurrentId = state.currentId;
      rebuilt = false;
      if (entry) target = entry.x;
    }
  }

  const showFreq = (entry) => (entry.unit ? `${entry.label} ${entry.unit}` : `${entry.label} · ${entry.sub}`);

  /** Elk beeld: de wijzer, de knop en de naald (de veer) bijwerken. `t` in seconden. */
  function frame(t) {
    if (el.hidden) return;
    const dt = Math.min(0.1, Math.max(0, t - lastFrame));
    lastFrame = t;
    if (!drag && p !== target) movePointer(approach(p, target, dt));
    const x = sx(p);
    pointer.style.transform = `translateX(${x.toFixed(2)}px)`;
    rot.style.transform = `rotate(${knobAngle.toFixed(2)}deg)`;

    const entry = entryAt(p);
    const live = state.currentId !== null && state.currentId !== undefined && Boolean(currentStation());
    const onCurrent = entry ? (live ? entry.id === state.currentId : true) : false;
    const quality = entry ? tuneQuality(p, entry.x, band) : 0;
    const wanted = needleTarget(quality, live ? state.status : 'idle', onCurrent);
    const value = needle.step(dt, clamp(wanted + needleJitter(t, wanted), 0, 1));
    meter.needle.setAttribute('transform', `rotate(${(-50 + value * 100).toFixed(2)} ${METER_CX} ${METER_CY})`);

    const stereo = onCurrent && live && state.status === 'playing';
    if (lamp.classList.contains('on') !== stereo) lamp.classList.toggle('on', stereo);
    const name = entry ? entry.name : tr('Geen zenders', 'No stations');
    if (nameText.textContent !== name) nameText.textContent = name;
    const freq = entry ? showFreq(entry) : '';
    if (freqText.textContent !== freq) freqText.textContent = freq;
    const valueText = entry ? `${entry.name}, ${freq}` : '';
    if (knob.getAttribute('aria-valuetext') !== valueText) knob.setAttribute('aria-valuetext', valueText);
    knob.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }

  /** Het ontwerp (382 x 248) schalen naar de ruimte: de breedte van het scherm en niet meer dan 45 % van de hoogte. */
  function fit(width, height) {
    if (!width || !height) return;
    const scale = clamp(Math.min(1.15, (width - 28) / DESIGN_W, (height * 0.45) / DESIGN_H), 0.5, 1.15);
    el.style.width = `${Math.round(DESIGN_W * scale)}px`;
    el.style.height = `${Math.round(DESIGN_H * scale)}px`;
    dial.style.transform = `scale(${scale.toFixed(4)})`;
  }

  subscribe(render);
  render();

  return { el, frame, fit };
}
