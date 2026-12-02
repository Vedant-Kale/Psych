'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowWarm } from '../kit';
import { EDGE_TOP, FAR_Z, WATER_Y, X0, X1 } from './River';
import { at, barGeo, Instances, type Item, minutesNow, part, rng, seg, smoothstep, unitBox, type V3 } from './shared';

/** Melbourne across the river at sunrise, in metres: Southbank along z = 44, the city behind it, a low sun. Stylised, not a survey. */

/** The dawn camera rests at about x 222; the city is arranged by how far left or right of it each tower falls. */
const CAM_X = 222;
const bearing = (x: number, z: number) => (Math.atan2(x - CAM_X, z + 1.7) * 180) / Math.PI;
/** The sun climbs between the landmark towers, at this bearing and elevation (degrees). */
const SUN_BEARING = 8.5;
const SUN_ELEV = 9.5;
const SUN_Z = 720;
const SUN: V3 = [CAM_X + (SUN_Z + 1.7) * Math.tan((SUN_BEARING * Math.PI) / 180), 1.25 + SUN_Z * Math.tan((SUN_ELEV * Math.PI) / 180), SUN_Z];
const inSunGap = (x: number, z: number, half: number) => Math.abs(bearing(x, z) - SUN_BEARING) < 5 + (half / (z + 1.7)) * 57.3;

const r = rng(404);
const shade = (col: string, k: number) => new THREE.Color(col).multiplyScalar(k);

/* ------------------------------------ the three landmarks ------------------------------------ */

type Tower = { x: number; z: number; w: number; d: number; h: number };
const EUREKA: Tower = { x: 233, z: 300, w: 14, d: 14, h: 138 }; // the slim tower, its gold crown on top
const CROWN_H = 26;
const STEPPED = { x: 208, z: 190 }; // the stepped dark tower
const CURVED = { x: 294, z: 250, rx: 15, rz: 8.5, h: 108 }; // the curved tower

const slab = (w: number, h: number, d: number, x: number, y0: number, z: number, col: string) =>
  part(new THREE.BoxGeometry(w, h, d), at(x, y0 + h / 2, z), (_x, y, zz) => shade(col, 0.88 + 0.12 * Math.sin(y * 1.9 + zz * 0.3)));

const landmarks = mergeGeometries([
  slab(EUREKA.w, EUREKA.h - CROWN_H, EUREKA.d, EUREKA.x, 0, EUREKA.z, '#1a2236'),
  slab(EUREKA.w + 0.8, 3, EUREKA.d + 0.8, EUREKA.x, 0, EUREKA.z, '#0e1220'), // podium
  part(new THREE.CylinderGeometry(0.28, 0.5, 14, 6), at(EUREKA.x, EUREKA.h + 7, EUREKA.z), () => '#2b2f3c'), // spire
  slab(28, 36, 28, STEPPED.x, 0, STEPPED.z, '#171b28'),
  slab(21, 24, 21, STEPPED.x, 36, STEPPED.z, '#1c2130'),
  slab(14, 18, 14, STEPPED.x, 60, STEPPED.z, '#171b28'),
  slab(7, 6, 7, STEPPED.x, 78, STEPPED.z, '#222839'),
  part(new THREE.CylinderGeometry(0.25, 0.4, 14, 6), at(STEPPED.x, 91, STEPPED.z), () => '#2b2f3c'),
  part(new THREE.CylinderGeometry(1, 1, CURVED.h, 28), at(CURVED.x, CURVED.h / 2, CURVED.z, 0, 0, 0, [CURVED.rx, 1, CURVED.rz]), (_x, y) => shade('#1b2a3f', 0.8 + 0.2 * Math.sin(y * 2.4))),
  part(new THREE.CylinderGeometry(1, 1, 6, 28), at(CURVED.x, 3, CURVED.z, 0, 0, 0, [CURVED.rx + 1.6, 1, CURVED.rz + 1.6]), () => '#10151f'),
  part(new THREE.CylinderGeometry(1, 1, 1.4, 28), at(CURVED.x, CURVED.h + 0.7, CURVED.z, 0, 0, 0, [CURVED.rx + 0.6, 1, CURVED.rz + 0.6]), () => '#222a3a'), // crown ring
])!;
const landmarkMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.35, vertexColors: true });
const crownGeo = mergeGeometries([
  new THREE.BoxGeometry(EUREKA.w + 0.6, CROWN_H - 8, EUREKA.d + 0.6).translate(EUREKA.x, EUREKA.h - CROWN_H + (CROWN_H - 8) / 2, EUREKA.z),
  new THREE.BoxGeometry(EUREKA.w - 3, 8, EUREKA.d - 3).translate(EUREKA.x, EUREKA.h - 4, EUREKA.z),
  new THREE.BoxGeometry(EUREKA.w + 1.6, 0.8, EUREKA.d + 1.6).translate(EUREKA.x, EUREKA.h - CROWN_H + 0.4, EUREKA.z),
])!;
const crownMat = new THREE.MeshStandardMaterial({ color: '#e2b04a', emissive: '#c8821c', emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.7 });

