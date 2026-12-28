// Names, limits and typing checks for everything in data/rates.json. Used by the page and again by the server.
// A path names one value in the file. Two are special: 'rules.smallRule' (one of three words) and 'hide.box' (true when hidden).
const two = k => [[`windows.${k}.mm09`, '0.9mm'], [`windows.${k}.mm12`, '1.2mm']];
const R = { unit: 'per foot', min: 50, max: 20000 }, X = { unit: 'per foot', min: 0, max: 5000, extra: 1 }, D = { unit: 'per door', min: 0, max: 100000, extra: 1 };
const G12 = 'Added to the 12mm glass rate';
export const GROUPS = [
  { title: 'Windows, sliding and fixed', note: 'Turn off a quality you do not want customers to choose.', example: 1, rows: [
    ['Economy', [['windows.economy.standard', '']], R, 'economy'], ['Deluxe', two('deluxe'), R, 'deluxe'], ['Box', two('box'), R, 'box'], ['Color Box', two('colorbox'), R, 'colorbox']] },
  { title: 'Windows that open', note: 'Without mesh.', rows: [['Single frame', [['openable.single', '']], R], ['Double frame', [['openable.double', '']], R]] },
  { title: 'Extras for windows and doors', note: 'Added to the rate for each foot. Silver, white, brown and champagne frames cost nothing extra.', rows: [
    ['One-way mirror glass', [['extras.oneWayMirror', '']], X], ['Tinted glass', [['extras.tinted', '']], X], ['Frosted glass', [['extras.frosted', '']], X],
    ['Fly mesh', [['extras.flyMesh', '']], X], ['Powder coating, black or any colour', [['extras.powderCoating', '']], X]] },
  { title: '12mm glass fronts', note: 'The tinted and frosted extras are used for glass railings too.', rows: [['Tempered', [['glass12.tempered', '']], R], ['Not tempered', [['glass12.plain', '']], R], ['Tinted', [['extras.front12Tinted', '']], X, 0, G12], ['Frosted', [['extras.front12Frosted', '']], X, 0, G12]] },
  { title: 'Doors, partitions and other work', rows: [
    ['Aluminium door', [['otherWork.door', '']], R], ['Office partition', [['otherWork.partition', '']], R], ['Glass railing', [['otherWork.railing', '']], R], ['Roller shutter', [['otherWork.shutter', '']], R]] },
  { title: 'Door fittings', note: 'Handle, lock, and hinges or floor machine, for each door. A door wider than 3.6 ft counts as two. Type 0 if they are already in your rate. If a box is empty, the website says fittings are not in the price.', rows: [
    ['On an aluminium door', [['doorFittings.door', '']], D], ['On a partition door', [['doorFittings.partition', '']], D], ['On a 12mm glass door', [['doorFittings.front', '']], D]] },
  { title: 'Large jobs', note: 'Above either number the website shows no price and asks for a site visit.', rows: [
    ['Largest total size', [['rules.maxSquareFeet', '']], { unit: 'square feet', min: 50, max: 5000, need: 1 }], ['Most pieces', [['rules.maxPieces', '']], { unit: 'pieces', min: 1, max: 200, need: 1 }]] },
  { title: 'Small windows', small: 1, rows: [['A side is small when it is under', [['rules.smallSide', '']], { unit: 'feet', min: 1, max: 10, need: 1 }]] }
];
export const QUALITIES = { economy: 'Economy', deluxe: 'Deluxe', box: 'Box', colorbox: 'Color Box' };
export const SMALL = {
  higher: ['Running feet or square feet, whichever costs more', ''],
  any: ['Running feet when one side is small', 'Long, narrow windows then cost less than their real size.'],
  both: ['Running feet only when both sides are small', '']
};
export const FIELDS = {};
for (const g of GROUPS) for (const [name, cells, kind] of g.rows) for (const [path, sub] of cells) FIELDS[path] = { ...kind, path, group: g, label: name + (sub ? ' ' + sub : '') };
FIELDS['rules.smallRule'] = { path: 'rules.smallRule', group: GROUPS.at(-1), label: 'How small windows are charged', choice: Object.keys(SMALL) };
for (const q in QUALITIES) FIELDS['hide.' + q] = { path: 'hide.' + q, group: GROUPS[0], label: QUALITIES[q], choice: [false, true] };

const hid = p => p.startsWith('hide.') && p.slice(5);
export const getRate = (rates, path) => hid(path) ? rates.hide.includes(hid(path)) : path.split('.').reduce((o, k) => o[k], rates);
export const setRate = (rates, path, v) => {
  if (hid(path)) { rates.hide = Object.keys(QUALITIES).filter(q => q === hid(path) ? v : rates.hide.includes(q)); return; }
  const p = path.split('.'), k = p.pop(); p.reduce((o, x) => o[x], rates)[k] = v;
};
export const money = n => n === null ? 'no rate' : 'Rs\u00a0' + n.toLocaleString('en-US');
export const say = (v, path) => { const f = FIELDS[path]; return hid(path) ? (v ? 'not shown' : 'shown') : f.choice ? SMALL[v][0].toLowerCase() : f.need ? v.toLocaleString('en-US') + ' ' + f.unit : money(v); };
// Feet charged for one window, the same sum as the estimator
export const feet = (w, h, r) => { const area = w * h, run = 2 * (w + h), a = w < r.smallSide, b = h < r.smallSide; return (r.smallRule === 'both' ? a && b : r.smallRule === 'any' ? a || b : (a || b) && run >= area) ? run : area; };

