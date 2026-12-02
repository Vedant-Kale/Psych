'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CoffeeCup } from '../Objects';
import { darkWood, glowWarm } from '../kit';
import { barGeo, Instances, type Item, minutesNow, rng, smoothstep, unitBox, type V3 } from './shared';

/** The Yarra bank from 05:00 to dawn, in metres: a promenade along x, a stone edge and iron rail at z = 0, the water beyond. */
export const X0 = 188;
export const X1 = 340;
export const WATER_Y = 0.22; // the world's ground is at 0: water is held clear of it so the two never z-fight
export const EDGE_TOP = 0.5;
export const RAIL_TOP = 1.05;
export const RAIL_Z = -0.3;
export const FAR_Z = 44;

/** Where the cup and the armband are set down on the rail at dawn. */
export const RAIL_CUP: V3 = [221.99, RAIL_TOP, RAIL_Z];
export const RAIL_BAND: V3 = [222.16, RAIL_TOP, RAIL_Z];
/** The armband rests on the bench seat at the river. */
export const BENCH: V3 = [208.6, 0.07, -1.15];
export const ARMBAND_ON_BENCH: V3 = [BENCH[0] - 0.45, 0.49, BENCH[2]];

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): Item => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});

/* ------------------------------------ promenade, edge, rail ------------------------------------ */

const PAVE = 0.07;
const ground: Item[] = [
  b(X0, X1, 0, 0.04, -30, -7.6, '#1d2a22'), // park lawn behind the promenade
  b(X0, X1, 0, PAVE, -7.6, -0.5, '#3a3b40'), // promenade
  ...Array.from({ length: 96 }, (_, i) => b(X0 + i * 1.6, X0 + i * 1.6 + 0.03, PAVE, PAVE + 0.004, -7.6, -0.5, '#26272b')), // paving joints
  b(X0, X1, PAVE, PAVE + 0.004, -4.05, -4.0, '#26272b'),
  b(X0, X1, 0, EDGE_TOP, -0.5, 0.1, '#5a5b60'), // the stone edge, a low wall above the water
  b(X0, X1, EDGE_TOP, EDGE_TOP + 0.03, -0.56, 0.16, '#6b6c71'), // coping
];
const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });

const iron = new THREE.MeshStandardMaterial({ color: '#1c2420', roughness: 0.5, metalness: 0.7 });
const posts: Item[] = [];
for (let x = X0 + 1; x < X1; x += 2.4) posts.push({ p: [x, (EDGE_TOP + RAIL_TOP) / 2, RAIL_Z], s: [0.045, RAIL_TOP - EDGE_TOP, 0.045] });
const rails: Item[] = [{ p: [(X0 + X1) / 2, 0.8, RAIL_Z], s: [0.03, X1 - X0, 0.03], q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2) }];
/** A flat timber cap along the top, wide enough to set a cup and an armband down on. */
const caps: Item[] = [b(X0, X1, RAIL_TOP - 0.04, RAIL_TOP, RAIL_Z - 0.12, RAIL_Z + 0.12)];

/* ------------------------------------ bench, lamps, trees ------------------------------------ */

const benches: Item[] = (() => {
  const [x, , z] = BENCH;
  return [
    b(x - 0.9, x + 0.9, 0.44, 0.49, z - 0.22, z + 0.22), // seat
    b(x - 0.9, x + 0.9, 0.55, 0.9, z - 0.27, z - 0.23), // back, toward the path
    b(x - 0.84, x - 0.76, 0.07, 0.44, z - 0.2, z + 0.2), // legs
    b(x + 0.76, x + 0.84, 0.07, 0.44, z - 0.2, z + 0.2),
  ];
})();

const LAMP_X = Array.from({ length: 10 }, (_, i) => 213 + i * 16);
const LAMP_Z = -1.3;
export const RIVER_LAMP: V3 = [LAMP_X[0]!, 3.3, LAMP_Z];
const lampPosts: Item[] = LAMP_X.flatMap((x): Item[] => [
  { p: [x, PAVE + 1.6, LAMP_Z], s: [0.05, 3.2, 0.05] },
  { p: [x, PAVE + 0.2, LAMP_Z], s: [0.12, 0.4, 0.12] },
]);
const lampHeads: Item[] = LAMP_X.map((x) => ({ p: [x, PAVE + 3.35, LAMP_Z], s: [0.26, 0.34, 0.26] }));

const r = rng(91);
const trunks: Item[] = [];
const crowns: Item[] = [];
for (let x = 224; x < X1; x += 15) {
  const h = 3.4 + r() * 0.8;
  const z = -6.6 + (r() - 0.5);
  trunks.push({ p: [x, h / 2, z], s: [0.16, h, 0.16], c: '#2a1f18' });
  const w = 2.4 + r() * 0.8;
  crowns.push({ p: [x, h + 1.2, z], s: [w, w * 0.8, w], c: ['#1c2e20', '#243824', '#18281b'][Math.floor(r() * 3)] });
  crowns.push({ p: [x + (r() - 0.5) * 1.6, h + 0.5, z + (r() - 0.5) * 1.6], s: [w * 0.7, w * 0.6, w * 0.7], c: '#1f3222' });
}
const crownGeo = new THREE.IcosahedronGeometry(1, 1);
const leaves = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });

