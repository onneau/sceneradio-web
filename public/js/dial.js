// De virtuele tuner (Idee 46): elke zender krijgt een vaste frequentie op een FM-schaal en een DAB+-schaal, de wijzer klikt
// vast op de dichtstbijzijnde zender en de naaldmeter slaat uit bij "signaalsterkte". Dit is een virtuele radio: de zenders
// blijven internetstreams en de frequentie is alleen een manier om ze te vinden.
//
// Dit bestand doet geen DOM-werk, zodat het te testen is. De Android-apps rekenen op dezelfde manier (zie TunerMath.kt):
// dezelfde hash en volgorde, dus dezelfde zender staat daar op dezelfde frequentie.

// Plekken ("slots") op de schaal. FM: 87,5 tot 108,0 MHz in stappen van 0,05 MHz. DAB+: de 38 blokken 5A t/m 13F van band III,
// met per blok 12 plekken (in het echt zitten er meerdere zenders in één blok).
export const FM_FIRST_MHZ = 87.5;
export const FM_STEP_MHZ = 0.05;
export const FM_SLOTS = 411; // 87,50 .. 108,00
export const DAB_BLOCKS = [
  ['5A', 174.928], ['5B', 176.640], ['5C', 178.352], ['5D', 180.064],
  ['6A', 181.936], ['6B', 183.648], ['6C', 185.360], ['6D', 187.072],
  ['7A', 188.928], ['7B', 190.640], ['7C', 192.352], ['7D', 194.064],
  ['8A', 195.936], ['8B', 197.648], ['8C', 199.360], ['8D', 201.072],
  ['9A', 202.928], ['9B', 204.640], ['9C', 206.352], ['9D', 208.064],
  ['10A', 209.936], ['10B', 211.648], ['10C', 213.360], ['10D', 215.072],
  ['11A', 216.928], ['11B', 218.640], ['11C', 220.352], ['11D', 222.064],
  ['12A', 223.936], ['12B', 225.648], ['12C', 227.360], ['12D', 229.072],
  ['13A', 230.784], ['13B', 232.496], ['13C', 234.208], ['13D', 235.776], ['13E', 237.488], ['13F', 239.200]
];
export const DAB_PER_BLOCK = 12;
export const DAB_SLOTS = DAB_BLOCKS.length * DAB_PER_BLOCK; // 456

export const BANDS = {
  fm: { id: 'fm', slots: FM_SLOTS, salt: '#fm' },
  dab: { id: 'dab', slots: DAB_SLOTS, salt: '#dab' }
};

/** Hoeveel graden de knop draait per plek op de schaal (de hele schaal is dus meerdere keren rond). */
export const DEGREES_PER_SLOT = 3.6;
/** Op zoveel plekken van een zender (gemeten in plekken) neemt de naald nog een beetje signaal waar. */
export const CAPTURE_SLOTS = 1.4;
/** Zoveel milliseconden na de laatste beweging van de knop schakelt de muziek om. */
export const SETTLE_MS = 500;

/** FNV-1a (32 bits) over de UTF-8-bytes van de tekst; dezelfde uitkomst als in de Android-apps. */
export function hash32(text) {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(String(text))) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Verdeelt zenders over de plekken van een band, vast per zender: de plek volgt uit de hash van de sleutel (bij ons het id).
 * De volgorde is hash, daarna sleutel (dus niet de lijstvolgorde), en een bezette plek schuift door naar de volgende vrije.
 * Een nieuwe zender verplaatst daardoor alleen de zenders waar hij mee botst. Zijn er meer zenders dan plekken, dan delen
 * de laatste een plek (ze blijven wel afzonderlijk te kiezen met de pijltjes).
 */
