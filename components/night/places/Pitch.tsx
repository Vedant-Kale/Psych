'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { floodlightsOn } from '@/lib/night/beats';
import { nightProgress } from '../scroll';
import { darkWood, steel } from '../kit';

/** The training pitch at 18:00, in metres: pitch centre at the origin, x across (40) and z along (60). */
type V3 = [number, number, number];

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
function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => THREE.ColorRepresentation) {
  const p = g.attributes.position!;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i))).toArray(out, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}
/** Move a geometry by a matrix, then colour it. */
const part = (g: THREE.BufferGeometry, m: THREE.Matrix4, f: Parameters<typeof paint>[1]) => paint(g.applyMatrix4(m), f);
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: V3 = [1, 1, 1]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s));
const noise = (x: number, y: number, z: number) => 0.5 + 0.5 * Math.sin(x * 61 + Math.sin(z * 47) * 2 + y * 37) * Math.sin(z * 53 - x * 29);
const mix = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));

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

/** The technical-area bench by the east touchline, nearest the tram stop, its long side along z and its front facing east. */
const BENCH: V3 = [15.1, 0, -1.4];
/** Where GreyBox rests the armband: on the front slat, beside the bag. */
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
      lamps[i]!.emissiveIntensity = LAMP_OFF + (LAMP_ON - LAMP_OFF) * st.level[i]!;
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