/* ------------------------------------ the rest of the city ------------------------------------ */

const PALETTE = ['#252a38', '#2d2b3a', '#1f2733', '#33303c', '#3a3340', '#2a3040'];
const fill: Item[] = [];
const litWindows: Item[] = [];
const WARM = ['#ffd9a0', '#ffc070', '#ffe2b8', '#ffb060'];
const lit = (x: number, y: number, z: number) => litWindows.push({ p: [x, y, z], s: [0.5 + z * 0.006, 0.9 + z * 0.008, 0.3], c: WARM[Math.floor(r() * WARM.length)] });

/** Windows on the face toward the river: a few are lit, as at five in the morning. */
function windows(cx: number, cz: number, w: number, d: number, h: number, count: number) {
  const face = cz - d / 2 - 0.1;
  const cols = Math.max(2, Math.floor(w / 3.2));
  for (let k = 0; k < count; k++) {
    const col = Math.floor(r() * cols);
    const y = 3 + Math.floor(r() * Math.max(1, (h - 5) / 4)) * 4;
    lit(cx - w / 2 + (col + 0.5) * (w / cols), y, face);
  }
}

const near = (x: number, z: number, t: { x: number; z: number }, gap: number) => Math.hypot(x - t.x, z - t.z) < gap;
/** Three bands of buildings: low along Southbank, a mid city, a tall back row. */
const BANDS: [number, number, number, number, number][] = [
  [26, 66, 82, 8, 20],
  [34, 120, 190, 0.14, 0.3],
  [40, 220, 340, 0.14, 0.3],
];
for (const [n, z0, z1, f0, f1] of BANDS) {
  for (let k = 0; k < n; k++) {
    const z = z0 + r() * (z1 - z0);
    const x = CAM_X + (z + 1.7) * Math.tan(((-44 + r() * 90) * Math.PI) / 180);
    const w = 8 + r() * 10 + z * 0.03;
    const d = 8 + r() * 8 + z * 0.03;
    const h = f0 > 1 ? f0 + r() * (f1 - f0) : z * (f0 + r() * (f1 - f0));
    if (inSunGap(x, z, w / 2 + 2)) continue;
    if ([EUREKA, STEPPED, CURVED].some((t) => near(x, z, t, 34))) continue;
    fill.push({ p: [x, h / 2, z], s: [w, h, d], c: PALETTE[Math.floor(r() * PALETTE.length)] });
    windows(x, z, w, d, h, Math.min(18, Math.floor(h / 4) + 2));
  }
}
for (let k = 0; k < 16; k++) lit(EUREKA.x - 5 + r() * 10, 6 + r() * (EUREKA.h - CROWN_H - 8), EUREKA.z - EUREKA.d / 2 - 0.15);
for (let k = 0; k < 20; k++) lit(STEPPED.x - 12 + r() * 24, 5 + r() * 30, STEPPED.z - 14.15);
for (let k = 0; k < 16; k++) {
  const a = (r() - 0.5) * 1.6; // the lit rooms face the river on the curve
  lit(CURVED.x + CURVED.rx * Math.sin(a) * 1.01, 5 + r() * (CURVED.h - 8), CURVED.z - CURVED.rz * Math.cos(a) * 1.01 - 0.1);
}
const fillMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0.2 });
const litMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

/* ------------------------------------ projects, marked as warm lights ------------------------------------ */

/** The work ahead: a few warm points of light on buildings across the city. Their names and honest statuses live in the page's words. */
const PROJECT_LIGHTS: V3[] = (() => {
  const out: V3[] = [
    [EUREKA.x + 3, 82, EUREKA.z - EUREKA.d / 2 - 1],
    [STEPPED.x + 6, 26, STEPPED.z - 15],
    [CURVED.x - 3, 62, CURVED.z - CURVED.rz - 1.2],
  ];
  const tall = fill.filter((f) => f.s[1] > 40 && f.p[2] > 110 && Math.abs(bearing(f.p[0], f.p[2]) - 4) < 12);
  for (const k of new Set([0, Math.floor(tall.length / 2), tall.length - 1])) {
    const f = tall[k];
    if (f) out.push([f.p[0] + (k % 2 ? 2 : -2), f.s[1] * 0.62, f.p[2] - f.s[2] / 2 - 1]);
  }
  return out;
})();
const beacons: Item[] = PROJECT_LIGHTS.map((p) => ({ p, s: [1 + p[2] * 0.012, 1 + p[2] * 0.012, 1 + p[2] * 0.012] }));
const beaconGeo = new THREE.IcosahedronGeometry(1, 1);
const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc66b').multiplyScalar(1.6), toneMapped: false });

