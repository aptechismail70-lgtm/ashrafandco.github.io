import { SHAPES, MAX_ADDED, GROUPS, FIELDS, SMALL, QUALITIES, getRate, setRate, money, say, feet, parseRate, cleanCaption, checkCaption, doubt, pairErrors, orderNotes } from './check.js';
import { setup } from './setup.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
let S, typed = {}, pics = {}, caps = {}, adds = [], gone = new Set(), film, busy = false; // caps: id -> words typed under a picture
// adds: new pictures for the Projects page, { url, w, h, text, data or sha }. gone: ids of added pictures to remove
// typed: path -> text. pics: id -> { url, data } or { url, sha }. film: undefined, null (remove) or { url, still, data, poster } or { url, v, p }
const cfg = await setup();

async function api(path, body, text) {
  let r;
  try { r = await cfg.send(path, body === undefined ? {} : { method: 'POST', headers: { 'x-panel': '1' }, body: text ? body : JSON.stringify(body) }); }
  catch { throw Error(navigator.onLine === false ? 'There is no internet connection. Your changes are still here. Try again when you are back online.' : 'The panel could not be reached. You may be signed out. Open the panel in a new tab, sign in, then come back here and try again. Your changes are still here.'); }
  if (r.ok && /^(image|video)/.test(r.headers.get('content-type'))) return r.blob();
  const o = await r.json().catch(() => ({ error: 'You may be signed out. Open the panel in a new tab, sign in, then try again here.' }));
  if (!r.ok) throw Error(o.error); return o;
}
const urls = {};
const photoUrl = (sha, kind = 'photo') => urls[sha] ||= api(`/api/${kind}/${sha}`).then(b => URL.createObjectURL(b));
// Pictures load when they come near the screen
const near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); const { sha, kind } = e.target.dataset; photoUrl(sha, kind).then(u => e.target.src = u, () => { delete urls[sha]; if (e.target.alt) e.target.alt += ' (could not load)'; }); } }, { rootMargin: '400px' });
const show = (img, sha, kind = 'photo') => { img.dataset.sha = sha; img.dataset.kind = kind; near.observe(img); return img; };
const day = d => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'long', year: 'numeric' });
const time = d => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true });
const label = p => p.caption || p.shows;
const withWords = () => [...S.photos.filter(p => p.caption), ...S.gallery.filter(g => !gone.has(g.id))];
const clear = () => { typed = {}; pics = {}; caps = {}; adds = []; gone = new Set(); film = undefined; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Everything typed so far: new rates, changes and mistakes
function rateState() {
  const next = structuredClone(S.rates), errors = {}, changes = [];
  for (const p in typed) { const r = parseRate(typed[p], p); if (r.error) errors[p] = r.error; else if (r.value !== getRate(S.rates, p)) { setRate(next, p, r.value); changes.push([p, getRate(S.rates, p), r.value]); } }
  for (const [p, m] of pairErrors(next)) errors[p] ||= m;
  return { next, errors, changes };
}
const band = (cls, ...kids) => el('section', { className: cls }, el('div', { className: 'in' }, ...kids));
const value = p => p in typed ? typed[p] : getRate(S.rates, p);

function drawRates() {
  const side = el('div', { className: 'side' }, el('p', { className: 'note', id: 'checked' }), el('button', { className: 'btn', id: 'still' }), el('p', { className: 'err', id: 'still-err', hidden: true }));
  $('rates').replaceChildren(band('sig top', el('div', {}, el('h1', { textContent: 'Rates' }), el('p', { className: 'note', textContent: 'In rupees, with fitting and without transport. Leave a box empty if there is no rate yet. Customers can still ask for that work, but see no price.' })), side));
  $('still').onclick = () => S.rates.confirmed ? stillCorrect() : openConfirm();
  GROUPS.forEach((g, n) => {
    const rows = el('div');
    for (const [name, cells, kind, q, hint] of g.rows) {
      const row = el('div', { className: 'row' + (cells.length === 1 ? ' solo' : '') }, el('b', {}, name, hint ? el('small', { textContent: hint }) : null)), wrap = el('div', { className: 'cells' }), msg = el('div', { className: 'msg', id: 'm-' + cells[0][0] });
      for (const [p, sub] of cells) {
        const v = getRate(S.rates, p), i = el('input', { id: 'r-' + p, inputMode: 'numeric', autocomplete: 'off', placeholder: kind.need ? '' : 'No rate', value: typed[p] ?? (v === null ? '' : v.toLocaleString('en-US')) });
        i.setAttribute('aria-label', `${g.title}: ${FIELDS[p].label}, ${kind.need ? '' : 'rupees '}${kind.unit}`); i.setAttribute('aria-describedby', msg.id);
        i.oninput = () => { typed[p] = i.value; refresh(); }; i.onkeydown = e => { if (e.key === 'Enter') i.blur(); };
        wrap.append(el('div', { className: 'cell' }, sub ? el('small', { textContent: sub }) : null, el('div', { className: 'box' }, kind.need ? null : 'Rs', i)));
      }
      row.append(wrap, el('span', { className: 'unit', textContent: kind.unit }), msg);
      if (q) { const p = 'hide.' + q, c = el('input', { type: 'checkbox', id: 'r-' + p, checked: !value(p) }); c.onchange = () => { typed[p] = !c.checked; refresh(); }; row.append(el('div', { className: 'sw' }, el('label', { className: 'tick' }, c, 'Show to customers'), el('div', { className: 'msg', id: 'm-' + p }))); row.dataset.q = q; }
      rows.append(row);
    }
    const head = el('div', {}, el('h2', { textContent: g.title }), g.note ? el('p', { className: 'note', textContent: g.note }) : null, g.example ? el('p', { className: 'note', id: 'ex' }) : null);
    if (g.small) {
      head.append(el('p', { className: 'note', textContent: 'Running feet is the outline of the window. Square feet is width times height.' }));
      const ways = el('div', { className: 'ways', role: 'radiogroup' }); ways.setAttribute('aria-label', 'How small windows are charged');
      for (const k in SMALL) { const r = el('input', { type: 'radio', name: 'small', id: 'w-' + k, checked: value('rules.smallRule') === k }); r.onchange = () => { typed['rules.smallRule'] = k; refresh(); }; ways.append(el('label', {}, r, el('span', {}, el('b', { textContent: SMALL[k][0] }), el('span', { id: 'we-' + k })))); }
      rows.append(ways, el('div', { className: 'msg', id: 'm-rules.smallRule' }));
    }
    $('rates').append(band('g ' + ['wh', 'lt', 'wh', 'lt2'][n % 4], head, rows));
  });
}
function drawPhotos() {
  const box = $('photos'); box.replaceChildren(drawVideo(), drawAdded());
  const grids = {}; let n = 1;
  for (const p of S.photos) {
    if (!grids[p.page]) { grids[p.page] = el('div', { className: 'grid' }); box.append(band(['wh', 'lt', 'wh', 'lt2'][n % 4], el('h2', { textContent: 'Pictures on the ' + p.page + (p.page.includes(' and ') ? ' pages' : ' page') }), n++ > 1 ? null : el('p', { className: 'note', textContent: 'These have fixed places. Choose a photo from your phone. The panel cuts it to fit and makes it small, so the website stays fast. Keep the words under a picture short, about 30 letters.' }), grids[p.page])); }
    const grid = grids[p.page];
    const mine = pics[p.id], img = el('img', { className: 'im', alt: label(p) });
    if (mine) img.src = mine.url; else show(img, p.sha);
    const f = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'f-' + p.id, tabIndex: -1 }); f.setAttribute('aria-hidden', 'true');
    f.onchange = () => { if (f.files[0]) openCrop(p, f.files[0]); f.value = ''; };
    const pick = el('button', { className: 'btn o pick', textContent: mine ? 'Keep the old one' : 'Change picture' });
    pick.setAttribute('aria-label', `${pick.textContent}: ${label(p)}`);
    pick.onclick = () => { if (mine) { delete pics[p.id]; drawPhotos(); refresh(); $('p-' + p.id).lastChild.focus(); } else f.click(); };
    grid.append(el('div', { className: 'ph' + (mine ? ' changed' : ''), id: 'p-' + p.id }, img, p.caption ? words(p) : el('b', { textContent: p.shows }), mine ? el('span', { className: 'st', textContent: 'New, not published yet' }) : null, el('span', { className: 'push' }), f, pick));
  }
}
const room = () => MAX_ADDED - S.gallery.length + gone.size - adds.length;
function drawAdded() {
  const redo = () => { drawPhotos(); refresh(); }, f = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, id: 'f-add', tabIndex: -1 }); f.setAttribute('aria-hidden', 'true');
  f.onchange = () => { queue = [...f.files].slice(0, room()); total = queue.length; f.value = ''; nextPic(); };
  const grid = el('div', { className: 'grid' }), card = (cls, id, img, text, btn, ...rest) => grid.append(el('div', { className: 'ph' + cls, id }, img, ...rest, el('span', { className: 'push' }), btn));
  const act = (t, about, fn) => { const b = el('button', { className: 'btn o pick', textContent: t, onclick: () => { fn(); redo(); $('add').focus(); } }); b.setAttribute('aria-label', `${t}: ${about || 'new picture'}`); return b; };
  adds.forEach((a, i) => card(' changed', 'n-' + i, el('img', { className: 'im', src: a.url, alt: a.text }), a.text, act('Take it out', a.text, () => adds.splice(i, 1)), wordBox('n-' + i, a.text, t => a.text = t), el('span', { className: 'st', textContent: 'New, not published yet' })));
  for (const g of S.gallery) {
    const out = gone.has(g.id), img = show(el('img', { className: 'im', alt: g.caption }), g.sha);
    card(out ? ' out' : '', 'p-' + g.id, img, g.caption, act(out ? 'Keep it' : 'Remove picture', g.caption, () => out ? gone.delete(g.id) : gone.add(g.id)), ...out ? [el('b', { textContent: g.caption }), el('span', { className: 'st', textContent: 'Will be removed when you publish' })] : [words(g)]);
  }
  const left = room(), b = el('button', { className: 'btn', id: 'add', textContent: 'Add pictures', disabled: left < 1, onclick: () => f.click() });
  return band('wh', el('h2', { textContent: 'Add pictures to the Projects page' }), el('p', { className: 'note', textContent: 'New pictures come first under “Photos of our work”. You can choose several at once, then cut each one and write a few words about it.' }),
    el('p', { className: 'note', id: 'room', textContent: left < 0 ? `There is room for ${MAX_ADDED} added pictures. Remove ${-left} before you publish.` : left ? `There is room for ${left} more.` : `All ${MAX_ADDED} places are full. Remove one to add another.` }), f, el('div', { className: 'btns' }, b), adds.length + S.gallery.length ? grid : null);
}
function drawVideo() {
  const now = film === undefined ? S.video : film, v = el('video', { className: 'show', muted: true, loop: true, autoplay: true, playsInline: true });
  v.setAttribute('aria-label', 'Video on the home page');
  if (now) { if (now.url) v.src = now.url; else show(v, now.v, 'video'); }
  const f = el('input', { type: 'file', accept: 'video/*', id: 'f-video', tabIndex: -1 }); f.setAttribute('aria-hidden', 'true');
  f.onchange = () => { if (f.files[0]) openVideo(f.files[0]); f.value = ''; };
  const b = (t, cls, fn, id) => el('button', { className: 'btn ' + cls, textContent: t, onclick: fn, id }), redo = () => { drawPhotos(); refresh(); };
  return band('sig vid', el('div', {}, el('h1', { textContent: 'Home page video' }),
    el('p', { className: 'note', textContent: now ? 'This plays at the top of the home page, without sound.' : 'There is no video. The website shows a photo in its place.' }),
    el('p', { className: 'note', textContent: 'Any length works: you choose the best 12 seconds and the panel makes the file small. A steady shot of your team at work looks best.' }),
    film !== undefined ? el('p', { className: 'st', textContent: film ? 'New, not published yet' : 'Will be removed when you publish' }) : null, f,
    el('div', { className: 'btns' }, b(now ? 'Change video' : 'Add a video', '', () => f.click(), 'vid-pick'), film !== undefined ? b('Keep it as it was', 'o', () => { film = undefined; redo(); }) : now ? b('Remove video', 'o', () => { film = null; redo(); }) : null)), now ? v : null);
}
const words = p => wordBox(p.id, caps[p.id] ?? p.caption, t => caps[p.id] = t);
function wordBox(id, text, set) {
  const t = el('textarea', { id: 'c-' + id, rows: 2, value: text }), e = el('small', { className: 'err', id: 'ce-' + id });
  t.setAttribute('aria-describedby', e.id); t.oninput = () => { set(t.value); refresh(); };
  return el('label', { className: 'cap' }, 'Words under the picture', t, e);
}
const capState = () => {
  const errors = {}, changes = [];
  for (const p of withWords()) if (p.id in caps) { const t = cleanCaption(caps[p.id]), bad = checkCaption(t); if (bad) errors[p.id] = bad; else if (t !== p.caption) changes.push([p.id, p.caption, t]); }
  adds.forEach((a, i) => { const bad = checkCaption(cleanCaption(a.text)); if (bad) errors['n-' + i] = bad; });
  return { errors, changes };
};
function drawPast() {
  const box = $('past'), items = el('div', { className: 'in' }); box.replaceChildren(band('sig', el('h1', { textContent: 'Past changes' }), el('p', { className: 'note', textContent: 'If something went wrong, bring the old rates, words, pictures or video back. You can check them before they are published.' })), el('section', {}, items));
  if (!S.history.length) items.append(el('p', { textContent: 'No changes yet. Everything you publish will be listed here.' }));
  for (const h of S.history) {
    const list = el('ul'), item = el('div', {}, list), gone = [];
    for (const [p, [a, b]] of Object.entries(h.rates)) if (FIELDS[p]) list.append(el('li', { textContent: `${FIELDS[p].group.title}: ${FIELDS[p].label}, ${say(a, p)} to ${say(b, p)}` }));
    if (h.checked) list.append(el('li', { textContent: h.confirmed ? 'Rates confirmed, prices are live' : 'Rates marked as still correct' }));
    if (h.video) list.append(el('li', { textContent: h.video[1] ? h.video[0] ? 'Home page video changed' : 'Home page video added' : 'Home page video removed' }));
    for (const [id, [a, b]] of Object.entries(h.photos)) {
      const p = S.photos.find(x => x.id === id);
      list.append(el('li', { textContent: 'Picture: ' + (p ? label(p) : 'no longer on the website') }));
      item.append(el('div', { className: 'pair' }, show(el('img', { alt: 'Before' }), a), 'to', show(el('img', { alt: 'After' }), b)));
      if (!p) gone.push(id);
    }
    if (h.gallery) for (const [k, t] of [['add', 'added to'], ['del', 'removed from']]) for (const g of h.gallery[k]) { list.append(el('li', { textContent: `Picture ${t} the Projects page: “${g.caption}”` })); item.append(el('div', { className: 'pair' }, show(el('img', { alt: g.caption }), g.sha))); }
    const capIds = Object.keys(h.captions).filter(id => [...S.photos, ...S.gallery].some(x => x.id === id && x.caption));
    for (const [a, b] of Object.values(h.captions)) list.append(el('li', { textContent: `Words: "${a}" to "${b}"` }));
    if (Object.keys(h.rates).length || Object.keys(h.photos).length > gone.length || capIds.length || h.video || h.gallery) {
      const b = el('button', { className: 'btn o', textContent: h.gallery && !h.gallery.del.length && !Object.keys(h.rates).length && !Object.keys(h.photos).length && !capIds.length && !h.video ? 'Take the added pictures off' : 'Bring the old one back' });
      b.onclick = () => bringBack(h); item.append(b);
    }
    items.append(el('div', { className: 'item' }, el('h3', { textContent: time(h.at) + (h.by ? ', by ' + h.by : '') }), item));
  }
}
const same = (x, y) => (x ? x.v + x.p : '') === (y ? y.v + y.p : '');
async function bringBack(h) {
  for (const [p, [a]] of Object.entries(h.rates)) if (FIELDS[p]) typed[p] = FIELDS[p].choice ? a : a === null ? '' : String(a);
  for (const [id, [a]] of Object.entries(h.photos)) { const p = S.photos.find(x => x.id === id); if (p && p.sha !== a) pics[id] = { sha: a, url: await photoUrl(a) }; }
  for (const [id, [a]] of Object.entries(h.captions)) if ([...S.photos, ...S.gallery].some(x => x.id === id && x.caption)) caps[id] = a;
  if (h.video) { const a = h.video[0]; film = same(a, S.video) ? undefined : a && { ...a, url: await photoUrl(a.v, 'video') }; }
  if (h.gallery) {
    const here = g => S.gallery.find(x => x.sha === g.sha);
    for (const g of h.gallery.add) { const x = here(g); if (x) gone.add(x.id); adds = adds.filter(a => a.sha !== g.sha); }
    for (const g of h.gallery.del) { const x = here(g); if (x) gone.delete(x.id); else if (!adds.some(a => a.sha === g.sha)) adds.push({ sha: g.sha, w: g.w, h: g.h, text: g.caption, url: await photoUrl(g.sha) }); }
  }
  drawRates(); drawPhotos(); refresh();
  if (pending().bad) go('photos'); else if (pending().n) openReview(); else done('Nothing to bring back', 'The website already has these rates and pictures.');
}
const pending = () => { const r = rateState(), c = capState(), n = Object.keys(pics).length; return { ...r, c, n: r.changes.length + c.changes.length + n + adds.length + gone.size + (film !== undefined), bad: Object.keys(r.errors).length + Object.keys(c.errors).length + (adds.length && room() < 0 ? 1 : 0) }; };