export function assignSlots(keys, slotCount, salt = '') {
  const entries = [...new Set(keys.map(String))].map((key) => ({ key, hash: hash32(key + salt) }));
  entries.sort((a, b) => a.hash - b.hash || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const taken = new Uint8Array(slotCount);
  let free = slotCount;
  const slots = new Map();
  for (const entry of entries) {
    let slot = entry.hash % slotCount;
    if (free > 0) {
      while (taken[slot]) slot = (slot + 1) % slotCount;
      taken[slot] = 1;
      free--;
    }
    slots.set(entry.key, slot);
  }
  return slots;
}

/** Wat er op het scherm staat bij een plek: { label, sub, unit }. FM: "98.10" + "MHz". DAB+: "11D" + "222.064". */
export function describeSlot(band, slot) {
  if (band === 'dab') {
    const [label, mhz] = DAB_BLOCKS[Math.min(DAB_BLOCKS.length - 1, Math.max(0, Math.floor(slot / DAB_PER_BLOCK)))];
    return { label, sub: mhz.toFixed(3), unit: '' };
  }
  const mhz = Math.round((FM_FIRST_MHZ + slot * FM_STEP_MHZ) * 100) / 100;
  return { label: mhz.toFixed(2), sub: 'MHz', unit: 'MHz' };
}

/** De plek als deel van de schaal, 0 (links) tot 1 (rechts). */
export const fraction = (band, slot) => slot / (BANDS[band].slots - 1);

/**
 * Korte naam voor het vlaggetje op de schaal (hooguit 3 tekens): een getal met letters of van 3 cijfers staat zelf ("3FM", "538"),
 * een kort getal krijgt de beginletters ervoor ("NPO Radio 2" = "NR2"), anders de beginletters ("Sky Radio" = "SR", "Qmusic" = "QMU").
 */
export function shortName(name) {
  const clean = String(name || '').replace(/[^\p{L}\p{N} ]/gu, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const numberIndex = words.findIndex((w) => /^\d/u.test(w));
  if (numberIndex >= 0) {
    const token = words[numberIndex];
    if (/\p{L}/u.test(token) || token.length >= 3) return token.slice(0, 3).toUpperCase();
    const letters = words.filter((_, i) => i !== numberIndex && /^\p{L}/u.test(words[i])).map((w) => w[0]).join('').slice(0, 3 - token.length);
    return (letters + token).toUpperCase();
  }
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}

/**
 * De tabel van beide banden voor een lijst zenders ({ id, name }). Per band: entries gesorteerd op plek (en id),
 * elk { id, name, slot, x, label, sub, unit }, en byId.
 */
export function buildTable(stations) {
  const table = {};
  for (const band of Object.values(BANDS)) {
    const slots = assignSlots(stations.map((s) => s.id), band.slots, band.salt);
    const entries = stations.map((s) => {
      const slot = slots.get(String(s.id));
      return { id: s.id, name: s.name, slot, x: fraction(band.id, slot), ...describeSlot(band.id, slot) };
    });
    entries.sort((a, b) => a.slot - b.slot || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    table[band.id] = { band: band.id, slots: band.slots, entries, byId: new Map(entries.map((e) => [e.id, e])) };
  }
  return table;
}

/** De index van de zender het dichtst bij de wijzer (fractie 0 tot 1), of -1 zonder zenders. */
export function nearestIndex(entries, p) {
  if (!entries.length) return -1;
  let lo = 0;
  let hi = entries.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (entries[mid].x < p) lo = mid + 1; else hi = mid;
  }
  if (lo > 0 && Math.abs(entries[lo - 1].x - p) <= Math.abs(entries[lo].x - p)) return lo - 1;
  return lo;
}

/** De volgende (+1) of vorige (-1) zender op de schaal vanaf index `index`; aan het einde gaat het rond. */
export function seekIndex(count, index, direction) {
  if (count <= 0) return -1;
  if (index < 0) return direction > 0 ? 0 : count - 1;
  return (index + (direction > 0 ? 1 : -1) + count) % count;
}

/**
 * Zoeken vanaf de wijzer (fractie x): staat de wijzer op een zender, dan de volgende of vorige in de lijst; staat hij ertussen, dan de
 * eerste zender in die richting. Aan het einde van de schaal gaat het rond.
 */
export function seekFrom(entries, x, direction) {
  if (!entries.length) return -1;
  const near = nearestIndex(entries, x);
  if (Math.abs(entries[near].x - x) < 1e-6) return seekIndex(entries.length, near, direction);
  if (direction > 0) {
    const i = entries.findIndex((e) => e.x > x);
    return i < 0 ? 0 : i;
  }
  for (let i = entries.length - 1; i >= 0; i--) if (entries[i].x < x) return i;
  return entries.length - 1;
}

/** De wijzer na een draai aan de knop (in graden, rechtsom is positief), binnen de schaal. */
export function turnKnob(p, degrees, band) {
  const next = p + degrees / (DEGREES_PER_SLOT * (BANDS[band].slots - 1));
  return Math.min(1, Math.max(0, next));
}

/** Hoeveel graden de knop draait als de wijzer van de ene naar de andere plek loopt. */
export function knobDegrees(from, to, band) {
  return (to - from) * (BANDS[band].slots - 1) * DEGREES_PER_SLOT;
}

/** Hoe goed de wijzer op een zender staat: 1 precies erop, daarna snel minder (afstand in plekken). */
export function tuneQuality(p, entryX, band) {
  const slots = Math.abs(p - entryX) * (BANDS[band].slots - 1);
  return Math.exp(-((slots / CAPTURE_SLOTS) ** 2));
}

// Wat de stream doet telt mee voor het signaal: als hij hapert zakt de naald, ook bij een goede afstemming.
const STREAM_FACTOR = { playing: 1, loading: 0.4, paused: 0.85, error: 0.05, idle: 0.35 };
const NEEDLE_FLOOR = 0.05;  // de naald rust nooit helemaal op nul: ruis
const NEEDLE_PEAK = 0.9;

/** Waar de naald naartoe wil (0 tot 1): afstemming x toestand van de stream. `status` geldt alleen als de wijzer op de zender staat die speelt. */
export function needleTarget(quality, status, onCurrent = true) {
  const q = Math.min(1, Math.max(0, quality));
  const factor = onCurrent ? (STREAM_FACTOR[status] ?? STREAM_FACTOR.idle) : 1;
  return NEEDLE_FLOOR + (NEEDLE_PEAK - NEEDLE_FLOOR) * q * factor;
}

/** Een lichte trilling als er een goed signaal is, zodat de naald leeft (deterministisch, afhankelijk van de tijd in seconden). */
export function needleJitter(t, target) {
  const strength = Math.max(0, target - 0.4) * 0.03;
  return (Math.sin(t * 7.3) + Math.sin(t * 12.9 + 1.7) * 0.6) * strength;
}

/** Een veer met een klein beetje doorschieten: de naald slaat uit en veert terug als een echte. */
export class Needle {
  constructor() {
    this.value = 0;
    this.velocity = 0;
  }

  step(dt, target) {
    const stiffness = 90;
    const damping = 2 * Math.sqrt(stiffness) * 0.62;
    let left = Math.min(0.2, Math.max(0, dt));
    while (left > 0) {
      const h = Math.min(0.01, left);
      this.velocity += (stiffness * (target - this.value) - damping * this.velocity) * h;
      this.value += this.velocity * h;
      left -= h;
    }
    this.value = Math.min(1, Math.max(0, this.value));
    return this.value;
  }
}

/** Een waarde zacht naar het doel laten lopen (voor de wijzer); `rate` in 1/seconde. */
export function approach(current, target, dt, rate = 14) {
  const k = 1 - Math.exp(-Math.max(0, dt) * rate);
  const next = current + (target - current) * k;
  return Math.abs(target - next) < 0.00005 ? target : next;
}
