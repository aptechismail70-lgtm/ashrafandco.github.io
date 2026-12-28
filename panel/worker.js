/* Server for the panel. Runs on Cloudflare Workers. People sign in with Google.
   It can change only data/rates.json, the pictures listed in data/photos.json, the words under them, the pictures added in
   data/gallery.json (files in img/added/) and the home page video,
   always as one commit. */
import { MAX_ADDED, shapeOk, FIELDS, getRate, setRate, pairErrors, checkCaption, checkValue, doubt, say, ratesValid } from './public/check.js';

const RATES = 'data/rates.json', PHOTOS = 'data/photos.json', HERO = 'data/hero.json', ADDED = 'data/gallery.json', VIDEO = 'hero/hero.mp4', POSTER = 'hero/hero-video.webp', MAX_PHOTO = 400000, MAX_VIDEO = 4e6, SHA = /^[0-9a-f]{40}$/;
class Stop extends Error { constructor(status, message) { super(message); this.status = status; } }
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function github(env) {
  const base = `${env.GITHUB_API || 'https://api.github.com'}/repos/${env.REPO}/`, send = env.fetch || fetch;
  return async (path, { method = 'GET', body, raw, allow } = {}) => {
    const r = await send(base + path, { method, body: typeof body === 'string' || body instanceof ReadableStream ? body : body && JSON.stringify(body), ...(body instanceof ReadableStream && { duplex: 'half' }), headers: {
      authorization: 'Bearer ' + env.GITHUB_TOKEN, 'user-agent': 'site-panel', 'x-github-api-version': '2022-11-28',
      accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } });
    if (!r.ok) {
      if (allow === r.status) return null;
      console.log('GitHub', method, path, r.status);
      throw new Stop(502, r.status === 401 || r.status === 403 ? 'The panel has lost its permission to change the website. Please tell Ali.' : 'The website storage did not answer. Nothing was changed. Try again in a minute.');
    }
    return raw ? r : r.json();
  };
}

// EDITORS is a secret: "email=Name, email=Name". Google proves the email; this list decides who may enter, on every request.
function editor(env, email) {
  const row = email && (env.EDITORS || '').split(',').map(s => s.split('=').map(x => x.trim())).find(([e]) => e && e.toLowerCase() === String(email).toLowerCase());
  return row ? row[1] || 'Editor' : null;
}

const addedFile = id => `img/added/${id}.webp`;
async function readSite(gh, env) {
  const head = (await gh('git/ref/heads/' + env.BRANCH)).object.sha;
  const tree = (await gh('git/commits/' + head)).tree.sha;
  const files = Object.fromEntries((await gh(`git/trees/${tree}?recursive=1`)).tree.filter(f => f.type === 'blob').map(f => [f.path, f.sha]));
  if (!files[RATES] || !files[PHOTOS]) throw new Stop(500, 'The website is not set up for the panel yet.');
  const [rates, photos] = await Promise.all([RATES, PHOTOS].map(async p => (await gh('git/blobs/' + files[p], { raw: 1 })).json()));
  if (!ratesValid(rates)) throw new Stop(500, 'The rates file on the website is damaged. Please tell Ali.');
  const list = photos.filter(p => /^[a-z0-9-]+$/.test(p.id) && /^img\/[a-z0-9-]+\.webp$/.test(p.file) && files[p.file] && p.w > 0 && p.h > 0).map(p => ({ ...p, sha: files[p.file] }));
  const hero = files[HERO] ? await (await gh('git/blobs/' + files[HERO], { raw: 1 })).json() : {};
  const video = hero.video && files[VIDEO] && files[POSTER] ? { v: files[VIDEO], p: files[POSTER] } : null;
  const added = files[ADDED] ? await (await gh('git/blobs/' + files[ADDED], { raw: 1 })).json() : [];
  const gallery = (Array.isArray(added) ? added : []).filter(g => g && /^[0-9a-f]{10}$/.test(g.id) && g.file === addedFile(g.id) && files[g.file] && shapeOk(g.w, g.h) && typeof g.caption === 'string').map(g => ({ ...g, sha: files[g.file] }));
  return { head, tree, rates, photos: list, photosFile: photos, video, gallery };
}