// What was typed -> { value } or { error }. Accepts "Rs 1,250", spaces and Urdu digits.
export function parseRate(text, path) {
  if (FIELDS[path].choice) return { value: text };
  const t = String(text).replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x6F0).replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660)
    .trim().replace(/^rs\.?\s*/i, '').replace(/\s*\/-$/, '');
  if (t && !/^(\d+|\d{1,3}(,\d{3})+)$/.test(t)) return { error: 'Type a whole number only, such as 950.' };
  const n = t ? Number(t.replace(/,/g, '')) : null, bad = checkValue(n, path);
  return bad ? { error: bad } : { value: n };
}
// Hard limits. Returns a message, or '' when the value is allowed.
export function checkValue(n, path) {
  const f = Object.hasOwn(FIELDS, path) && FIELDS[path];
  if (!f) return 'Unknown rate.';
  if (f.choice) return f.choice.includes(n) ? '' : 'Choose one of the answers.';
  if (n === null) return f.need ? 'This number is needed.' : '';
  if (!Number.isInteger(n)) return 'Type a whole number only, such as 950.';
  if (n < f.min) return `This is too low. The lowest allowed is ${f.min}.`;
  if (n > f.max) return `This is too high. The highest allowed is ${f.max.toLocaleString('en-US')}.`;
  return '';
}
// Words under a picture: one plain line.
export const cleanCaption = t => String(t).replace(/\s+/g, ' ').trim();
export const checkCaption = t => typeof t !== 'string' || t !== cleanCaption(t) || /[\u0000-\u001f\u007f<>]/.test(t) ? 'Use plain words only.' : t.length < 2 ? 'Write a few words about the picture.' : t.length > 60 ? `This is ${t.length - 60} letters too long.` : '';
// Pictures the client adds to the Projects page: three shapes, as [name, width, height], and a limit that keeps the page quick.
export const SHAPES = { tall: ['Tall', 900, 1200], wide: ['Wide', 1200, 900], square: ['Square', 1000, 1000] }, MAX_ADDED = 24;
export const shapeOk = (w, h) => Object.values(SHAPES).some(s => s[1] === w && s[2] === h);
// Allowed but suspicious: the person must tick a box before it is published.
export function doubt(from, to, path) {
  const f = FIELDS[path];
  if (from === to || hid(path)) return '';
  if (path === 'rules.smallRule' || path === 'rules.smallSide') return 'This can change the price of small windows.';
  if (f.need) return '';
  if (to === null) return f.unit === 'per door' ? '' : 'Customers will see no price for this.';
  if (from === null || from === 0) return '';
  if (to === 0) return 'This makes it free.';
  if (to === from * 10 || to === from * 100) return `This is ${to / from} times the old rate. Is there an extra 0?`;
  if (to * 10 === from) return 'This is one tenth of the old rate. Is a 0 missing?';
  const p = Math.round((to - from) / from * 100);
  return Math.abs(p) > 25 ? `This is ${Math.abs(p)}% ${p > 0 ? 'higher' : 'lower'} than before.` : '';
}
// Values that must agree with each other. Returns [path, message] pairs that must be fixed before publishing.
export function pairErrors(rates) {
  const out = [];
  for (const g of GROUPS) for (const [name, cells] of g.rows) if (cells.length === 2) {
    const [a, b] = cells.map(c => c[0]), x = getRate(rates, a), y = getRate(rates, b);
    if ((x === null) !== (y === null)) out.push([x === null ? a : b, `Fill in both ${name} rates, or leave both empty.`]);
    else if (x > y) out.push([a, `${name} 0.9mm must not cost more than 1.2mm.`]);
  }
  if (Object.keys(QUALITIES).every(q => rates.hide.includes(q))) out.push(['hide.economy', 'Customers must be able to choose at least one quality.']);
  return out;
}
// Unusual order between items. Shown as a warning, does not block.
export function orderNotes(rates) {
  const pairs = [['windows.economy.standard', 'windows.deluxe.mm09'], ['windows.deluxe.mm09', 'windows.box.mm09'], ['windows.deluxe.mm12', 'windows.box.mm12'], ['openable.single', 'openable.double'], ['glass12.plain', 'glass12.tempered']];
  return pairs.filter(([a, b]) => getRate(rates, b) !== null && getRate(rates, a) > getRate(rates, b)).map(([a, b]) => `${FIELDS[a].label} now costs more than ${FIELDS[b].label}.`);
}
export function ratesValid(r) {
  try { return typeof r.confirmed === 'boolean' && /^\d{4}-\d\d-\d\d$/.test(r.checked) && Array.isArray(r.hide) && r.hide.every(q => Object.hasOwn(QUALITIES, q)) && Object.keys(FIELDS).every(p => getRate(r, p) !== undefined && !checkValue(getRate(r, p), p)) && !pairErrors(r).length; } catch { return false; }
}
