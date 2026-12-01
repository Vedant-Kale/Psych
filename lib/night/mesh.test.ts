import { describe, expect, it } from 'vitest';
import { loadMesh, parseMesh } from './mesh';

/** One triangle in the layout assets/blender/export.py writes: header length, JSON header, then 4-byte aligned arrays. */
function sample() {
  const header = {
    parts: [{ name: 'counter', vertices: 3, indices: 3, wide: false, min: [-1, 0, 2], size: [2, 4, 6], position: 0, uv: 20, index: 32 }],
  };
  let text = JSON.stringify(header);
  text += ' '.repeat((4 - (text.length % 4)) % 4);
  const data = new ArrayBuffer(40);
  new Uint16Array(data, 0, 9).set([0, 0, 0, 65535, 0, 0, 0, 65535, 65535]);
  new Uint16Array(data, 20, 6).set([0, 65535, 65535, 65535, 0, 0]);
  new Uint16Array(data, 32, 3).set([0, 1, 2]);
  const out = new Uint8Array(4 + text.length + data.byteLength);
  new DataView(out.buffer).setUint32(0, text.length, true);
  out.set(new TextEncoder().encode(text), 4);
  out.set(new Uint8Array(data), 4 + text.length);
  return out;
}

describe('parseMesh', () => {
  it('restores positions inside the part’s box, texture coordinates and corners', () => {
    const [part] = parseMesh(sample().buffer);
    expect(part!.name).toBe('counter');
    expect([...part!.positions]).toEqual([-1, 0, 2, 1, 0, 2, -1, 4, 8]);
    expect([...part!.uvs]).toEqual([0, 65535, 65535, 65535, 0, 0]);
    expect([...part!.index]).toEqual([0, 1, 2]);
  });

  it('refuses a file that is cut short', () => {
    expect(() => parseMesh(sample().buffer.slice(0, 60))).toThrow();
  });
});

describe('loadMesh', () => {
  const gzipped = async () => new Response(new Response(sample()).body!.pipeThrough(new CompressionStream('gzip'))).arrayBuffer();

  it('fetches and unpacks the compressed file', async () => {
    const body = await gzipped();
    const parts = await loadMesh('/mesh.bin', async () => new Response(body));
    expect(parts.map((p) => p.name)).toEqual(['counter']);
  });

  it('fails on a missing file', async () => {
    await expect(loadMesh('/mesh.bin', async () => new Response('no', { status: 404 }))).rejects.toThrow('404');
  });
});