function refresh() {
  const { next, errors, changes, c: cs, n, bad } = pending();
  for (const id of [...withWords().map(p => p.id), ...adds.keys().map(i => 'n-' + i)]) { $('ce-' + id).textContent = cs.errors[id] || ''; $('c-' + id).setAttribute('aria-invalid', !!cs.errors[id]); $('c-' + id).classList.toggle('edited', cs.changes.some(x => x[0] === id)); }
  $('room').classList.toggle('err', !!adds.length && room() < 0);
  const line = (p, sub) => {
    const c = changes.find(x => x[0] === p), out = [];
    if (errors[p]) out.push(el('div', { className: 'err', textContent: errors[p] }));
    else if (c) { out.push(el('div', { textContent: `${sub ? sub + ': ' : ''}Now ${say(c[1], p)} on the website.` })); const d = doubt(c[1], c[2], p); if (d) out.push(el('div', { className: 'warn', textContent: d })); }
    return out;
  };
  for (const g of GROUPS) for (const [, cells, , q] of g.rows) {
    for (const [p] of cells) { const cell = $('r-' + p).closest('.cell'); cell.classList.toggle('changed', !errors[p] && changes.some(x => x[0] === p)); cell.classList.toggle('bad', !!errors[p]); $('r-' + p).setAttribute('aria-invalid', !!errors[p]); }
    $('m-' + cells[0][0]).replaceChildren(...cells.flatMap(([p, sub]) => line(p, sub)));
    if (q) { $('m-hide.' + q).replaceChildren(...line('hide.' + q)); $('r-hide.' + q).closest('.row').classList.toggle('off', next.hide.includes(q)); }
  }
  $('m-rules.smallRule').replaceChildren(...line('rules.smallRule'));
  const e = getRate(next, 'windows.economy.standard');
  $('ex').textContent = e === null ? '' : `Example: a 5 x 5 ft Economy window comes to ${money(e * feet(5, 5, next.rules))}.`;
  for (const k in SMALL) { const f = feet(3, 10, { ...next.rules, smallRule: k }); $('we-' + k).textContent = `A 3 x 10 ft window is charged as ${f} feet${e === null ? '' : `, so ${money(e * f)} in Economy`}. ${SMALL[k][1]}`; }
  $('checked').textContent = S.rates.confirmed ? `Prices are live. You last checked the rates on ${day(S.rates.checked + 'T12:00')}. The website stops showing prices after ${day(Date.parse(S.rates.checked + 'T12:00Z') + 45 * 864e5)} unless you check them again.` : 'Prices are not live. The website shows no prices until you confirm the rates.';
  $('still').textContent = S.rates.confirmed ? 'Rates are still correct' : 'Confirm rates and show prices';
  const wait = !!changes.length || Object.keys(errors).length > 0; $('still').disabled = wait || busy;
  if (wait && !S.rates.confirmed) $('checked').textContent += ' Publish your changes first.';
  $('bar').hidden = !n && !bad;
  $('count').textContent = bad ? `${plural(bad, 'mistake')} to fix` : `${plural(n, 'change')} not published yet`;
  $('count').className = bad ? 'err' : ''; $('review').disabled = !!bad;
}

