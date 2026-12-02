'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NIGHT_MINUTES } from '@/lib/night/clock';
import { routeAt } from '@/lib/night/route';
import { glass, glowWarm } from '../kit';
import { FLOOR_Y, LOFT } from './Desk';
import { at, barGeo, Instances, type Item, noise, part, rng, seg, unitBox, type V3 } from './shared';

/** The lamp lane from the loft stairs down to the river (02:00 to 04:40), in metres. Two lamps carry real light; the rest only glow. */

/* ------------------------------------ the path ------------------------------------ */

const HALF = 1.3; // half the path width
const STAIR_X = LOFT.x1 - 1.4; // the stair runs south from the loft front, by its east wall
const STEPS = 18;
const RISE = FLOOR_Y / STEPS;
const RUN = 0.3;
const FOOT_Z = LOFT.front + STEPS * RUN;

/** The path bends from the stair foot to the river. Where the camera looks down at the ground (03:50 to 04:20), the path is under its gaze. */
const centre = new THREE.CatmullRomCurve3(
  [
    [STAIR_X, FOOT_Z + 0.2],
    [STAIR_X + 3.4, FOOT_Z - 1.2],
    [184, -33],
    [188.5, -27],
    [192.5, -20.5],
    [196.6, -14.1],
    [200.4, -8.6],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal',
);
const spots = centre.getSpacedPoints(Math.round(centre.getLength() / 1.0));
const tangent = (i: number) => {
  const a = spots[Math.max(0, i - 1)]!;
  const c = spots[Math.min(spots.length - 1, i + 1)]!;
  return new THREE.Vector3(c.x - a.x, 0, c.z - a.z).normalize();
};

const r = rng(57);
const SLATE = ['#4b505c', '#3f434e', '#575d69', '#454a56', '#5d616a'];
const stones = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const kerb = new THREE.Color('#5c5d62');
  spots.forEach((p, i) => {
    const t = tangent(i);
    const yaw = Math.atan2(t.x, t.z);
    const n = new THREE.Vector3(t.z, 0, -t.x); // right of travel
    for (const side of [-0.97, -0.325, 0.325, 0.97]) {
      const c = new THREE.Color(SLATE[Math.floor(r() * SLATE.length)]!).multiplyScalar(0.85 + 0.3 * r());
      const jitter = (r() - 0.5) * 0.12;
      parts.push(
        part(new THREE.BoxGeometry(0.6, 0.05, 0.92 + jitter), at(p.x + n.x * side, 0.025, p.z + n.z * side, 0, yaw, 0), (x, y, z) => c.clone().multiplyScalar(0.92 + 0.16 * noise(x * 3, y, z * 3))),
      );
    }
    for (const side of [-HALF - 0.1, HALF + 0.1]) {
      parts.push(part(new THREE.BoxGeometry(0.16, 0.13, 1.06), at(p.x + n.x * side, 0.065, p.z + n.z * side, 0, yaw, 0), () => kerb.clone().multiplyScalar(0.8 + 0.3 * r())));
    }
  });
  return mergeGeometries(parts)!;
})();
const stoneMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0.1, vertexColors: true });

/* ------------------------------------ the ground either side ------------------------------------ */

/** A dark verge under the whole lane, so the walk never sits on the world's grey stand-in. Clipped hedges and a low wall line it. */
const ground: Item[] = [
  { p: [212, 0.005, -46], s: [100, 0.01, 92], c: '#26302c' },
];
/** Low shrubs set back from the path, so the verge has some shape. */
const shrubs: Item[] = spots.flatMap((p, i): Item[] => {
  if (i % 4 !== 1) return [];
  const t = tangent(i);
  const side = (i >> 2) % 2 ? 1 : -1;
  const w = 0.7 + r() * 0.5;
  return [{ p: [p.x + t.z * side * (3.2 + r()), 0.25, p.z - t.x * side * (3.2 + r())], s: [w, 0.4 + r() * 0.25, w], c: ['#1a2c1e', '#223524', '#162618', '#2a3a22'][i % 4] }];
});
const shrubGeo = new THREE.SphereGeometry(1, 10, 7);
const GRASS = ['#27322d', '#2a3630', '#25302b', '#2c3832'];
const grass: Item[] = spots.flatMap((p, i): Item[] => {
  const t = tangent(i);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(t.x, t.z));
  return [-1, 1].map((side) => ({
    p: [p.x + t.z * side * (HALF + 1.6 + r() * 0.4), 0.013, p.z - t.x * side * (HALF + 1.6 + r() * 0.4)] as V3,
    s: [2.2 + r(), 0.01, 1.2 + r() * 0.5],
    q,
    c: GRASS[Math.floor(r() * GRASS.length)],
  }));
});
const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });

