'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { floodlightsOn } from '@/lib/night/beats';
import { nightProgress } from '../scroll';
import { darkWood, steel } from '../kit';
import { at, barGeo, Instances, type Item, KitBag, mix, noise, part, seg, strandGeo, unitBox, type V3 } from './shared';

/** The training pitch at 18:00, in metres: pitch centre at the origin, x across (40) and z along (60). */

/* ------------------------------------ muddy boots ------------------------------------ */

/** One boot, toe along +x, studs down to y = 0. Mud climbs from the sole. */
function boot() {
  const upper = (x: number, y: number, z: number) => mix('#2a2d36', '#6b5230', (0.07 - y) * 9 * (0.4 + noise(x, y, z)) + Math.max(0, noise(z, x, y) - 0.78) * 2);
  const parts = [
    part(new THREE.BoxGeometry(0.3, 0.025, 0.105), at(0, 0.0285, 0), () => '#101012'),
    part(new THREE.SphereGeometry(1, 16, 10), at(0.02, 0.07, 0, 0, 0, 0, [0.15, 0.052, 0.05]), upper),
    part(new THREE.CylinderGeometry(0.047, 0.052, 0.13, 12), at(-0.075, 0.115, 0, 0, 0, 0.12), upper),
    part(new THREE.BoxGeometry(0.1, 0.006, 0.04), at(0.05, 0.112, 0, 0, 0, -0.38), () => '#b9b8ac'),
    ...([[-0.105, 0.03], [-0.105, -0.03], [0.07, 0.034], [0.07, -0.034], [0.115, 0.03], [0.115, -0.03]] as const).map(([x, z]) =>
      part(new THREE.CylinderGeometry(0.007, 0.011, 0.016, 6), at(x, 0.008, z), () => '#3b2d1e'),
    ),
  ];
  return mergeGeometries(parts)!;
}
const bootsGeo = (() => {
  // One stands; the other has tipped over on its side so its muddy studs face out.
  const a = boot().applyMatrix4(at(0.0, 0, 0.0, 0, 0.5, 0));
  const b = boot().applyMatrix4(at(0.34, 0.0525, -0.12, -Math.PI / 2, 2.55, 0));
  return mergeGeometries([a, b])!;
})();
const bootMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true });

export const MuddyBoots = ({ position }: { position: V3 }) => <mesh geometry={bootsGeo} material={bootMat} position={position} />;

/* ------------------------------------ the field ------------------------------------ */

const W = 40;
const L = 60;
const PX = 25.6; // canvas pixels per metre