function openReview() {
  const { next, changes, errors } = rateState(); if (Object.keys(errors).length) { go('rates'); return; }
  const cs = capState(); if (Object.keys(cs.errors).length) { go('photos'); return; }
  const box = $('changes'); box.replaceChildren(); $('rev-err').hidden = true;
  for (const [p, a, b] of changes) {
    const d = doubt(a, b, p), row = el('div', { className: 'chg' }, el('p', { textContent: `${FIELDS[p].group.title}: ${FIELDS[p].label}` }), el('p', {}, el('b', { textContent: `${say(a, p)} to ${say(b, p)}` })));
    if (d) { const c = el('input', { type: 'checkbox', id: 'ok-' + p }); c.dataset.sure = p; c.onchange = gate; row.append(el('p', { className: 'warn', textContent: d }), el('label', { className: 'tick' }, c, 'Yes, this is right')); }
    box.append(row);
  }
  const notes = changes.length ? orderNotes(next).filter(x => !orderNotes(S.rates).includes(x)) : [];
  if (notes.length) box.append(el('div', { className: 'chg warn', textContent: notes.join(' ') + ' Check that this is what you want.' }));
  for (const id in pics) { const p = S.photos.find(x => x.id === id); const row = el('div', { className: 'chg' }, el('p', { textContent: `Picture: ${label(p)}` }), el('div', { className: 'pair' }, show(el('img', { alt: 'Now on the website' }), p.sha), 'to', el('img', { alt: 'New', src: pics[id].url })));
    if (p.caption && !cs.changes.some(x => x[0] === id)) { const c = el('input', { type: 'checkbox', id: 'fit-' + id }); c.dataset.tick = ''; c.onchange = gate; row.append(el('p', { className: 'warn', textContent: `The words under it still say "${p.caption}".` }), el('label', { className: 'tick' }, c, 'They fit the new picture')); }
    box.append(row); }
  for (const a of adds) box.append(el('div', { className: 'chg' }, el('p', { textContent: 'New picture on the Projects page' }), el('p', {}, el('b', { textContent: `“${cleanCaption(a.text)}”` })), el('div', { className: 'pair' }, el('img', { src: a.url, alt: 'New picture' }))));
  for (const g of S.gallery) if (gone.has(g.id)) box.append(el('div', { className: 'chg' }, el('p', { textContent: 'Removed from the Projects page' }), el('p', {}, el('b', { textContent: `“${g.caption}”` })), el('div', { className: 'pair' }, show(el('img', { alt: 'Picture to remove' }), g.sha))));
  for (const [, a, b] of cs.changes) box.append(el('div', { className: 'chg' }, el('p', { textContent: 'Words under a picture' }), el('p', {}, el('b', { textContent: `"${a}" to "${b}"` }))));
  if (film !== undefined) box.append(el('div', { className: 'chg' }, el('p', { textContent: 'Home page video' }), el('p', {}, el('b', { textContent: film ? S.video ? 'The new video replaces the old one' : 'A new video' : 'Removed. A photo takes its place.' })), film && film.still ? el('div', { className: 'pair' }, el('img', { src: film.still, alt: 'New video' })) : null));
  gate(); if (!$('dlg-review').open) $('dlg-review').showModal();
}
const ticks = () => [...document.querySelectorAll('#changes input[type=checkbox]')];
const gate = () => $('publish').disabled = busy || ticks().some(c => !c.checked);
const done = (h, p) => { $('done-h').textContent = h; $('done-p').textContent = p; $('dlg-done').showModal(); };
const LIVE = 'The website shows it in about 10 minutes. If you still see the old one, close the page and open it again.';

