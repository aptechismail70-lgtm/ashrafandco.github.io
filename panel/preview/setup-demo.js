// The preview: the real server code runs inside this page, against a pretend copy of the website kept in memory.
import { handle } from '../worker.js';
import { fakeGitHub } from '../test/fake-github.js';
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function setup() {
  const D = JSON.parse(document.getElementById('demo-data').textContent), seed = { 'data/rates.json': D.rates, 'data/photos.json': JSON.stringify(D.photos) };
  if (D.hero) seed['data/hero.json'] = D.hero;
  for (const f in D.files) seed[f] = un64(D.files[f]);
  const gh = fakeGitHub(seed), env = { REPO: 'demo/site', BRANCH: 'main', EDITORS: 'demo@example.com=Preview', GITHUB_TOKEN: 'none', fetch: gh.fetch }, ctx = { access: { getIdentity: async () => ({ email: 'demo@example.com' }) } };
  let enc, shr;
  return { demo: 'Preview only. Try anything: nothing here reaches the real website, and it all resets when you reload the page.',
    send: (p, o) => handle(new Request('https://panel.example' + p, o), env, ctx),
    async shrink(f, o) { shr ||= import(URL.createObjectURL(new Blob([un64(D.shrink)], { type: 'text/javascript' }))); return (await shr).shrink(f, o); },
    async encode(d, quality) { enc ||= WEBP_ENC({ noInitialRun: true, wasmBinary: un64(D.wasm) }); const r = (await enc).encode(d.data, d.width, d.height, { ...OPTS, quality }); if (!r) throw Error('encode'); return new Uint8Array(r); } };
}