/* ------------------------------------ Southbank, the bridges, the lamps ------------------------------------ */

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): Item => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});

const bank: Item[] = [
  b(X0, X1, 0, 0.07, FAR_Z, FAR_Z + 12, '#3a3b40'), // the promenade
  b(X0, X1, 0, EDGE_TOP, FAR_Z - 0.6, FAR_Z + 0.1, '#5a5b60'), // the stone edge
  b(X0, X1, EDGE_TOP, EDGE_TOP + 0.03, FAR_Z - 0.66, FAR_Z + 0.16, '#6b6c71'),
  ...Array.from({ length: 12 }, (_, i) => b(X0 + 8 + i * 12.5, X0 + 12 + i * 12.5, 0.07, 0.5, FAR_Z + 0.2, FAR_Z + 2.4, '#4c4d52')), // steps down to the water
  b(X0, X1, 0, 0.05, FAR_Z + 12, FAR_Z + 400, '#1a211f'), // dark ground behind
];
const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });

const postMat = new THREE.MeshStandardMaterial({ color: '#1c2420', roughness: 0.5, metalness: 0.7 });
const BRIDGES = [{ x: 195 }, { x: 258 }];
const bridgeBits: Item[] = [];
const bridgeGirders: Item[] = [];
const bridgeLamps: Item[] = [];
for (const { x } of BRIDGES) {
  const h = 5; // half width
  bridgeBits.push(b(x - h, x + h, 0.8, 1.05, 1, FAR_Z - 1, '#2b2c32')); // deck
  bridgeBits.push(b(x - h, x + h, 0, 1.05, 0.1, 1.6, '#3f4046')); // abutments
  bridgeBits.push(b(x - h, x + h, 0, 1.05, FAR_Z - 1.6, FAR_Z + 0.1, '#3f4046'));
  for (const side of [-1, 1]) bridgeBits.push(b(x + side * h - 0.08, x + side * h + 0.08, 1.05, 1.5, 1, FAR_Z - 1, '#3a3b42')); // parapets
  for (let z = 8; z < FAR_Z - 4; z += 9) bridgeBits.push(b(x - h + 1, x + h - 1, 0, 0.82, z, z + 1.6, '#34353b')); // piers
  for (let z = 6; z < FAR_Z - 3; z += 9) for (const side of [-1, 1]) bridgeLamps.push({ p: [x + side * h, 3.2, z], s: [0.3, 0.38, 0.3] });
}
// The second bridge carries a steel arch.
{
  const x = 258;
  const pts: V3[] = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [0, 1.5 + 9 * Math.sin(Math.PI * t), 3 + t * (FAR_Z - 6)] as V3;
  });
  for (const side of [-5, 5]) {
    for (let i = 0; i < 12; i++) bridgeGirders.push(seg([x + side, pts[i]![1], pts[i]![2]], [x + side, pts[i + 1]![1], pts[i + 1]![2]], 0.16, '#33353d'));
    for (let i = 1; i < 12; i += 2) bridgeGirders.push(seg([x + side, 1.5, pts[i]![2]], [x + side, pts[i]![1], pts[i]![2]], 0.05, '#33353d')); // hangers
  }
}
const bridgeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
const girderMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.6 });

/** Lamps along Southbank, glowing across the water. */
const farLamps: Item[] = Array.from({ length: 24 }, (_, i) => ({ p: [X0 + 4 + i * 6.4, 3.2, FAR_Z + 1.6] as V3, s: [0.3, 0.38, 0.3] }));
const farPosts: Item[] = farLamps.map((l) => ({ p: [l.p[0], 1.6, l.p[2]], s: [0.07, 3.2, 0.07] }));

/* ------------------------------------ the sun ------------------------------------ */