async function load() { S = await api('/api/state'); $('who').textContent = `Signed in as ${S.by}.`; $('out').hidden = !!cfg.demo; drawRates(); drawPhotos(); drawPast(); refresh(); }
$('publish').onclick = async () => {
  if (busy) return; busy = true; gate(); $('rev-err').hidden = true;
  const b = $('publish'), ids = Object.keys(pics), { changes } = rateState(); let saved = false;
  try {
    let n = 0; const send = [...ids.filter(id => !pics[id].sha), ...adds.filter(a => !a.sha)].length, tell = () => b.textContent = `Sending picture ${++n} of ${send}`;
    for (const a of adds) if (!a.sha) { tell(); a.sha = (await api('/api/add', a.data, true)).sha; }
    for (const id of ids) if (!pics[id].sha) { tell(); pics[id].sha = (await api('/api/photo/' + id, pics[id].data, true)).sha; }
    if (film && !film.v) { b.textContent = 'Sending the video…'; film.p ||= (await api('/api/poster', film.poster, true)).sha; film.v = (await api('/api/video', `{"encoding":"base64","content":"${film.data}"}`, true)).sha; }
    b.textContent = 'Publishing…';
    await api('/api/publish', { rates: Object.fromEntries(changes.map(([p, a, z]) => [p, [a, z]])), sure: ticks().map(c => c.dataset.sure).filter(Boolean), captions: Object.fromEntries(capState().changes.map(([id, a, z]) => [id, [a, z]])),
      add: adds.map(a => ({ sha: a.sha, w: a.w, h: a.h, caption: cleanCaption(a.text) })), remove: [...gone],
      photos: Object.fromEntries(ids.map(id => [id, { before: S.photos.find(p => p.id === id).sha, after: pics[id].sha }])), ...(film !== undefined && { video: { before: S.video, after: film && { v: film.v, p: film.p } } }) });
    saved = true; clear(); $('dlg-review').close(); done('Published', LIVE); await load();
  } catch (e) { if (saved) $('done-p').textContent = LIVE + ' Reload this page before you make more changes.'; else { $('rev-err').textContent = e.message; $('rev-err').hidden = false; } }
  busy = false; b.textContent = 'Publish'; gate(); refresh();
};
function openConfirm() {
  const box = $('con-list'), r = S.rates; box.replaceChildren(); $('con-ok').checked = false; $('con-go').disabled = true; $('con-err').hidden = true;
  for (const g of GROUPS) { box.append(el('h3', { textContent: g.title })); for (const [, cells, , q] of g.rows) for (const [p] of cells) box.append(el('div', {}, FIELDS[p].label, el('b', { textContent: say(getRate(r, p), p) + (q && r.hide.includes(q) ? ' (not shown)' : '') }))); }
  box.append(el('div', {}, FIELDS['rules.smallRule'].label, el('b', { textContent: SMALL[r.rules.smallRule][0] })));
  $('dlg-confirm').showModal();
}
$('con-ok').onchange = () => $('con-go').disabled = !$('con-ok').checked;
$('con-go').onclick = async () => {
  if (busy) return; busy = true; $('con-go').disabled = true; $('con-err').hidden = true;
  try { await api('/api/publish', { confirm: true }); $('dlg-confirm').close(); done('Prices are live', LIVE); await load(); } catch (e) { $('con-err').textContent = e.message; $('con-err').hidden = false; $('con-go').disabled = false; }
  busy = false; refresh();
};
async function stillCorrect() {
  busy = true; refresh(); $('still-err').hidden = true;
  try { await api('/api/publish', { stillCorrect: true }); done('Thank you', 'The rates are marked as checked today.'); await load(); } catch (e) { $('still-err').textContent = e.message; $('still-err').hidden = false; }
  busy = false; refresh();
}
$('review').onclick = openReview;
$('drop').onclick = () => { clear(); drawRates(); drawPhotos(); refresh(); };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => { if (!busy) b.closest('dialog').close(); };
$('dlg-review').oncancel = e => { if (busy) e.preventDefault(); };
function go(id) { for (const t of ['rates', 'photos', 'past']) { $(t).hidden = t !== id; $('t-' + t).setAttribute('aria-selected', t === id); $('t-' + t).tabIndex = t === id ? 0 : -1; } scrollTo(0, 0); }
const tabs = ['rates', 'photos', 'past'];
tabs.forEach((t, i) => { $('t-' + t).onclick = () => go(t); $('t-' + t).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (d) { const n = tabs[(i + d) % 3]; go(n); $('t-' + n).focus(); } }; });
addEventListener('beforeunload', e => { if (S && pending().n) e.preventDefault(); });

