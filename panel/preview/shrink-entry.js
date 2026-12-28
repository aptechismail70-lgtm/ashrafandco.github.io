// Makes a phone video small enough for the website: up to 12 seconds, no sound, 720p H.264. Built from Mediabunny (MPL-2.0).
import { Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, MP4, QTFF, WEBM, MATROSKA } from 'mediabunny';
export async function shrink(file, { start, end, width, height, bitrate, onProgress }) {
  const input = new Input({ formats: [MP4, QTFF, WEBM, MATROSKA], source: new BlobSource(file) }), target = new BufferTarget();
  const c = await Conversion.init({ input, output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), trim: { start, end }, tracks: 'primary', showWarnings: false,
    audio: { discard: true }, video: { width, height, fit: 'cover', codec: 'avc', bitrate, frameRate: 30, forceTranscode: true, allowRotationMetadata: false } });
  if (!c.isValid) throw Error('Cannot convert: ' + c.discardedTracks.map(d => d.reason).join());
  c.onProgress = onProgress; await c.execute(); return new Uint8Array(target.buffer);
}