/** Mown stripes, worn goalmouths and white markings, drawn once on a 1024 x 1536 canvas. */
function pitchTexture(maxAniso: number) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = W * PX;
  c.height = L * PX;
  const g = c.getContext('2d')!;
  const band = 5 * PX;
  for (let i = 0; i * band < c.height; i++) {
    g.fillStyle = i % 2 ? '#2c6133' : '#255a2c';
    g.fillRect(0, i * band, c.width, band);
  }
  let s = 11;
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < 30000; i++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(190,230,150,0.06)';
    g.fillRect(rand() * c.width, rand() * c.height, 1 + rand() * 2, 2 + rand() * 4);
  }
  for (const y of [5, c.height - 5, c.height / 2]) {
    const r = g.createRadialGradient(c.width / 2, y, 4, c.width / 2, y, 5.5 * PX);
    r.addColorStop(0, 'rgba(96,74,44,0.5)');
    r.addColorStop(1, 'rgba(96,74,44,0)');
    g.fillStyle = r;
    g.fillRect(0, y - 6 * PX, c.width, 12 * PX);
  }
  g.strokeStyle = 'rgba(214,218,206,0.8)';
  g.lineWidth = 3.2;
  const cx = c.width / 2;
  const cy = c.height / 2;
  g.strokeRect(2, 2, c.width - 4, c.height - 4);
  g.beginPath();
  g.moveTo(0, cy);
  g.lineTo(c.width, cy);
  g.moveTo(cx + 6 * PX, cy);
  g.arc(cx, cy, 6 * PX, 0, 2 * Math.PI);
  g.stroke();
  g.fillStyle = g.strokeStyle;
  g.beginPath();
  g.arc(cx, cy, 5, 0, 2 * Math.PI);
  g.fill();
  for (const end of [1, -1]) {
    const y0 = end === 1 ? 0 : c.height; // canvas edge this goal sits on
    const d = (m: number) => y0 + end * m * PX;
    g.strokeRect(cx - 11 * PX, Math.min(y0, d(10)), 22 * PX, 10 * PX);
    g.strokeRect(cx - 5 * PX, Math.min(y0, d(4)), 10 * PX, 4 * PX);
    g.beginPath();
    g.arc(cx, d(7), 5, 0, 2 * Math.PI);
    g.fill();
    g.beginPath();
    const a = Math.PI / 6;
    if (end === 1) g.arc(cx, d(7), 6 * PX, a, Math.PI - a);
    else g.arc(cx, d(7), 6 * PX, Math.PI + a, 2 * Math.PI - a);
    g.stroke();
  }
  for (const [x, y, a] of [[0, 0, 0], [c.width, 0, 0.5], [c.width, c.height, 1], [0, c.height, 1.5]] as const) {
    g.beginPath();
    g.arc(x, y, PX, a * Math.PI, (a + 0.5) * Math.PI);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

/* ------------------------------------ goals and nets ------------------------------------ */

const white = new THREE.MeshStandardMaterial({ color: '#e7e7e0', roughness: 0.45 });
const netMat = new THREE.MeshStandardMaterial({ color: '#d6d9d2', roughness: 1, transparent: true, opacity: 0.7, depthWrite: false });
const HW = 3.66; // half goal width
const DEPTH = 1.6;
const BAR = 2.44; // crossbar
const BACK = 1.9; // height of the back of the net

const frame: Item[] = [];
const net: Item[] = [];
for (const sgn of [-1, 1]) {
  const z0 = sgn * (L / 2);
  const zb = z0 + sgn * DEPTH;
  for (const x of [-HW, HW]) {
    frame.push(seg([x, 0, z0], [x, BAR, z0], 0.06), seg([x, 0, zb], [x, BACK, zb], 0.04), seg([x, BAR, z0], [x, BACK, zb], 0.04), seg([x, 0.03, z0], [x, 0.03, zb], 0.04));
  }
  frame.push(seg([-HW, BAR, z0], [HW, BAR, z0], 0.06), seg([-HW, BACK, zb], [HW, BACK, zb], 0.04), seg([-HW, 0.03, zb], [HW, 0.03, zb], 0.04));
  const r = 0.009;
  for (let x = -HW; x <= HW + 1e-6; x += 0.24) net.push(seg([x, 0, zb], [x, BACK, zb], r), seg([x, BAR, z0], [x, BACK, zb], r));
  for (let y = 0.2; y <= BACK; y += 0.24) net.push(seg([-HW, y, zb], [HW, y, zb], r));
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    const y = BAR - (BAR - BACK) * t;
    const z = z0 + sgn * DEPTH * t;
    net.push(seg([-HW, y, z], [HW, y, z], r), seg([-HW, 0, z], [-HW, y, z], r), seg([HW, 0, z], [HW, y, z], r));
  }
  for (let y = 0.3; y <= BACK; y += 0.3) net.push(seg([-HW, y, z0], [-HW, y, zb], r), seg([HW, y, z0], [HW, y, zb], r));
}

/* ------------------------------------ floodlight towers ------------------------------------ */

/** Switch-off order: the last in the list is the first dark. */
const TOWERS: [number, number][] = [[22.5, -28], [22.5, 28], [-22.5, 28], [-22.5, -28]];
const POLE_H = 10.4;
const towerMat = new THREE.MeshStandardMaterial({ color: '#34373c', roughness: 0.5, metalness: 0.8 });
const poles = TOWERS.map(([x, z]) => seg([x, 0, z], [x, POLE_H, z], 0.13));
const heads: Item[] = [];
const lampItems: Item[][] = TOWERS.map(([x, z]) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, Math.atan2(-x, -z), 0, 'YXZ'));
  const centre = new THREE.Vector3(x, POLE_H + 0.45, z);
  heads.push({ p: [centre.x, centre.y, centre.z], s: [2.5, 1.45, 0.3], q });
  const out: Item[] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      const o = new THREE.Vector3(-0.9 + i * 0.6, -0.45 + j * 0.45, 0.17).applyQuaternion(q).add(centre);
      out.push({ p: [o.x, o.y, o.z], s: [0.5, 0.34, 0.06], q });
    }
  }
  return out;
});