// Cutting a picture to the shape of its place
let C = null, queue = [], total = 0;
// Adding: one picture after another, each with its shape and words
const shape = k => ({ add: true, w: SHAPES[k][1], h: SHAPES[k][2] });
function nextPic() { if (queue.length && !$('dlg-crop').open && !$('dlg-done').open) openCrop(null, queue.shift()); }
$('dlg-done').onclose = nextPic;
$('new-words').oninput = () => $('crop-err').hidden = true;
for (const k in SHAPES) { const r = el('input', { type: 'radio', name: 'shape', id: 's-' + k, value: k }); r.onchange = () => { C.p = shape(k); frame(); }; $('cut').append(el('label', {}, r, SHAPES[k][0])); }
function frame() {
  const { p } = C, wide = $('dlg-crop').clientWidth - 48, w = Math.min(wide, innerHeight * (p.add ? .36 : .48) * p.w / p.h), h = w * p.h / p.w;
  Object.assign($('stage').style, { width: w + 'px', height: h + 'px' }); $('zoom').value = 1;
  Object.assign(C, { w, h }); C.fit = Math.max(w / C.nw, h / C.nh); C.k = C.fit; C.x = (w - C.nw * C.k) / 2; C.y = (h - C.nh * C.k) / 2; place();
}
function openCrop(p, file) {
  const url = URL.createObjectURL(file), img = $('pic');
  img.onerror = () => { URL.revokeObjectURL(url); done('This file did not open', 'Choose a normal photo (JPG or PNG). If it came from another phone, send it to yourself on WhatsApp and use that copy.'); };
  img.onload = () => {
    const nw = img.naturalWidth, nh = img.naturalHeight, add = !p, k = nw > nh * 1.12 ? 'wide' : nh > nw * 1.12 ? 'tall' : 'square';
    if (add) { p = shape(k); $('s-' + k).checked = true; $('new-words').value = ''; }
    $('cut').hidden = $('new-words-l').hidden = !add; $('crop-err').hidden = true;
    $('crop-h').textContent = !add ? label(p) : total > 1 ? `Picture ${total - queue.length} of ${total}` : 'Your new picture';
    $('crop-no').textContent = add && total > 1 ? 'Skip' : 'Cancel'; $('use').textContent = add ? 'Add picture' : 'Use picture'; $('dlg-crop').showModal(); if (add) $('s-' + k).focus(); $('dlg-crop').scrollTop = 0;
    C = { p, url, nw, nh }; frame();
  };
  img.src = url;
}
function place() {
  C.x = Math.min(0, Math.max(C.w - C.nw * C.k, C.x)); C.y = Math.min(0, Math.max(C.h - C.nh * C.k, C.y));
  $('pic').style.transform = `translate(${C.x}px,${C.y}px) scale(${C.k})`;
  const small = C.w / C.k < C.p.w * .75; $('crop-warn').hidden = !small;
  $('crop-warn').textContent = 'This will look blurred on the website. Zoom out or use a larger photo.';
}
$('zoom').oninput = () => { const k = C.fit * $('zoom').value, cx = C.w / 2, cy = C.h / 2; C.x = cx - (cx - C.x) * k / C.k; C.y = cy - (cy - C.y) * k / C.k; C.k = k; place(); };
$('stage').onpointerdown = e => { $('stage').setPointerCapture(e.pointerId); C.drag = [e.clientX - C.x, e.clientY - C.y]; };
$('stage').onpointermove = e => { if (C && C.drag) { C.x = e.clientX - C.drag[0]; C.y = e.clientY - C.drag[1]; place(); } };
$('stage').onpointerup = $('stage').onpointercancel = () => { if (C) C.drag = null; };
$('dlg-crop').onclose = () => { if (C) URL.revokeObjectURL(C.url); C = null; $('pic').onerror = null; $('pic').removeAttribute('src'); nextPic(); };

