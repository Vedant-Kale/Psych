/**
 * The compact mesh file of one 3D scene (written by assets/blender/export.py): gzipped, holding a JSON header and,
 * for each part, 16-bit positions inside the part's bounding box, 16-bit texture coordinates and triangle indices.
 * About a third of the size of the same geometry as glTF, with no decoder library and nothing the CSP has to allow.
 */

export type MeshPart = {
  name: string;
  positions: Float32Array;
  /** 0–65535, to be used as a normalised attribute. */
  uvs: Uint16Array;
  index: Uint16Array | Uint32Array;
};

type Header = {
  parts: { name: string; vertices: number; indices: number; wide: boolean; min: number[]; size: number[]; position: number; uv: number; index: number }[];
};

export function parseMesh(buffer: ArrayBuffer): MeshPart[] {
  const length = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as Header;
  const data = 4 + length;
  return header.parts.map((p) => {
    const packed = new Uint16Array(buffer, data + p.position, p.vertices * 3);
    const positions = new Float32Array(packed.length);
    for (let i = 0; i < packed.length; i++) positions[i] = p.min[i % 3]! + (packed[i]! / 65535) * p.size[i % 3]!;
    const Index = p.wide ? Uint32Array : Uint16Array;
    return {
      name: p.name,
      positions,
      uvs: new Uint16Array(buffer, data + p.uv, p.vertices * 2),
      index: new Index(buffer, data + p.index, p.indices),
    };
  });
}

export async function loadMesh(url: string, fetchFn: (url: string) => Promise<Response> = fetch): Promise<MeshPart[]> {
  const response = await fetchFn(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  const unpacked = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return parseMesh(unpacked);
}