function glowMap(hard: boolean) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (hard) {
    grad.addColorStop(0, 'rgba(255,248,214,1)');
    grad.addColorStop(0.82, 'rgba(255,236,170,1)');
    grad.addColorStop(1, 'rgba(255,220,150,0)');
  } else {
    grad.addColorStop(0, 'rgba(255,214,140,0.85)');
    grad.addColorStop(0.35, 'rgba(255,170,90,0.32)');
    grad.addColorStop(1, 'rgba(255,150,80,0)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A low sun disc between the towers, with a glow around it and along the horizon. It rises with the last hour. */
function Sun() {
  const maps = useMemo(() => [glowMap(true), glowMap(false)], []);
  const mats = useMemo(
    () => [
      new THREE.SpriteMaterial({ map: maps[0], fog: false, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }),
      new THREE.SpriteMaterial({ map: maps[1], fog: false, depthWrite: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false }),
      new THREE.SpriteMaterial({ map: maps[1], fog: false, depthWrite: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false }),
    ],
    [maps],
  );
  const group = useRef<THREE.Group>(null);
  const live = useRef(mats); // per-frame writes go through a ref, not the memoised value
  useEffect(() => () => { maps.forEach((m) => m?.dispose()); mats.forEach((m) => m.dispose()); }, [maps, mats]);
  useFrame(({ clock }) => {
    const k = smoothstep(690, 780, minutesNow(clock.elapsedTime));
    if (group.current) group.current.visible = k > 0;
    const m = live.current;
    m[0]!.opacity = k;
    m[1]!.opacity = 0.9 * k;
    m[2]!.opacity = 0.7 * k;
  });
  return (
    <group ref={group} visible={false}>
      <sprite material={mats[2]} position={[SUN[0], 30, SUN[2] - 4]} scale={[2200, 420, 1]} />
      <sprite material={mats[1]} position={[SUN[0], SUN[1], SUN[2] - 2]} scale={[520, 520, 1]} />
      <sprite material={mats[0]} position={SUN} scale={[50, 50, 1]} />
    </group>
  );
}

/** The sun's path on the water: a fan of glints from the near bank toward the sun, drawn once and slowly drifting. */
const glitterGeo = (() => {
  const near = 1.5;
  const far = FAR_Z - 1;
  const centre = (z: number) => CAM_X + (z + 1.7) * Math.tan((SUN_BEARING * Math.PI) / 180);
  const g = new THREE.BufferGeometry();
  const wn = 3;
  const wf = 12;
  g.setAttribute('position', new THREE.Float32BufferAttribute([centre(near) - wn, 0, near, centre(near) + wn, 0, near, centre(far) + wf, 0, far, centre(far) - wf, 0, far], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
})();

function glitterMap() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  const rand = rng(12);
  for (let i = 0; i < 700; i++) {
    const gauss = (rand() + rand() + rand() - 1.5) * 0.7; // clustered on the middle
    g.fillStyle = `rgba(255,226,170,${0.25 + rand() * 0.75})`;
    g.fillRect(32 + gauss * 40, rand() * 256, 1 + rand() * 6, 1 + rand());
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function Glitter() {
  const map = useMemo(() => glitterMap(), []);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    [map],
  );
  const mesh = useRef<THREE.Mesh>(null);
  const live = useRef({ map, mat });
  useEffect(() => () => { map?.dispose(); mat.dispose(); }, [map, mat]);
  useFrame(({ clock }, delta) => {
    const k = smoothstep(730, 780, minutesNow(clock.elapsedTime));
    if (mesh.current) mesh.current.visible = k > 0;
    live.current.mat.opacity = 0.85 * k;
    if (live.current.map) live.current.map.offset.y += delta * 0.03;
  });
  return <mesh ref={mesh} geometry={glitterGeo} material={mat} position={[0, WATER_Y + 0.02, 0]} visible={false} />;
}

export function Dawn() {
  return (
    <>
      <Instances geometry={unitBox} material={groundMat} items={bank} />
      <Instances geometry={unitBox} material={bridgeMat} items={bridgeBits} />
      <Instances geometry={barGeo} material={girderMat} items={bridgeGirders} />
      <Instances geometry={unitBox} material={glowWarm} items={[...farLamps, ...bridgeLamps]} />
      <Instances geometry={unitBox} material={postMat} items={farPosts} />
      <mesh geometry={landmarks} material={landmarkMat} />
      <mesh geometry={crownGeo} material={crownMat} />
      <Instances geometry={unitBox} material={fillMat} items={fill} />
      <Instances geometry={unitBox} material={litMat} items={litWindows} />
      <Instances geometry={beaconGeo} material={beaconMat} items={beacons} />
      <Sun />
      <Glitter />
    </>
  );
}

