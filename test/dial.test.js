// Tests voor de virtuele tuner (Idee 46): vaste frequentie per zender, afstemmen en de naald. Pure logica, geen browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hash32, assignSlots, describeSlot, buildTable, nearestIndex, seekIndex, seekFrom, turnKnob, knobDegrees, tuneQuality,
  needleTarget, needleJitter, Needle, approach, shortName, fraction,
  BANDS, DAB_BLOCKS, DAB_SLOTS, FM_SLOTS, CAPTURE_SLOTS, DEGREES_PER_SLOT
} from '../public/js/dial.js';

const stations = (n) => Array.from({ length: n }, (_, i) => ({ id: `zender-${i}`, name: `Zender ${i}` }));

test('tuner: de hash is FNV-1a over UTF-8 (dezelfde waarden als in de Android-apps)', () => {
  assert.equal(hash32('qmusic#fm'), 4224237865);
  assert.equal(hash32('qmusic#dab'), 4009126363);
  assert.equal(hash32('npo-radio-1#fm'), 1798925448);
  assert.equal(hash32('é#fm'), 1640403447); // twee bytes in UTF-8
  assert.equal(hash32(''), 0x811c9dc5);
});

test('tuner: de banden hebben het juiste aantal plekken en de goede eerste en laatste frequentie', () => {
  assert.equal(FM_SLOTS, 411);
  assert.equal(DAB_BLOCKS.length, 38);
  assert.equal(DAB_SLOTS, 456);
  assert.deepEqual(describeSlot('fm', 0), { label: '87.50', sub: 'MHz', unit: 'MHz' });
  assert.equal(describeSlot('fm', 410).label, '108.00');
  assert.equal(describeSlot('fm', 231).label, '99.05');
  assert.deepEqual(describeSlot('dab', 0), { label: '5A', sub: '174.928', unit: '' });
  assert.equal(describeSlot('dab', 12).label, '5B');
  assert.equal(describeSlot('dab', DAB_SLOTS - 1).label, '13F');
  assert.equal(fraction('fm', 0), 0);
  assert.equal(fraction('fm', 410), 1);
});

test('tuner: een zender krijgt altijd dezelfde plek, ook als de lijst anders gesorteerd is', () => {
  const list = stations(111);
  const a = buildTable(list);
  const b = buildTable([...list].reverse());
  for (const band of ['fm', 'dab']) {
    for (const e of a[band].entries) assert.equal(b[band].byId.get(e.id).slot, e.slot, `${e.id} in ${band}`);
  }
  // bekende uitkomst: vaste plek per zender (hetzelfde in de Android-apps)
  const t = buildTable([{ id: 'qmusic', name: 'Qmusic' }, { id: 'npo-radio-1', name: 'NPO Radio 1' }, { id: 'radio-538', name: 'Radio 538' }, { id: 'sky-radio', name: 'Sky Radio' }]);
  assert.deepEqual(t.fm.entries.map((e) => `${e.id}:${e.slot}:${e.label}`), ['qmusic:4:87.70', 'npo-radio-1:231:99.05', 'sky-radio:282:101.60', 'radio-538:378:106.40']);
  assert.deepEqual(t.dab.entries.map((e) => `${e.id}:${e.slot}:${e.label}:${e.sub}`), ['npo-radio-1:16:5B:176.640', 'qmusic:355:12B:225.648', 'sky-radio:368:12C:227.360', 'radio-538:389:13A:230.784']);
});

test('tuner: geen twee zenders op dezelfde plek zolang er plek is, alles binnen de schaal', () => {
  for (const n of [1, 40, 111, 300, 411]) {
    const table = buildTable(stations(n));
    const slots = table.fm.entries.map((e) => e.slot);
    assert.equal(new Set(slots).size, n, `${n} zenders op FM`);
    assert.ok(slots.every((s) => s >= 0 && s < FM_SLOTS));
    assert.ok(table.fm.entries.every((e) => e.x >= 0 && e.x <= 1));
  }
  const dab = buildTable(stations(456)).dab.entries.map((e) => e.slot);
  assert.equal(new Set(dab).size, 456, 'DAB+ kan alle 456 plekken vullen');
  const full = buildTable(stations(500)); // meer zenders dan plekken: de laatste delen een plek, niemand valt weg
  assert.equal(full.fm.entries.length, 500);
  assert.ok(full.fm.entries.every((e) => e.slot >= 0 && e.slot < FM_SLOTS));
});

