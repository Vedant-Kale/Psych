'use client';

import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NIGHT_MINUTES } from '@/lib/night/clock';
import { nightProgress } from '../scroll';

export type V3 = [number, number, number];

/* ------------------------- shared helpers (the tram stop reuses them) ------------------------- */

/** One instance of a shared geometry: position, scale, optional rotation, optional tint (all or none per mesh). */
export type Item = { p: V3; s: V3; q?: THREE.Quaternion; c?: string };

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

export function Instances({ geometry, material, items }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Item[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((it, i) => {
      dummy.position.set(...it.p);
      dummy.scale.set(...it.s);
      dummy.quaternion.copy(it.q ?? dummy.quaternion.identity());
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (it.c) m.setColorAt(i, tint.set(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} />;
}

export const unitBox = new THREE.BoxGeometry(1, 1, 1);
/** Unit-height cylinder, radius 1: scaled into posts, rails and wires by `seg`. */
export const barGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
export const strandGeo = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true);

const UP = new THREE.Vector3(0, 1, 0);
const dir = new THREE.Vector3();
/** A bar of radius r from point a to point b. */
export function seg(a: V3, b: V3, r: number, c?: string): Item {
  dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [r, len, r], q: new THREE.Quaternion().setFromUnitVectors(UP, dir.divideScalar(len)), c };
}

/** Multiply vertex colours into a geometry from a function of position. */
export function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => THREE.ColorRepresentation) {
  const p = g.attributes.position!;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i))).toArray(out, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}
/** Move a geometry by a matrix, then colour it. */
export const part = (g: THREE.BufferGeometry, m: THREE.Matrix4, f: Parameters<typeof paint>[1]) => paint(g.applyMatrix4(m), f);
export const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: V3 = [1, 1, 1]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s));
export const noise = (x: number, y: number, z: number) => 0.5 + 0.5 * Math.sin(x * 61 + Math.sin(z * 47) * 2 + y * 37) * Math.sin(z * 53 - x * 29);
export const mix = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));

/* ------------------------------------ kit bag ------------------------------------ */

/** A worn navy club duffel lying along x, standing on y = 0: pockets, brass zips, a strap and a scuffed, muddy base. One draw call. */
const bagGeo = (() => {
  const navy = (x: number, y: number, z: number) => mix(mix('#1b2a4d', '#121b33', Math.abs(x) > 0.3 ? 1 : 0).getStyle(), '#4a3a28', (0.16 - y) * 5 * noise(x, y, z) + 0.12 * noise(x * 2, z, y)); // darker ends, dirt at the base
  const flat = (c: string) => () => c;
  return mergeGeometries([
    part(new THREE.CapsuleGeometry(0.19, 0.5, 8, 16).rotateZ(Math.PI / 2), at(0, 0.1615, 0, 0, 0, 0, [1, 0.85, 0.95]), navy),
    part(new THREE.BoxGeometry(0.34, 0.17, 0.05), at(0, 0.12, 0.185), flat('#233660')),
    part(new THREE.BoxGeometry(0.32, 0.01, 0.012), at(0, 0.2, 0.213), flat('#a89560')),
    part(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 18).rotateX(Math.PI / 2), at(-0.27, 0.22, 0.186), flat('#d09a3a')),
    part(new THREE.BoxGeometry(0.7, 0.01, 0.03), at(0, 0.323, 0), flat('#8f7f55')),
    part(new THREE.TorusGeometry(0.09, 0.012, 6, 14, Math.PI), at(0, 0.323, 0, 0, 0, 0, [1, 0.8, 1]), flat('#1a1613')),
    part(new THREE.BoxGeometry(0.045, 0.3, 0.008), at(0.31, 0.17, 0.182), flat('#16120f')),
    part(new THREE.BoxGeometry(0.03, 0.025, 0.012), at(0.31, 0.24, 0.19), flat('#b49a52')),
  ])!;
})();
const bagMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, vertexColors: true });

export function KitBag({ position, rotation }: { position: V3; rotation?: V3 }) {
  return <mesh geometry={bagGeo} material={bagMat} position={position} rotation={rotation} />;
}

/** A small seeded random stream, so layouts are the same on every render. */
export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ------------------------------------ the river hours ------------------------------------ */

let stamp = -1;
let minutes = 0;
/** Minutes after 18:00 right now, read from the page once per frame however many places ask (`t` is the frame's clock time). */
export function minutesNow(t: number) {
  if (t !== stamp) {
    stamp = t;
    const p = nightProgress();
    minutes = (Number.isFinite(p) ? p! : 0) * NIGHT_MINUTES;
  }
  return minutes;
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