/* ------------------------------------ stairs ------------------------------------ */

const treads: Item[] = Array.from({ length: STEPS }, (_, i) => ({
  p: [STAIR_X, FLOOR_Y - RISE * (i + 0.5), LOFT.front + RUN * (i + 0.5)],
  s: [2.2, RISE - 0.012, RUN - 0.008],
  c: i % 2 ? '#47474b' : '#4e4e52',
}));
const stringers: Item[] = [-1.12, 1.12].map((dx) => ({ p: [STAIR_X + dx, FLOOR_Y / 2 - 0.1, (LOFT.front + FOOT_Z) / 2], s: [0.08, FLOOR_Y, STEPS * RUN], c: '#2a2e2c' }));
const treadMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
const rail: Item[] = (() => {
  const out: Item[] = [];
  const x = STAIR_X - 1.12;
  const top: V3 = [x, FLOOR_Y + 0.95, LOFT.front];
  const bot: V3 = [x, 0.95, FOOT_Z];
  out.push(seg(top, bot, 0.025, '#1c2420'));
  for (let i = 0; i <= STEPS; i += 3) {
    const z = LOFT.front + i * RUN;
    out.push(seg([x, FLOOR_Y - RISE * i, z], [x, FLOOR_Y - RISE * i + 0.95, z], 0.02, '#1c2420'));
  }
  return out;
})();

/* ------------------------------------ the lamps ------------------------------------ */

const lampPost = (() => {
  const c = (g: THREE.BufferGeometry, y: number, col: string) => part(g, at(0, y, 0), () => col);
  const ribs = Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * Math.PI * 2;
    return part(new THREE.CylinderGeometry(0.008, 0.008, 0.52, 4), at(0.165 * Math.cos(a), 4.2, 0.165 * Math.sin(a)), () => '#1c2420');
  });
  return mergeGeometries([
    c(new THREE.CylinderGeometry(0.15, 0.2, 0.36, 8), 0.18, '#1b221f'), // base
    c(new THREE.CylinderGeometry(0.1, 0.15, 0.18, 8), 0.45, '#232b27'), // plinth step
    c(new THREE.CylinderGeometry(0.055, 0.07, 3.2, 10), 2.1, '#1d2521'), // fluted shaft
    c(new THREE.TorusGeometry(0.075, 0.016, 6, 12).rotateX(Math.PI / 2), 0.7, '#2b3631'), // collars
    c(new THREE.TorusGeometry(0.065, 0.016, 6, 12).rotateX(Math.PI / 2), 3.6, '#2b3631'),
    c(new THREE.CylinderGeometry(0.19, 0.1, 0.1, 6), 3.97, '#1b221f'), // lantern cradle
    c(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 6), 4.5, '#1b221f'), // lantern ring
    c(new THREE.ConeGeometry(0.26, 0.2, 6), 4.62, '#1b221f'), // cap
    c(new THREE.SphereGeometry(0.035, 8, 6), 4.77, '#2b3631'), // finial
    ...ribs,
  ])!;
})();
const postMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.7, vertexColors: true });
const railMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.7 });
const lanternGlass = new THREE.CylinderGeometry(0.2, 0.17, 0.5, 6, 1, true);
const lanternCore = new THREE.CylinderGeometry(0.075, 0.06, 0.28, 10);