async function history(gh, env) {
  const out = [];
  for (const c of await gh(`commits?sha=${env.BRANCH}&per_page=60`)) {
    const m = c.commit.message, d = /^Panel-Data: (\{.*\})$/m.exec(m);
    if (!m.startsWith('Panel: ') || !d) continue;
    try { const x = JSON.parse(d[1]); out.push({ id: c.sha, at: c.commit.committer.date, by: String(x.by || ''), checked: !!x.checked, confirmed: !!x.confirmed, video: x.video || null, rates: x.rates || {}, photos: x.photos || {}, captions: x.captions || {}, gallery: x.gallery || null }); } catch {}
  }
  return out;
}

// Width and height from the first bytes of a WebP file, or null when it is not one.
export function webpSize(b) {
  const s = (i, n) => String.fromCharCode(...b.slice(i, i + n));
  if (b.length < 30 || s(0, 4) !== 'RIFF' || s(8, 4) !== 'WEBP') return null;
  const kind = s(12, 4);
  if (kind === 'VP8 ') return [(b[26] | b[27] << 8) & 0x3fff, (b[28] | b[29] << 8) & 0x3fff];
  if (kind === 'VP8L') return [1 + (b[21] | (b[22] & 0x3f) << 8), 1 + (b[22] >> 6 | b[23] << 2 | (b[24] & 15) << 10)];
  if (kind === 'VP8X') return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)];
  return null;
}
const fits = (b, p) => { const s = webpSize(b); return !!s && s[0] === p.w && s[1] === p.h; };

// id is a place in data/photos.json, or null for a picture being added
async function upload(req, gh, env, id) {
  const text = await req.text();
  if (text.length > MAX_PHOTO * 4 / 3) throw new Stop(413, 'This picture is too large.');
  if (text.length < 60 || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) throw new Stop(400, 'This picture could not be read.');
  const p = id && (await readSite(gh, env)).photos.find(x => x.id === id), first = Uint8Array.from(atob(text.slice(0, 80)), c => c.charCodeAt(0));
  if (id && !p) throw new Stop(404, 'This picture place no longer exists. Reload the page.');
  if (id ? !fits(first, p) : !shapeOk(...(webpSize(first) || []))) throw new Stop(400, 'This picture is not in the right format or size.');
  return json({ sha: (await gh('git/blobs', { method: 'POST', body: `{"encoding":"base64","content":"${text}"}` })).sha });
}
// The page sends the finished GitHub request, so the video streams straight through without using up processing time.
async function uploadVideo(req, gh) {
  const n = Number(req.headers.get('content-length')) || 0;
  if (n > MAX_VIDEO * 4 / 3 + 100) throw new Stop(413, 'This video is too large. The limit is 4 MB.');
  const body = n && req.body && globalThis.FixedLengthStream ? req.body.pipeThrough(new FixedLengthStream(n)) : await req.text();
  if (body.length > MAX_VIDEO * 4 / 3 + 100) throw new Stop(413, 'This video is too large. The limit is 4 MB.');
  return json({ sha: (await gh('git/blobs', { method: 'POST', body })).sha });
}
async function uploadPoster(req, gh) {
  const text = await req.text();
  if (text.length > MAX_PHOTO * 4 / 3 || !/^[A-Za-z0-9+/]{60,}={0,2}$/.test(text)) throw new Stop(400, 'The video could not be read.');
  return json({ sha: (await gh('git/blobs', { method: 'POST', body: `{"encoding":"base64","content":"${text}"}` })).sha });
}
const isMp4 = b => String.fromCharCode(...b.slice(4, 8)) === 'ftyp';
async function firstBytes(r) {
  const rd = r.body.getReader(); let out = [];
  while (out.length < 40) { const { done, value } = await rd.read(); if (done) break; out = out.concat([...value.slice(0, 40)]); }
  rd.cancel().catch(() => {}); return Uint8Array.from(out);
}

