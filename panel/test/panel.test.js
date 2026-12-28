// node --test panel/test/panel.test.js  (Node 22 or later, nothing to install)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os';
import { handle, webpSize } from '../worker.js'; import { fakeGitHub } from './fake-github.js'; import { parseRate, doubt, pairErrors, feet, ratesValid, checkCaption, FIELDS, SHAPES, MAX_ADDED } from '../public/check.js';
// SITE is the website's folder: the repository itself, unless told otherwise. RATES and CALC (the estimator's sums) can be set too.
const ROOT = new URL('../../', import.meta.url).pathname, SITE = (process.env.SITE || ROOT).replace(/\/?$/, '/'), CALC = process.env.CALC || SITE + 'calc.js';
const rates = { ...JSON.parse(fs.readFileSync(process.env.RATES || SITE + 'data/rates.json', 'utf8')), confirmed: false }, list = JSON.parse(fs.readFileSync(SITE + 'data/photos.json', 'utf8')), P0 = list.find(p => p.id === 'home-homes'), P1 = list.find(p => p.w !== P0.w), pic = n => fs.readFileSync(SITE + (n === '26' ? P0 : P1).file);
const one = { id: 'a', file: 'img/a.webp', page: 'Home', shows: 'A', caption: 'Old words', w: P0.w, h: P0.h };
function site(over = {}) {
  const gh = fakeGitHub({ 'data/rates.json': JSON.stringify(rates), 'data/photos.json': JSON.stringify([one, { ...one, id: 'evil', file: 'index.html' }]), 'img/a.webp': new Uint8Array(pic('26')), 'index.html': 'hi' });
  const env = { REPO: 'o/r', BRANCH: 'main', EDITORS: 'A@x.com=Aqib', GITHUB_TOKEN: 't', fetch: gh.fetch, now: () => Date.parse('2027-01-01T20:00Z'), ASSETS: { fetch: () => new Response('page') }, ...over };
  const as = email => ({ access: { getIdentity: async () => email && { email } } });
  const call = async (p, body, { ctx = as('a@x.com'), headers = { 'x-panel': '1' }, text } = {}) => { const r = await handle(new Request('https://p.dev' + p, body === undefined ? {} : { method: 'POST', headers, body: text ? body : JSON.stringify(body) }), env, ctx); return { s: r.status, b: await r.json().catch(() => null) }; };
  return { gh, call, as };
}
const E = 'windows.economy.standard';
test('typing', () => {
  for (const [t, v] of [['950', 950], ['Rs 1,250', 1250], [' 900 ', 900], ['۹۵۰', 950], ['', null], ['900/-', 900]]) assert.equal(parseRate(t, E).value, v, t);
  for (const t of ['9.5', '12,50', 'abc', '-900', '0', '1e3', '90000', '9 50']) assert.ok(parseRate(t, E).error, t);
  assert.equal(parseRate('0', 'extras.tinted').value, 0);
  assert.match(doubt(900, 9000, E), /extra 0/); assert.match(doubt(900, 90, E), /missing/); assert.equal(doubt(900, 950, E), ''); assert.ok(doubt(900, null, E)); assert.equal(doubt(null, 500, E), '');
  const r = structuredClone(rates); r.windows.box.mm12 = null; assert.equal(pairErrors(r).length, 1); r.windows.box.mm12 = 100; assert.equal(pairErrors(r).length, 1);
});
test('only listed people get in', async () => {
  const { call, as, gh } = site();
  for (const ctx of [{}, undefined, as('b@x.com'), as(null)]) assert.equal((await call('/api/state', undefined, { ctx: ctx || {} })).s, 403);
  assert.equal((await call('/', undefined, { ctx: {} })).s, 403);
  assert.equal(gh.calls, 0); assert.equal((await call('/api/state')).b.by, 'Aqib');
  assert.equal((await site({ EDITORS: '' }).call('/api/state')).s, 403);
});
test('other websites cannot send changes', async () => {
  const { call } = site(), b = { rates: { [E]: [900, 950] } };
  assert.equal((await call('/api/publish', b, { headers: {} })).s, 403);
  assert.equal((await call('/api/publish', b, { headers: { 'x-panel': '1', origin: 'https://bad.com' } })).s, 403);
});
test('publish a rate', async () => {
  const { call, gh } = site(); assert.equal((await call('/api/publish', { rates: { [E]: [900, 950] } })).s, 200);
  const r = JSON.parse(gh.text('data/rates.json')); assert.equal(r.windows.economy.standard, 950); assert.equal(r.checked, '2027-01-02'); assert.equal(r.confirmed, false);
  assert.ok(!gh.message().includes('@')); assert.equal(gh.text('index.html'), 'hi');
  const h = (await call('/api/state')).b.history; assert.deepEqual(h[0].rates[E], [900, 950]); assert.equal(h[0].by, 'Aqib');
});
test('server refuses bad rates even if the page does not', async () => {
  const { call, gh } = site(), h = gh.head;
  for (const [rs, code] of [[{ [E]: [900, 9000] }, 400], [{ [E]: [900, '950'] }, 400], [{ [E]: [900, 9.5] }, 400], [{ [E]: [880, 950] }, 409], [{ confirmed: [false, true] }, 400], [{ 'rules.smallRule': ['higher', 'lower'] }, 400], [{ 'rules.maxPieces': [20, null] }, 400], [{ 'hide.box': [false, 'x'] }, 400], [{ __proto__x: [1, 2] }, 400], [{ 'windows.box.mm09': [1180, 1310] }, 400], [{ 'windows.box.mm09': [1180, null] }, 400], [{}, 400]])
    assert.equal((await call('/api/publish', { rates: rs, sure: rs[E] ? [] : ['windows.box.mm09'] })).s, code, JSON.stringify(rs));
  assert.equal(gh.head, h); assert.equal((await call('/api/publish', { rates: { [E]: [900, 9000] }, sure: [E] })).s, 200);
});
test('still correct renews only the date', async () => { const { call, gh } = site(); await call('/api/publish', { stillCorrect: true }); const r = JSON.parse(gh.text('data/rates.json')); assert.deepEqual({ ...r, checked: 0 }, { ...rates, checked: 0 }); assert.equal(r.checked, '2027-01-02'); });
test('pictures: replace, undo, refuse', async () => {
  const { call, gh } = site(), b = (await call('/api/state')).b; assert.deepEqual(b.photos.map(p => p.id), ['a']);
  const old = b.photos[0].sha, up = (id, buf) => call('/api/photo/' + id, buf.toString('base64'), { text: 1 });
  assert.equal((await up('a', pic('09'))).s, 400, 'wrong size'); assert.equal((await up('evil', pic('26'))).s, 404); assert.equal((await up('a', Buffer.from('<svg onload=alert(1)>'.repeat(9)))).s, 400); assert.equal((await up('a', Buffer.alloc(500000))).s, 413);
  const alt = Buffer.concat([pic('26'), Buffer.alloc(2)]), n = (await up('a', alt)).b.sha; assert.ok(n);
  assert.equal((await call('/api/publish', { photos: { a: { before: old, after: n } } })).s, 200);
  assert.equal((await call('/api/state')).b.photos[0].sha, n); assert.equal(JSON.parse(gh.text('data/rates.json')).checked, rates.checked);
  assert.equal((await call('/api/publish', { photos: { a: { before: old, after: old } } })).s, 409);
  assert.equal((await call('/api/publish', { photos: { a: { before: n, after: 'f'.repeat(40) } } })).s, 400);
  assert.equal((await call('/api/publish', { photos: { a: { before: n, after: old } } })).s, 200); assert.equal((await call('/api/state')).b.photos[0].sha, old);
});
test('a change made elsewhere at the same moment is kept', async () => {
  const { call, gh } = site(); gh.beforeMove = () => gh.push('index.html', 'new'); assert.equal((await call('/api/publish', { rates: { [E]: [900, 950] } })).s, 200);
  assert.equal(gh.text('index.html'), 'new'); assert.equal(JSON.parse(gh.text('data/rates.json')).windows.economy.standard, 950);
  gh.beforeMove = () => gh.push('data/rates.json', JSON.stringify({ ...rates, windows: { ...rates.windows, economy: { standard: 999 } } }));
  assert.equal((await call('/api/publish', { rates: { [E]: [950, 960] } })).s, 409); assert.equal(JSON.parse(gh.text('data/rates.json')).windows.economy.standard, 999);
});
test('GitHub problems', async () => { const { call } = site({ fetch: async () => new Response('{}', { status: 401 }) }), r = await call('/api/state'); assert.equal(r.s, 502); assert.match(r.b.error, /permission/); });
test('every picture on the site has the size and words the panel expects', () => { for (const p of list) { assert.deepEqual(webpSize(new Uint8Array(fs.readFileSync(SITE + p.file))), [p.w, p.h], p.id); if (p.caption) assert.equal(checkCaption(p.caption), '', p.id); } });
test('words under a picture', async () => {
  const { call, gh } = site(), put = (a, b, id = 'a') => call('/api/publish', { captions: { [id]: [a, b] } });
  for (const [a, b, id, s] of [['Old words', '<b>x</b>', 'a', 400], ['Old words', 'x'.repeat(61), 'a', 400], ['Old words', ' pad ', 'a', 400], ['Old words', 5, 'a', 400], ['Wrong', 'New', 'a', 409], ['Old words', 'New', 'evil', 400]]) assert.equal((await put(a, b, id)).s, s, String(b));
  assert.equal((await put('Old words', "Shop's new front")).s, 200); const f = JSON.parse(gh.text('data/photos.json'));
  assert.equal(f[0].caption, "Shop's new front"); assert.equal(f.length, 2); assert.ok(!('sha' in f[0])); assert.equal(JSON.parse(gh.text('data/rates.json')).checked, rates.checked);
  assert.deepEqual((await call('/api/state')).b.history[0].captions.a, ['Old words', "Shop's new front"]);
});
test('every value in the rates file can be changed in the panel', () => {
  const all = [], walk = (o, p) => { for (const k in o) o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? walk(o[k], p + k + '.') : all.push(p + k); }; walk(rates, '');
  assert.deepEqual(all.filter(p => !FIELDS[p]).sort(), ['checked', 'confirmed', 'hide']); assert.ok(ratesValid(rates));
});
test('small window rule matches the estimator', { skip: !fs.existsSync(CALC) && 'estimator sums not found' }, async () => {
  const { createRequire } = await import('node:module'), { mkdtempSync } = fs, dir = mkdtempSync(os.tmpdir() + '/calc'), f = dir + '/calc.cjs';
  fs.copyFileSync(CALC, f); const { billed } = createRequire(import.meta.url)(f);
  for (const smallRule of ['higher', 'any', 'both']) for (const smallSide of [3, 4, 6]) for (let w = 1; w < 13; w += .5) for (let h = 1; h < 11; h += .5) { const rules = { ...rates.rules, smallRule, smallSide }; assert.equal(feet(w, h, rules), billed({ w, h }, rules).feet, [smallRule, smallSide, w, h].join()); }
});
test('hide a quality, but never all', async () => {
  const { call, gh } = site(); assert.equal((await call('/api/publish', { rates: { 'hide.colorbox': [false, true] } })).s, 200); assert.deepEqual(JSON.parse(gh.text('data/rates.json')).hide, ['colorbox']);
  assert.equal((await call('/api/publish', { rates: Object.fromEntries(['economy', 'deluxe', 'box'].map(q => ['hide.' + q, [false, true]])) })).s, 400);
  assert.equal((await call('/api/publish', { rates: { 'rules.smallRule': ['higher', 'any'] } })).s, 400); assert.equal((await call('/api/publish', { rates: { 'rules.smallRule': ['higher', 'any'] }, sure: ['rules.smallRule'] })).s, 200);
});
test('confirming is a separate step', async () => {
  const { call, gh } = site(), r = () => JSON.parse(gh.text('data/rates.json')); assert.equal((await call('/api/publish', { confirm: true, rates: { [E]: [900, 950] } })).s, 400); assert.equal(r().confirmed, false);
  assert.equal((await call('/api/publish', { confirm: true })).s, 200); assert.equal(r().confirmed, true); assert.equal(r().checked, '2027-01-02');
  await call('/api/publish', { rates: { [E]: [900, 950] } }); assert.equal(r().confirmed, true);
});
test('home page video: add, replace, remove, undo, refuse', async () => {
  const { call, gh } = site(), mp4 = n => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(90, n)]), send = async b => (await call('/api/video', `{"encoding":"base64","content":"${b.toString('base64')}"}`, { text: 1 })).b.sha;
  const p = (await call('/api/poster', pic('26').toString('base64'), { text: 1 })).b.sha, put = (before, after) => call('/api/publish', { video: { before, after } });
  assert.equal((await call('/api/state')).b.video, null); const one = { v: await send(mp4(1)), p }, two = { v: await send(mp4(2)), p }, bad = { v: await send(Buffer.alloc(200, 65)), p };
  assert.equal((await put(null, bad)).s, 400); assert.equal((await put(null, { v: one.v, p: one.v })).s, 400); assert.equal((await put(null, one)).s, 200);
  assert.equal(JSON.parse(gh.text('data/hero.json')).video, one.v.slice(0, 8)); assert.deepEqual((await call('/api/state')).b.video, one);
  assert.equal((await put(null, two)).s, 409); assert.equal((await put(one, two)).s, 200); assert.equal((await put(two, null)).s, 200); assert.equal(JSON.parse(gh.text('data/hero.json')).video, null); assert.equal((await call('/api/state')).b.video, null);
  assert.equal((await put(null, one)).s, 200); assert.equal((await call('/api/state')).b.history.length, 4); assert.equal((await send(Buffer.alloc(4.2e6))), undefined);
});
// A WebP header is all the server reads, so the added pictures here are headers with filler
const webp = (w, h, n) => { const b = Buffer.alloc(120, n); b.write('RIFF', 0); b.write('WEBPVP8X', 8); b[20] = 0; b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };
test('added pictures: add, words, remove, bring back, refuse', async () => {
  const { call, gh } = site(), up = b => call('/api/add', b.toString('base64'), { text: 1 }), pub = b => call('/api/publish', b), file = () => JSON.parse(gh.text('data/gallery.json')), now = async () => (await call('/api/state')).b;
  assert.deepEqual((await now()).gallery, []);
  for (const b of [webp(900, 1201, 1), Buffer.from('<svg onload=alert(1)>'.repeat(9))]) assert.equal((await up(b)).s, 400);
  const mk = async (n, k = 'tall') => ({ sha: (await up(webp(SHAPES[k][1], SHAPES[k][2], n))).b.sha, w: SHAPES[k][1], h: SHAPES[k][2], caption: 'Picture ' + n }), a = await mk(1), b = await mk(2, 'wide');
  for (const x of [{ ...a, caption: '' }, { ...a, caption: '<b>' }, { ...a, w: 901 }, { ...a, w: 1000, h: 1000 }, { ...a, sha: 'f'.repeat(40) }, { ...a, sha: '../../x' }, null]) assert.equal((await pub({ add: [x] })).s, 400, JSON.stringify(x));
  assert.equal((await pub({ add: [a] })).s, 200); assert.equal((await pub({ add: [b] })).s, 200);
  const id = a.sha.slice(0, 10); assert.deepEqual(file().map(g => g.caption), ['Picture 2', 'Picture 1']); assert.deepEqual(file()[1], { id, file: `img/added/${id}.webp`, caption: 'Picture 1', w: 900, h: 1200 });
  assert.ok(gh.text(`img/added/${id}.webp`)); assert.equal((await pub({ add: [a] })).s, 400, 'same picture twice'); assert.equal((await pub({ remove: ['a'] })).s, 409, 'fixed pictures stay');
  const fixed = gh.text('data/photos.json'); assert.equal((await pub({ captions: { [id]: ['Picture 1', 'Better words'] } })).s, 200); assert.equal(file()[1].caption, 'Better words'); assert.equal(gh.text('data/photos.json'), fixed);
  assert.equal((await pub({ remove: [id] })).s, 200); assert.equal(file().length, 1); assert.equal(gh.text(`img/added/${id}.webp`), ''); assert.equal((await pub({ remove: [id] })).s, 409);
  const s = await now(), old = s.history[0].gallery.del[0]; assert.equal(old.caption, 'Better words'); assert.equal((await pub({ add: [old] })).s, 200); assert.equal((await now()).gallery[0].sha, a.sha);
  assert.equal(gh.text('index.html'), 'hi'); assert.equal(JSON.parse(gh.text('data/rates.json')).checked, rates.checked);
});
test('added pictures: the limit, and two people at once', async () => {
  const { call, gh } = site(), pub = b => call('/api/publish', b), mk = async n => ({ sha: (await call('/api/add', webp(900, 1200, n).toString('base64'), { text: 1 })).b.sha, w: 900, h: 1200, caption: 'Picture ' + n }), all = []; for (let i = 0; i <= MAX_ADDED; i++) all.push(await mk(i));
  assert.equal((await pub({ add: all.slice(0, 21) })).s, 400); assert.equal((await pub({ add: all.slice(0, 20) })).s, 200); const r = await pub({ add: all.slice(20) }); assert.equal(r.s, 400); assert.match(r.b.error, /Remove 1 first/);
  gh.beforeMove = () => gh.push('index.html', 'new'); gh.calls = 0; assert.equal((await pub({ add: all.slice(20, 24) })).s, 200); assert.equal(gh.text('index.html'), 'new'); assert.equal(JSON.parse(gh.text('data/gallery.json')).length, MAX_ADDED);
  assert.equal((await pub({ add: [all[24]], remove: [all[0].sha.slice(0, 10)] })).s, 200);
});
test('20 pictures and a second round stay under the free plan limit of 50 requests', async () => {
  const { call, gh } = site(), add = []; for (let i = 0; i < 20; i++) add.push({ sha: (await call('/api/add', webp(900, 1200, i).toString('base64'), { text: 1 })).b.sha, w: 900, h: 1200, caption: 'Picture ' + i });
  gh.beforeMove = () => gh.push('index.html', 'new'); gh.calls = 0; assert.equal((await call('/api/publish', { add })).s, 200); assert.ok(gh.calls <= 50, String(gh.calls));
});
