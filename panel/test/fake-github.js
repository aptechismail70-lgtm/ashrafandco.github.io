// Stands in for GitHub in the preview and in the tests. Everything lives in memory.
export function fakeGitHub(seed, history = []) {
  let n = 0; const blobs = {}, trees = {}, commits = {}, log = [];
  const id = () => (++n).toString(16).padStart(8, '0') + Array.from({ length: 32 }, () => (Math.random() * 16 | 0).toString(16)).join('');
  const bytes = t => new TextEncoder().encode(t), blob = b => { const s = id(); blobs[s] = b; return s; };
  const commit = (tree, message, date) => { const sha = id(); commits[sha] = { sha, tree, message, date: date || new Date().toISOString() }; return sha; };
  const files = {}; for (const p in seed) files[p] = blob(typeof seed[p] === 'string' ? bytes(seed[p]) : seed[p]);
  const t0 = id(); trees[t0] = files; let head = commit(t0, 'Site'); log.push(head);
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  const gh = { calls: 0, beforeMove: null, get head() { return head; }, text: p => new TextDecoder().decode(blobs[trees[commits[head].tree][p]]), message: () => commits[head].message,
    push(p, content) { const t = id(); trees[t] = { ...trees[commits[head].tree], [p]: blob(bytes(content)) }; head = commit(t, 'Edit elsewhere'); log.push(head); },
    async fetch(url, o = {}) {
      gh.calls++; if (o.body instanceof ReadableStream) o = { ...o, body: await new Response(o.body).text() };
      const p = url.split('/repos/')[1].split('/').slice(2).join('/'), m = o.method || 'GET', b = o.body && JSON.parse(o.body), raw = /raw/.test(o.headers.accept); let x;
      if (m === 'GET') {
        if (p.startsWith('git/ref/')) return J({ object: { sha: head } });
        if ((x = /^git\/commits\/(\w+)/.exec(p))) return J({ tree: { sha: commits[x[1]].tree } });
        if ((x = /^git\/trees\/(\w+)/.exec(p))) return J({ tree: Object.entries(trees[x[1]]).map(([path, sha]) => ({ path, sha, type: 'blob' })) });
        if ((x = /^git\/blobs\/(\w+)/.exec(p))) return blobs[x[1]] ? new Response(blobs[x[1]]) : J({}, 404);
        if (p.startsWith('commits?')) return J(log.slice().reverse().slice(0, 60).map(s => ({ sha: s, commit: { message: commits[s].message, committer: { date: commits[s].date } } })));
      }
      if (m === 'POST' && p === 'git/blobs') return J({ sha: blob(Uint8Array.from(atob(b.content), c => c.charCodeAt(0))) });
      if (m === 'POST' && p === 'git/trees') { const t = { ...trees[b.base_tree] }; for (const e of b.tree) if (e.sha === null) delete t[e.path]; else t[e.path] = e.sha || blob(bytes(e.content)); const s = id(); trees[s] = t; return J({ sha: s }); }
      if (m === 'POST' && p === 'git/commits') { const s = commit(b.tree, b.message); commits[s].parent = b.parents[0]; return J({ sha: s }); }
      if (m === 'PATCH') { if (gh.beforeMove) { const f = gh.beforeMove; gh.beforeMove = null; f(); } if (commits[b.sha].parent !== head) return J({}, 422); head = b.sha; log.push(head); return J({ ok: 1 }); }
      return J({}, 404);
    } };
  return gh;
}