/* ------------------------------------ the team bench ------------------------------------ */

/** The technical-area bench just inside the east touchline, nearest the tram stop, its long side along z and its front facing east. */
const BENCH: V3 = [15.1, 0, -1.4];
/** Where World3D rests the armband: on the front slat, beside the bag. */
export const ARMBAND_SPOT: V3 = [15.2, 0.45, -1.15];
const BENCH_TOP = 0.45;
const slats: Item[] = [[0, 0.1], [0, -0.1]].map(([x, z]) => ({ p: [x!, BENCH_TOP - 0.02, z!], s: [3.0, 0.04, 0.17] }));
const benchFrame: Item[] = [-1.05, 1.05].flatMap((x) => [
  { p: [x, 0.2, 0.14], s: [0.05, 0.4, 0.05] } as Item,
  { p: [x, 0.2, -0.14], s: [0.05, 0.4, 0.05] } as Item,
  { p: [x, 0.38, 0], s: [0.05, 0.04, 0.34] } as Item,
]);

const LAMP_ON = 3.4;
const LAMP_OFF = 0.04;
const LIGHT = 400;

export function Pitch() {
  const gl = useThree((s) => s.gl);
  const light = useRef<THREE.PointLight>(null);
  const state = useRef({ level: [1, 1, 1, 1], started: false });
  const { grass, lamps, tex } = useMemo(() => {
    const t = pitchTexture(Math.min(8, gl.capabilities.getMaxAnisotropy()));
    return {
      tex: t,
      grass: new THREE.MeshStandardMaterial({ color: t ? '#ffffff' : '#336c37', map: t, roughness: 1 }),
      lamps: TOWERS.map(() => new THREE.MeshStandardMaterial({ color: '#222222', emissive: '#fff1d2', emissiveIntensity: LAMP_ON })),
    };
  }, [gl]);
  const live = useRef(lamps); // per-frame writes go through a ref, not the memoised value
  useEffect(
    () => () => {
      tex?.dispose();
      grass.dispose();
      lamps.forEach((m) => m.dispose());
    },
    [tex, grass, lamps],
  );

  useFrame((_, delta) => {
    const raw = nightProgress();
    const on = floodlightsOn(Number.isFinite(raw) ? raw! : 0);
    const st = state.current;
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const goal = i < on ? 1 : 0;
      st.level[i] = st.started ? THREE.MathUtils.damp(st.level[i]!, goal, 5, Math.min(delta, 0.05)) : goal;
      live.current[i]!.emissiveIntensity = LAMP_OFF + (LAMP_ON - LAMP_OFF) * st.level[i]!;
      sum += st.level[i]!;
    }
    st.started = true;
    if (light.current) light.current.intensity = (LIGHT * sum) / 4;
  });

  return (
    <>
      {/* The paved surround, then the grass a little above it. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[W + 24, L + 24]} />
        <meshStandardMaterial color="#26282b" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} material={grass}>
        <planeGeometry args={[W, L]} />
      </mesh>
      <Instances geometry={barGeo} material={white} items={frame} />
      <Instances geometry={strandGeo} material={netMat} items={net} />
      <Instances geometry={barGeo} material={towerMat} items={poles} />
      <Instances geometry={unitBox} material={towerMat} items={heads} />
      {lampItems.map((items, i) => <Instances key={i} geometry={unitBox} material={lamps[i]!} items={items} />)}
      <pointLight ref={light} position={[0, 14, 0]} color="#fff1d8" intensity={LIGHT} distance={80} decay={2} />
      <group position={BENCH} rotation={[0, Math.PI / 2, 0]}>
        <Instances geometry={unitBox} material={darkWood} items={slats} />
        <Instances geometry={unitBox} material={steel} items={benchFrame} />
        <KitBag position={[0.85, BENCH_TOP, 0]} rotation={[0, 0.25, 0]} />
        <MuddyBoots position={[0.3, 0, 0.8]} />
      </group>
    </>
  );
}