/** Lamps stand either side of the path every few metres. The two lit ones are one by the head of the stair and one where the path bends at 04:00. */
const LAMPS: { p: V3; lit: boolean }[] = [{ p: [LOFT.x1 + 0.2, 0, LOFT.front + 1.2], lit: true }]; // by the head of the stair
// The camera flies the walk at lamp height, so no lamp may stand in its way.
const FLIGHT = Array.from({ length: 56 }, (_, i) => routeAt((555 + i * 2) / NIGHT_MINUTES).eye);
const clear = (p: V3) => FLIGHT.every((e) => Math.hypot(e.x - p[0], e.z - p[2]) > 2.4);
for (let i = 5, k = 0; i < spots.length - 2; i += 5, k++) {
  const t = tangent(i);
  const side = k % 2 ? 1 : -1;
  const o = HALF + 0.55;
  const p: V3 = [spots[i]!.x + t.z * o * side, 0, spots[i]!.z - t.x * o * side];
  if (clear(p)) LAMPS.push({ p, lit: false });
}
{
  const e = { x: 188.5, z: -27 };
  const near = LAMPS.slice(1).reduce((best, l) => (Math.hypot(l.p[0] - e.x, l.p[2] - e.z) < Math.hypot(best.p[0] - e.x, best.p[2] - e.z) ? l : best));
  near.lit = true;
}
/** Trees stand back from the path; none grows in the camera's way. */
const trunks: Item[] = [];
const crowns: Item[] = [];
const TREES: V3[] = [[178.5, 0, -41.5], [184.5, 0, -40], [191, 0, -35.5], [181.5, 0, -46], ...spots.filter((_, i) => i > 10 && i % 7 === 2).map((p, k): V3 => [p.x + (k % 2 ? 4 : -4), 0, p.z + (k % 2 ? -3 : 3)])];
TREES.forEach((p, k) => {
  if (!FLIGHT.every((e) => Math.hypot(e.x - p[0], e.z - p[2]) > 4.2)) return;
  const h = 3.2 + r() * 0.8;
  trunks.push(seg([p[0], 0, p[2]], [p[0] + 0.1, h, p[2]], 0.13, '#2a1f18'));
  const w = 1.5 + r() * 0.5;
  crowns.push({ p: [p[0] + 0.1, h + 0.9, p[2]], s: [w, w * 0.8, w], c: ['#1c2e20', '#243824', '#18281b'][k % 3] });
  crowns.push({ p: [p[0] + 0.1 + (r() - 0.5) * 1.2, h + 0.3, p[2] + (r() - 0.5) * 1.2], s: [w * 0.7, w * 0.6, w * 0.7], c: '#1f3222' });
});
const crownGeo = new THREE.IcosahedronGeometry(1, 1);

/** A soft pool of lamplight laid on the path under each lamp, so the walk reads as lit even where the lantern is out of frame. */
function poolTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,205,140,0.55)');
  grad.addColorStop(0.5, 'rgba(255,190,120,0.18)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** The lamps are a little under 4 m so the low camera at the river still sees their heads. */
const LAMP_H = 0.78;
const posts: Item[] = LAMPS.map(({ p }) => ({ p, s: [1, LAMP_H, 1] }));
const pools: Item[] = LAMPS.map(({ p, lit }) => ({ p: [p[0], 0.058, p[2]], s: lit ? [7, 1, 7] : [4.5, 1, 4.5] }));
const heads: Item[] = LAMPS.map(({ p }) => ({ p: [p[0], 4.25 * LAMP_H, p[2]], s: [1, LAMP_H, 1] }));
const cores: Item[] = LAMPS.map(({ p }) => ({ p: [p[0], 4.25 * LAMP_H, p[2]], s: [1, LAMP_H, 1] }));
/** Lamp lights keep their intensity: lights are never toggled, since that recompiles every material. */
const LIT_LAMPS: V3[] = LAMPS.filter((l) => l.lit).map(({ p }) => [p[0], 4.0 * LAMP_H, p[2]]);

export function Lane() {
  const map = useMemo(() => poolTexture(), []);
  const poolMat = useMemo(() => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [map]);
  useEffect(() => () => { map?.dispose(); poolMat.dispose(); }, [map, poolMat]);
  return (
    <>
      <Instances geometry={unitBox} material={groundMat} items={ground} />
      <Instances geometry={shrubGeo} material={groundMat} items={shrubs} />
      <Instances geometry={unitBox} material={groundMat} items={grass} />
      <mesh geometry={stones} material={stoneMat} />
      <Instances geometry={poolGeo} material={poolMat} items={pools} />
      <Instances geometry={barGeo} material={groundMat} items={trunks} />
      <Instances geometry={crownGeo} material={groundMat} items={crowns} />
      <Instances geometry={unitBox} material={treadMat} items={treads} />
      <Instances geometry={unitBox} material={treadMat} items={stringers} />
      <Instances geometry={barGeo} material={railMat} items={rail} />
      <Instances geometry={lampPost} material={postMat} items={posts} />
      <Instances geometry={lanternGlass} material={glass} items={heads} />
      <Instances geometry={lanternCore} material={glowWarm} items={cores} />
      {LIT_LAMPS.map((p, i) => (
        <pointLight key={i} position={p} color="#ffd9a0" intensity={40} distance={20} decay={2} />
      ))}
    </>
  );
}
