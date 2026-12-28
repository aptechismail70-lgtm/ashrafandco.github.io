// The live panel: requests go to the server, and the WebP writer for iPhones loads only when needed.
export async function setup() {
  let enc;
  return { send: (p, o) => fetch(p, o), shrink: async (f, o) => (await import('./shrink.js')).shrink(f, o), async encode(d, quality) {
    enc ||= import('./webp_enc.js').then(m => m.default({ noInitialRun: true, locateFile: f => new URL(f, import.meta.url).href }));
    const { OPTS } = await import('./webp_opts.js'), r = (await enc).encode(d.data, d.width, d.height, { ...OPTS, quality }); if (!r) throw Error('encode'); return new Uint8Array(r);
  } };
}