test('tuner: een nieuwe zender schuift alleen de zenders op waar hij mee botst', () => {
  const before = buildTable(stations(111));
  const after = buildTable([...stations(111), { id: 'nieuwe-zender', name: 'Nieuwe zender' }]);
  let moved = 0;
  for (const e of before.fm.entries) if (after.fm.byId.get(e.id).slot !== e.slot) moved++;
  assert.ok(moved <= 4, `na een nieuwe zender verschoven er ${moved} zenders`);
  assert.equal(after.fm.byId.size, 112);
});

test('tuner: dezelfde zender heeft in FM en DAB+ een eigen plek', () => {
  const table = buildTable(stations(50));
  const differs = table.fm.entries.filter((e) => fraction('dab', table.dab.byId.get(e.id).slot) !== e.x);
  assert.ok(differs.length > 40);
});

test('tuner: dubbele sleutels tellen één keer', () => {
  const slots = assignSlots(['a', 'a', 'b'], 10, '#x');
  assert.equal(slots.size, 2);
});

test('tuner: de dichtstbijzijnde zender, en rondgaan met de pijltjes', () => {
  const entries = [0.1, 0.3, 0.31, 0.9].map((x, i) => ({ id: `z${i}`, x }));
  assert.equal(nearestIndex(entries, 0), 0);
  assert.equal(nearestIndex(entries, 0.19), 0);
  assert.equal(nearestIndex(entries, 0.21), 1);
  assert.equal(nearestIndex(entries, 0.305), 1);
  assert.equal(nearestIndex(entries, 0.312), 2);
  assert.equal(nearestIndex(entries, 0.6), 2, 'de dichtstbijzijnde wint');
  assert.equal(nearestIndex([{ x: 0.2 }, { x: 0.4 }], 0.3), 0, 'precies in het midden: de lagere frequentie');
  assert.equal(nearestIndex(entries, 0.7), 3);
  assert.equal(nearestIndex(entries, 1), 3);
  assert.equal(nearestIndex([], 0.5), -1);
  assert.equal(seekIndex(4, 3, 1), 0);
  assert.equal(seekIndex(4, 0, -1), 3);
  assert.equal(seekIndex(4, 1, 1), 2);
  assert.equal(seekIndex(4, -1, 1), 0);
  assert.equal(seekIndex(4, -1, -1), 3);
  assert.equal(seekIndex(0, -1, 1), -1);
});

test('tuner: zoeken gaat vanaf de wijzer naar de volgende of vorige zender, ook tussen twee zenders in', () => {
  const entries = [0.1, 0.3, 0.31, 0.9].map((x, i) => ({ id: `z${i}`, x }));
  assert.equal(seekFrom(entries, 0.3, 1), 2, 'op een zender: de volgende');
  assert.equal(seekFrom(entries, 0.3, -1), 0);
  assert.equal(seekFrom(entries, 0.5, 1), 3, 'tussen twee zenders: de eerste in die richting');
  assert.equal(seekFrom(entries, 0.5, -1), 2);
  assert.equal(seekFrom(entries, 0.9, 1), 0, 'aan het einde rond');
  assert.equal(seekFrom(entries, 0.1, -1), 3);
  assert.equal(seekFrom(entries, 0.95, 1), 0);
  assert.equal(seekFrom(entries, 0.05, -1), 3);
  assert.equal(seekFrom([], 0.5, 1), -1);
  const same = [{ x: 0.4 }, { x: 0.4 }, { x: 0.8 }];
  assert.equal(seekFrom(same, 0.4, 1), 1, 'twee zenders op één plek blijven met de pijltjes bereikbaar');
});

test('tuner: de knop draait de wijzer, binnen de schaal, en de wijzer draait de knop mee', () => {
  const degreesForWholeDial = DEGREES_PER_SLOT * (FM_SLOTS - 1);
  assert.ok(Math.abs(turnKnob(0, degreesForWholeDial, 'fm') - 1) < 1e-9);
  assert.equal(turnKnob(0.5, 99999, 'fm'), 1);
  assert.equal(turnKnob(0.5, -99999, 'dab'), 0);
  assert.ok(Math.abs(turnKnob(0.5, 36, 'fm') - (0.5 + 10 / 410)) < 1e-9, '10 plekken = 36 graden');
  assert.ok(Math.abs(knobDegrees(0.2, 0.2 + 10 / 410, 'fm') - 36) < 1e-9);
  assert.ok(degreesForWholeDial > 1440, 'de hele schaal is meer dan vier keer rond');
});