async function publish(req, gh, env, by, retry) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') throw new Stop(400, 'The request could not be read.');
  const wantR = Object.entries(b.rates || {}), wantP = Object.entries(b.photos || {}), wantC = Object.entries(b.captions || {}), sure = Array.isArray(b.sure) ? b.sure : [], check = b.confirm === true || b.stillCorrect === true;
  const list = x => Array.isArray(x) ? x : [], wantA = list(b.add), wantD = [...new Set(list(b.remove))], good = new Set(); // good: files already checked, so a second round asks GitHub less
  if (!wantR.length && !wantP.length && !wantC.length && !wantA.length && !wantD.length && !b.video && !check) throw new Stop(400, 'There is nothing to publish.');
  if (check && wantR.length) throw new Stop(400, 'Publish the changed rates first.');
  if (wantP.length + wantA.length > 20) throw new Stop(400, 'Publish 20 pictures or fewer at a time.');
  for (let round = 0; ; round++) {
    const site = await readSite(gh, env), rates = structuredClone(site.rates), log = { by, rates: {}, photos: {}, captions: {}, video: null, gallery: null }, words = [], entries = [];
    let gallery = site.gallery, galleryTouched = false;
    for (const [path, ch] of wantR) {
      if (!Object.hasOwn(FIELDS, path) || !Array.isArray(ch) || ch.length !== 2) throw new Stop(400, 'Unknown rate.');
      const [from, to] = ch, now = getRate(rates, path), name = FIELDS[path].label;
      const bad = checkValue(to, path);
      if (bad) throw new Stop(400, `${name}: ${bad}`);
      if (now !== from) throw new Stop(409, `Someone else has just changed ${name} to ${say(now, path)}. Reload the page and check again.`);
      if (from === to) continue;
      if (doubt(from, to, path) && !sure.includes(path)) throw new Stop(400, `${name}: ${doubt(from, to, path)}`);
      setRate(rates, path, to); log.rates[path] = [from, to]; words.push(`${name} ${say(from, path)} to ${say(to, path)}`);
    }
    await Promise.all(wantP.map(async ([id, ch]) => {
      const p = site.photos.find(x => x.id === id);
      if (!p || !ch || !SHA.test(ch.after) || !SHA.test(ch.before)) throw new Stop(400, 'Unknown picture.');
      if (p.sha !== ch.before) throw new Stop(409, `Someone else has just changed the picture "${p.shows}". Reload the page and check again.`);
      if (ch.after === ch.before) return;
      const r = good.has(ch.after) || await gh('git/blobs/' + ch.after, { raw: 1, allow: 404 });
      if (!r || r !== true && !fits(await firstBytes(r), p)) throw new Stop(400, `The picture for "${p.shows}" is not in the right format or size.`);
      good.add(ch.after); log.photos[id] = [ch.before, ch.after]; words.push('picture ' + id);
      entries.push({ path: p.file, mode: '100644', type: 'blob', sha: ch.after });
    }));
    let photosTouched = false;
    for (const [id, ch] of wantC) {
      const own = gallery.find(x => x.id === id), p = own || site.photos.find(x => x.id === id), row = own || site.photosFile.find(x => x.id === id);
      if (!p || typeof p.caption !== 'string' || !Array.isArray(ch) || ch.length !== 2) throw new Stop(400, 'Unknown picture.');
      const [from, to] = ch, bad = checkCaption(to);
      if (bad) throw new Stop(400, `Words under "${p.caption}": ${bad}`);
      if (row.caption !== from) throw new Stop(409, `Someone else has just changed the words "${from}". Reload the page and check again.`);
      if (from === to) continue;
      row.caption = to; if (own) galleryTouched = true; else photosTouched = true; log.captions[id] = [from, to]; words.push('words under ' + id);
    }
    if (photosTouched) entries.push({ path: PHOTOS, mode: '100644', type: 'blob', content: JSON.stringify(site.photosFile, null, 1) + '\n' });
    if (wantA.length || wantD.length) {
      const strip = ({ sha, w, h, caption }) => ({ sha, w, h, caption }), del = wantD.map(id => gallery.find(g => g.id === id) || null);
      if (del.includes(null)) throw new Stop(409, 'Someone else has already removed one of these pictures. Reload the page and check again.');
      const add = await Promise.all(wantA.map(async a => {
        if (!a || !SHA.test(a.sha) || !shapeOk(a.w, a.h)) throw new Stop(400, 'Unknown picture.');
        const bad = checkCaption(a.caption); if (bad) throw new Stop(400, `Words under a new picture: ${bad}`);
        const r = good.has(a.sha) || await gh('git/blobs/' + a.sha, { raw: 1, allow: 404 });
        if (!r || r !== true && (Number(r.headers.get('content-length')) > MAX_PHOTO || !fits(await firstBytes(r), a))) throw new Stop(400, 'A new picture is not in the right format or size.');
        good.add(a.sha); const id = a.sha.slice(0, 10); return { id, file: addedFile(id), caption: a.caption, w: a.w, h: a.h, sha: a.sha };
      }));
      gallery = gallery.filter(g => !del.includes(g));
      if (new Set([...add, ...gallery].map(g => g.id)).size < add.length + gallery.length) throw new Stop(400, 'One of the new pictures is already on the website.');
      gallery = [...add, ...gallery]; galleryTouched = true;
      if (add.length && gallery.length > MAX_ADDED) throw new Stop(400, `There is room for ${MAX_ADDED} added pictures. Remove ${gallery.length - MAX_ADDED} first.`);
      for (const g of del) if (!gallery.some(x => x.id === g.id)) entries.push({ path: g.file, mode: '100644', type: 'blob', sha: null });
      for (const g of add) entries.push({ path: g.file, mode: '100644', type: 'blob', sha: g.sha });
      log.gallery = { add: add.map(strip), del: del.map(strip) };
      if (add.length) words.push(`${add.length} added to Projects`); if (del.length) words.push(`${del.length} removed from Projects`);
    }
    if (galleryTouched) entries.push({ path: ADDED, mode: '100644', type: 'blob', content: JSON.stringify(gallery.map(({ sha, ...g }) => g), null, 1) + '\n' });
    if (b.video) {
      const { before, after } = b.video, same = (x, y) => (x ? x.v + x.p : '') === (y ? y.v + y.p : '');
      if (!same(before, site.video)) throw new Stop(409, 'Someone else has just changed the video. Reload the page and check again.');
      if (after && !(SHA.test(after.v) && SHA.test(after.p))) throw new Stop(400, 'Unknown video.');
      if (!same(before, after)) {
        if (after) {
          const [v, p] = await Promise.all([after.v, after.p].map(s => gh('git/blobs/' + s, { raw: 1, allow: 404 })));
          if (!v || !p || Number(v.headers.get('content-length')) > MAX_VIDEO || !isMp4(await firstBytes(v)) || !webpSize(await firstBytes(p))) throw new Stop(400, 'This video is not in the right format.');
          entries.push({ path: VIDEO, mode: '100644', type: 'blob', sha: after.v }, { path: POSTER, mode: '100644', type: 'blob', sha: after.p });
        } else entries.push({ path: VIDEO, mode: '100644', type: 'blob', sha: null }, { path: POSTER, mode: '100644', type: 'blob', sha: null });
        entries.push({ path: HERO, mode: '100644', type: 'blob', content: JSON.stringify({ video: after ? after.v.slice(0, 8) : null }) + '\n' });
        log.video = [site.video, after && { v: after.v, p: after.p }]; words.push(after ? 'new home page video' : 'home page video removed');
      }
    }
    const ratesTouched = Object.keys(log.rates).length || check;
    if (!ratesTouched && !entries.length) throw new Stop(400, 'There is nothing to publish.');
    if (ratesTouched) {
      rates.checked = new Date((env.now ? env.now() : Date.now()) + 5 * 36e5).toISOString().slice(0, 10); // Karachi date
      if (!Object.keys(log.rates).length) { log.checked = true; if (b.confirm === true) { log.confirmed = true; rates.confirmed = true; } words.push(b.confirm === true ? 'rates confirmed' : 'rates still correct'); }
      if (pairErrors(rates).length) throw new Stop(400, pairErrors(rates)[0][1]);
      if (!ratesValid(rates)) throw new Stop(400, 'The rates are not complete.');
      entries.push({ path: RATES, mode: '100644', type: 'blob', content: JSON.stringify(rates, null, 2) + '\n' });
    }
    const tree = await gh('git/trees', { method: 'POST', body: { base_tree: site.tree, tree: entries } });
    const commit = await gh('git/commits', { method: 'POST', body: { tree: tree.sha, parents: [site.head], message: `Panel: ${words.join(', ').slice(0, 200)}\n\nPanel-Data: ${JSON.stringify(log)}` } });
    if (await gh('git/refs/heads/' + env.BRANCH, { method: 'PATCH', body: { sha: commit.sha, force: false }, allow: 422 })) return json({ ok: true, id: commit.sha });
    if (round) throw new Stop(409, 'The website was changed at the same moment. Nothing was published. Try again.');
  }
}