/* ------------------------------------ the water ------------------------------------ */

/** A seamless ripple normal map: a few sine fields crossing, shaded once into a 128 px canvas. */
function rippleMap() {
  if (typeof document === 'undefined') return null;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  const T = (Math.PI * 2) / N;
  const h = (x: number, y: number) => Math.sin(3 * T * x + 1.3 * Math.sin(2 * T * y)) * 0.5 + Math.sin(5 * T * y + 2 * Math.sin(3 * T * x)) * 0.35 + Math.sin(7 * T * x + 4 * T * y) * 0.2 + Math.sin(9 * T * x - 6 * T * y + 1) * 0.15;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const nx = (h(x - 1, y) - h(x + 1, y)) * 1.1;
      const ny = (h(x, y - 1) - h(x, y + 1)) * 1.1;
      const k = 1 / Math.hypot(nx, ny, 1);
      const i = (y * N + x) * 4;
      img.data[i] = (nx * k * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * k * 0.5 + 0.5) * 255;
      img.data[i + 2] = (k * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set((X1 - X0) / 16, FAR_Z / 6);
  return t;
}
const waterGeo = new THREE.PlaneGeometry(X1 - X0, FAR_Z).rotateX(-Math.PI / 2);

const NIGHT_WATER = new THREE.Color('#1a2d38');
const DAWN_WATER = new THREE.Color('#7a5f52');
const NIGHT_GLOW = new THREE.Color('#0f1c25');
const DAWN_GLOW = new THREE.Color('#4a2c18');

function Water() {
  const map = useMemo(() => rippleMap(), []);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: NIGHT_WATER, emissive: NIGHT_GLOW, roughness: 0.32, metalness: 0, normalMap: map, normalScale: new THREE.Vector2(0.2, 0.2) }),
    [map],
  );
  const live = useRef({ map, mat }); // per-frame writes go through a ref, not the memoised value
  useEffect(() => () => { map?.dispose(); mat.dispose(); }, [map, mat]);
  // Only the texture offset moves (and two colours warm toward sunrise): no allocation, no new uniforms.
  useFrame(({ clock }, delta) => {
    const { map: tex, mat: m } = live.current;
    if (tex) {
      tex.offset.x += delta * 0.004;
      tex.offset.y += delta * 0.0025;
    }
    const k = smoothstep(690, 780, minutesNow(clock.elapsedTime));
    m.color.copy(NIGHT_WATER).lerp(DAWN_WATER, k);
    m.emissive.copy(NIGHT_GLOW).lerp(DAWN_GLOW, k);
  });
  return <mesh geometry={waterGeo} material={mat} position={[(X0 + X1) / 2, WATER_Y, FAR_Z / 2]} />;
}

/* ------------------------------------ the cup in his hand ------------------------------------ */

/** Where the cup sits in the camera's own frame: low, a little right, close, as if held. */
const HAND = new THREE.Vector3(0.12, -0.3, -0.9);
const hand = new THREE.Vector3();

/** The coffee goes with him from 04:30, and is set down on the rail as the dawn comes. */
function HeldCup() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ camera, clock }) => {
    const grp = g.current;
    if (!grp) return;
    const m = minutesNow(clock.elapsedTime);
    grp.visible = m >= 630;
    if (!grp.visible) return;
    hand.copy(HAND).applyQuaternion(camera.quaternion).add(camera.position);
    const w = smoothstep(735, 778, m);
    grp.position.set(hand.x + (RAIL_CUP[0] - hand.x) * w, hand.y + (RAIL_CUP[1] - hand.y) * w, hand.z + (RAIL_CUP[2] - hand.z) * w);
  });
  return (
    <group ref={g} visible={false}>
      <CoffeeCup steam position={[0, 0, 0]} />
    </group>
  );
}

export function River() {
  return (
    <>
      <Instances geometry={unitBox} material={groundMat} items={ground} />
      <Instances geometry={unitBox} material={iron} items={posts} />
      <Instances geometry={barGeo} material={iron} items={rails} />
      <Instances geometry={unitBox} material={darkWood} items={caps} />
      <Instances geometry={unitBox} material={darkWood} items={benches} />
      <Instances geometry={unitBox} material={iron} items={lampPosts} />
      <Instances geometry={unitBox} material={glowWarm} items={lampHeads} />
      <Instances geometry={barGeo} material={leaves} items={trunks} />
      <Instances geometry={crownGeo} material={leaves} items={crowns} />
      <Water />
      <HeldCup />
    </>
  );
}