async function toWebp(cv, q) {
  const b = await new Promise(r => cv.toBlob(r, 'image/webp', q));
  if (b && b.type === 'image/webp') return new Uint8Array(await b.arrayBuffer());
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height); // iPhones cannot write WebP themselves
  return cfg.encode(d, Math.round(q * 100));
}
$('use').onclick = async () => {
  const b = $('use'), { p } = C, was = b.textContent, text = cleanCaption($('new-words').value), bad = p.add && checkCaption(text);
  if (bad) { $('crop-err').textContent = bad; $('crop-err').hidden = false; $('new-words').focus(); return; }
  b.disabled = true; b.textContent = 'Preparing…';
  try {
    // Halve large photos step by step: one big jump looks rough on some phones
    let sx = -C.x / C.k, sy = -C.y / C.k, sw = C.w / C.k, sh = C.h / C.k, src = $('pic'), cv;
    do { const w = Math.max(p.w, Math.min(2400, sw / 2)), last = w <= p.w; cv = el('canvas', { width: last ? p.w : Math.round(w), height: last ? p.h : Math.round(w * p.h / p.w) });
      const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(src, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      src = cv; sx = sy = 0; sw = cv.width; sh = cv.height; if (last) break; } while (true);
    let out; for (const q of [.8, .7, .6, .5]) { out = await toWebp(cv, q); if (out.length < 130000) break; }
    let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.subarray(i, i + 8192));
    const made = { data: btoa(s), url: URL.createObjectURL(new Blob([out], { type: 'image/webp' })), size: out.length };
    if (p.add) adds.unshift({ ...made, w: p.w, h: p.h, text }); else pics[p.id] = made;
    $('dlg-crop').close(); drawPhotos(); refresh();
  } catch (e) { console.error(e); $('crop-err').textContent = 'This picture could not be prepared. Try another photo.'; $('crop-err').hidden = false; }
  b.disabled = false; b.textContent = was;
};
// The home page video: choose 12 seconds, see both shapes, make it small
const LONG = 12, VMAX = 4e6; let V = null;
const vids = [$('va'), $('vb')], clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function openVideo(file) {
  const no = () => done('This video did not open', 'Try another video, or send it to yourself on WhatsApp and use that copy.');
  if (file.size > 5e8) return done('This video is too large', 'Choose one below 500 MB, which is about 3 minutes from most phones.');
  const url = URL.createObjectURL(file), [a] = vids;
  a.onerror = () => { URL.revokeObjectURL(url); no(); };
  a.onloadedmetadata = () => {
    if (!a.videoWidth || !Number.isFinite(a.duration)) return no();
    V = { file, url, dur: a.duration, w: a.videoWidth, h: a.videoHeight, at: 0 };
    $('start').max = Math.max(0, V.dur - LONG); $('start').value = 0; $('start-l').hidden = V.dur <= LONG; $('vid-err').hidden = true; tell(); $('dlg-video').showModal();
    for (const v of vids) { v.currentTime = 0; v.play().catch(() => {}); }
  };
  for (const v of vids) v.src = url;
}
const tell = () => $('start-t').textContent = 'Start at ' + clock(V.at);
$('start').oninput = () => { V.at = Number($('start').value); tell(); for (const v of vids) v.currentTime = V.at; };
for (const v of vids) { v.ontimeupdate = () => { if (V && v.currentTime > V.at + LONG) { v.currentTime = V.at; v.play().catch(() => {}); } }; v.onended = () => { if (V) { v.currentTime = V.at; v.play().catch(() => {}); } }; }
$('vid-no').onclick = () => { if (!V || !V.work) $('dlg-video').close(); };
$('dlg-video').oncancel = e => { if (V && V.work) e.preventDefault(); };
$('dlg-video').onclose = () => { if (V) URL.revokeObjectURL(V.url); V = null; for (const v of vids) { v.onerror = null; v.onloadedmetadata = null; v.removeAttribute('src'); v.load(); } };
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8190) s += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return s; };
async function still(blobUrl) {
  const v = el('video', { muted: true, playsInline: true, preload: 'auto', src: blobUrl });
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; v.load(); setTimeout(no, 15000); });
  const seek = new Promise(r => { v.onseeked = r; setTimeout(r, 3000); }); v.currentTime = .1; await seek;
  const c = el('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return toWebp(c, .7);
}
$('vid-use').onclick = async () => {
  if (V.work) return; const b = $('vid-use'), say = t => b.textContent = t; V.work = true; b.disabled = $('vid-no').disabled = $('start').disabled = true; $('vid-err').hidden = true; say('Getting ready…');
  try {
    const k = Math.min(1, 720 / Math.min(V.w, V.h), 1280 / Math.max(V.w, V.h)), width = Math.round(V.w * k / 2) * 2, height = Math.round(V.h * k / 2) * 2, end = Math.min(V.dur, V.at + LONG);
    let out, rate = Math.min(2.2e6, Math.max(5e5, width * height * 2.4));
    try { for (let i = 0; i < 3; i++, rate *= .6) { out = await cfg.shrink(V.file, { start: V.at, end, width, height, bitrate: Math.round(rate), onProgress: p => say(`Making it small… ${Math.round(p * 100)}%`) }); if (out.length <= VMAX) break; } }
    catch (e) { console.warn(e); out = null; }
    if (!out) { // old phones cannot convert: a file that is already right still works
      if (V.file.size > VMAX || V.dur > LONG + 1 || V.file.type !== 'video/mp4') throw Error(`This phone cannot make the video smaller. Try the panel in Chrome on a computer, or choose an MP4 video below 4 MB and ${LONG} seconds.`);
      out = new Uint8Array(await V.file.arrayBuffer());
    }
    if (out.length > VMAX) throw Error(`This video is still ${(out.length / 1e6).toFixed(1)} MB after shrinking. The limit is 4 MB, so phones load it quickly. Choose a video with less movement.`);
    say('Almost done…');
    const url = URL.createObjectURL(new Blob([out], { type: 'video/mp4' }));
    let p; try { p = await still(url); } catch { throw Error('This video could not be prepared. Try another one.'); }
    film = { url, still: URL.createObjectURL(new Blob([p], { type: 'image/webp' })), data: b64(out), poster: b64(p), size: out.length };
    V.work = false; $('dlg-video').close(); drawPhotos(); refresh();
  } catch (e) { $('vid-err').textContent = e.message; $('vid-err').hidden = false; if (V) V.work = false; }
  b.disabled = $('vid-no').disabled = $('start').disabled = false; say('Use video');
};
$('out').onclick = async () => { try { await cfg.send('/logout', { method: 'POST', headers: { 'x-panel': '1' } }); location.assign('/'); } catch { $('who').textContent = 'Signing out did not work. Check your internet connection.'; } };
if (cfg.demo) { $('demo').textContent = cfg.demo; $('demo').hidden = false; }
try { await load(); $('load').hidden = true; $('me').hidden = false; go('rates'); } catch (e) { $('load').textContent = e.message; $('load').className = 'err'; }