// email must already be proven: only serve() below and the preview call this
export async function handle(req, env, email) {
  try {
    const by = editor(env, email), url = new URL(req.url), path = url.pathname, gh = github(env);
    if (!by) throw new Stop(403, 'This email address is not allowed to use the panel.');
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'GET') {
      if (path === '/api/state') { const [s, h] = await Promise.all([readSite(gh, env), history(gh, env)]); return json({ by, rates: s.rates, photos: s.photos, video: s.video, gallery: s.gallery, history: h }); }
      const m = /^\/api\/(photo|video)\/([0-9a-f]{40})$/.exec(path);
      if (m) { const r = await gh('git/blobs/' + m[2], { raw: 1 }); return new Response(r.body, { headers: { 'content-type': m[1] === 'video' ? 'video/mp4' : 'image/webp', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=31536000, immutable' } }); }
    }
    if (req.method === 'POST') {
      // Only this page may send changes: another website cannot add this header or fake the origin.
      if (req.headers.get('x-panel') !== '1' || (req.headers.get('origin') || url.origin) !== url.origin) throw new Stop(403, 'This request did not come from the panel.');
      const m = /^\/api\/photo\/([a-z0-9-]+)$/.exec(path);
      if (m) return await upload(req, gh, env, m[1]);
      if (path === '/api/add') return await upload(req, gh, env, null);
      if (path === '/api/video') return await uploadVideo(req, gh);
      if (path === '/api/poster') return await uploadPoster(req, gh);
      if (path === '/api/publish') return await publish(req, gh, env, by);
    }
    throw new Stop(404, 'Not found.');
  } catch (e) {
    if (e instanceof Stop) return json({ error: e.message }, e.status);
    console.log(e && e.stack); return json({ error: 'Something went wrong. Nothing was changed. Try again in a minute.' }, 500);
  }
}
const SAFE = { 'content-security-policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob:; media-src blob:; worker-src 'self' blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' };

// Signing in with Google (the server flow: https://developers.google.com/identity/openid-connect/openid-connect).
// The answer comes straight from Google to this server, so the checks below are the ones Google asks for.
const enc = new TextEncoder(), HOURS = 12, OPEN = ['/panel.css', '/logo.svg', '/archivo.woff2', '/satin.webp'];
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cookie = (req, name) => { const c = (req.headers.get('cookie') || '').split(/; */).find(x => x.startsWith(name + '=')); return c ? c.slice(name.length + 1) : ''; };
const setCookie = (name, value, seconds) => `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seconds}`;
const key = env => crypto.subtle.importKey('raw', enc.encode('panel-session:' + env.GOOGLE_CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const now = env => env.now ? env.now() : Date.now();
async function session(req, env) { // the signed-in email, or null
  try {
    const [body, sig] = cookie(req, '__Host-panel').split('.');
    if (!sig || !await crypto.subtle.verify('HMAC', await key(env), un64(sig), enc.encode(body))) return null;
    const s = JSON.parse(new TextDecoder().decode(un64(body))); return s.until > now(env) ? s.email : null;
  } catch { return null; }
}
const page = (status, text, button = 'Sign in with Google') => new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Ashraf &amp; Co website panel</title><link rel="stylesheet" href="/panel.css"></head><body class="door"><header><div class="in"><img src="/logo.svg" width="176" height="40" alt="Ashraf &amp; Co"></div></header><section class="sig"><div class="in"><h1>Website panel</h1><p class="note">${text}</p>${button ? `<a class="btn" href="/login">${button}</a>` : ''}</div></section></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
const go = (to, ...cookies) => { const h = new Headers({ location: to, 'cache-control': 'no-store' }); for (const c of cookies) h.append('set-cookie', c); return new Response(null, { status: 302, headers: h }); };

export async function serve(req, env) {
  const url = new URL(req.url), path = url.pathname, back = url.origin + '/login/done', get = req.method === 'GET';
  if (get && OPEN.includes(path)) return env.ASSETS.fetch(req);
  // Until all three are filled in, nobody gets in
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.EDITORS) return path.startsWith('/api/') ? json({ error: 'The panel is not set up yet.' }, 503) : page(503, 'The panel is not set up yet. The sign-in details are missing in Cloudflare.', '');
  if (get && path === '/login') {
    const [state, nonce, verifier] = [0, 0, 0].map(() => b64(crypto.getRandomValues(new Uint8Array(32))));
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID.trim(), redirect_uri: back, response_type: 'code', scope: 'openid email', state, nonce, prompt: 'select_account', code_challenge_method: 'S256', code_challenge: b64(await crypto.subtle.digest('SHA-256', enc.encode(verifier))) });
    return go('https://accounts.google.com/o/oauth2/v2/auth?' + q, setCookie('__Host-login', [state, nonce, verifier].join('.'), 600));
  }
  if (get && path === '/login/done') {
    const [state, nonce, verifier] = cookie(req, '__Host-login').split('.'), code = url.searchParams.get('code');
    if (!state || !verifier || url.searchParams.get('state') !== state || !code) return page(400, 'Signing in did not finish. Please try again.', 'Try again');
    let t;
    try {
      const r = await (env.fetch || fetch)(env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID.trim(), client_secret: env.GOOGLE_CLIENT_SECRET.trim(), redirect_uri: back, grant_type: 'authorization_code', code_verifier: verifier }).toString() });
      if (!r.ok) { console.log('Google sign-in', r.status, (await r.json().catch(() => ({}))).error); return page(502, 'Google did not accept the sign-in. If this keeps happening, tell Ali.', 'Try again'); }
      t = JSON.parse(new TextDecoder().decode(un64((await r.json()).id_token.split('.')[1])));
    } catch (e) { console.log('Google sign-in', String(e)); return page(502, 'Google did not answer. Please try again.', 'Try again'); }
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(t.iss) || t.aud !== env.GOOGLE_CLIENT_ID.trim() || !(t.exp * 1000 > now(env)) || t.nonce !== nonce || !t.email) return page(400, 'Signing in did not finish. Please try again.', 'Try again');
    if (t.email_verified !== true || !editor(env, t.email)) return page(403, 'This Google account is not allowed to use the panel.', 'Use another account');
    const body = b64(enc.encode(JSON.stringify({ email: t.email, until: now(env) + HOURS * 36e5 }))), sig = b64(await crypto.subtle.sign('HMAC', await key(env), enc.encode(body)));
    return go('/', setCookie('__Host-panel', body + '.' + sig, HOURS * 3600), setCookie('__Host-login', '', 0));
  }
  if (req.method === 'POST' && path === '/logout') return req.headers.get('x-panel') === '1' ? new Response(null, { status: 204, headers: { 'set-cookie': setCookie('__Host-panel', '', 0) } }) : json({ error: 'Not found.' }, 404);
  const email = await session(req, env);
  if (editor(env, email)) return handle(req, env, email);
  if (path.startsWith('/api/')) return json({ error: 'You are signed out. Open the panel in a new tab and sign in, then come back here and try again. Your changes are still here.' }, 401);
  return page(get ? 200 : 405, 'Change the rates, pictures and video on the website. Sign in with the Google account you gave us.');
}
export default { async fetch(req, env) { const r = await serve(req, env), out = new Response(r.body, r); for (const k in SAFE) out.headers.set(k, SAFE[k]); return out; } };