test('tuner: signaal is het hoogst precies op de zender en zakt daarvandaan', () => {
  const x = 0.5;
  const slot = 1 / (BANDS.fm.slots - 1);
  assert.equal(tuneQuality(x, x, 'fm'), 1);
  assert.ok(tuneQuality(x + slot, x, 'fm') > 0.4 && tuneQuality(x + slot, x, 'fm') < 0.8);
  assert.ok(tuneQuality(x + 3 * slot, x, 'fm') < 0.05);
  assert.ok(tuneQuality(x + 2 * slot, x, 'fm') < tuneQuality(x + slot, x, 'fm'));
  assert.ok(tuneQuality(x - slot, x, 'fm') === tuneQuality(x + slot, x, 'fm'), 'links en rechts even sterk');
  assert.ok(CAPTURE_SLOTS > 1);
});

test('tuner: de naald volgt de stream (spelen hoog, bufferen laag, storing bijna nul, pauze tussendoor)', () => {
  const playing = needleTarget(1, 'playing');
  const loading = needleTarget(1, 'loading');
  const paused = needleTarget(1, 'paused');
  const error = needleTarget(1, 'error');
  assert.ok(playing > 0.85 && playing <= 0.9);
  assert.ok(loading > 0.3 && loading < 0.5);
  assert.ok(paused > loading && paused < playing);
  assert.ok(error < 0.15);
  assert.ok(needleTarget(0, 'playing') <= 0.06, 'tussen de zenders blijft alleen ruis over');
  assert.equal(needleTarget(1, 'error', false), playing, 'de toestand van de stream telt niet voor een andere zender dan die speelt');
  assert.ok(needleTarget(0.5, 'playing') > needleTarget(0.2, 'playing'));
  assert.ok(needleTarget(5, 'playing') <= 0.9 && needleTarget(-1, 'playing') >= 0.05, 'binnen de schaal, ook bij rare invoer');
  assert.ok(needleTarget(1, 'idle') < playing, 'zonder zender is er geen uitslag zoals bij spelen');
});

test('tuner: de naald veert naar zijn doel, schiet een klein beetje door en blijft binnen 0 en 1', () => {
  const needle = new Needle();
  let peak = 0;
  for (let i = 0; i < 300; i++) peak = Math.max(peak, needle.step(1 / 60, 0.8));
  assert.ok(Math.abs(needle.value - 0.8) < 0.01, `rust op ${needle.value}`);
  assert.ok(peak > 0.8 && peak < 0.9, `schiet door tot ${peak}`);
  for (let i = 0; i < 300; i++) needle.step(1 / 60, 0.05);
  assert.ok(needle.value < 0.07);
  const wild = new Needle();
  for (let i = 0; i < 100; i++) wild.step(5, 3); // een enorme tijdstap breekt de veer niet
  assert.ok(wild.value >= 0 && wild.value <= 1);
  assert.ok(Number.isFinite(wild.value));
  assert.equal(needleJitter(1, 0.2), 0, 'geen trilling bij zwak signaal');
  assert.ok(Math.abs(needleJitter(1.3, 0.9)) < 0.03);
});

test('tuner: de wijzer loopt zacht naar zijn doel en komt er precies aan', () => {
  let p = 0;
  for (let i = 0; i < 200; i++) p = approach(p, 1, 1 / 60);
  assert.equal(p, 1);
  assert.equal(approach(0.2, 0.2, 0.016), 0.2);
  const half = approach(0, 1, 0.05);
  assert.ok(half > 0.3 && half < 0.7);
  assert.equal(approach(0.3, 0.9, 0), 0.3);
});

test('tuner: korte namen voor de vlaggetjes', () => {
  assert.equal(shortName('Radio 538'), '538');
  assert.equal(shortName('NPO 3FM'), '3FM');
  assert.equal(shortName('NPO Radio 2'), 'NR2');
  assert.equal(shortName('Radio 10'), 'R10');
  assert.equal(shortName('Sky Radio'), 'SR');
  assert.equal(shortName('Qmusic'), 'QMU');
  assert.equal(shortName('  '), '?');
  assert.equal(shortName('<b>x</b>').includes('<'), false);
});
