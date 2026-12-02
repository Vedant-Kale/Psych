'use client';

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Apron, BottleOpener } from '../Objects';
import { brass, darkWood, glass, glowWarm, wood } from '../kit';
import { at, barGeo, Instances, type Item, paint, rng, seg, unitBox, type V3 } from './shared';

/** The hotel bar at 21:00, in metres. The back wall is at BACK, the counter runs along x, guests stand on the +z side. No names, no signs. */
const X0 = 83;
const X1 = 101.5;
const COUNTER_END = 100;
const STOOLS = [86.4, 87.6, 88.8, 94, 95.2, 97, 98.2];
const BACK = -37;
const FRONT = -27;
const H = 3.5;
const CZ = -33.9; // counter centre line
const TOP = 1.06; // counter top surface
const BB0 = 85.2; // the back bar's span
const BB1 = 92.6;
/** The apron's hook on the back wall (the top of its neck strap). */
export const HOOK: V3 = [93.25, 2.0, BACK];
const JARS: V3[] = [[95.6, TOP, CZ + 0.02], [97.8, TOP, CZ - 0.05]]; // candle jars, lit
const SCONCES = [84.1, 93.25, 95.4, 99.4]; // wall lights; the one at 93.25 sits over the apron // wall lights
const SHELF_Y = [1.05, 1.465, 1.915, 2.365]; // where each row of bottles stands

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): Item => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});

/* ------------------------------------ the room ------------------------------------ */

const rand = rng(21);
const planks: Item[] = [
  b(X0 - 0.2, X1 + 0.2, 0.002, 0.012, BACK - 0.2, FRONT + 0.2, '#150d08'),
  ...Array.from({ length: 20 }, (_, i) => b(X0, X1, 0.012, 0.03, BACK + i * 0.5 + 0.006, BACK + (i + 1) * 0.5 - 0.006, ['#4a2e1a', '#3f2616', '#52331e', '#47301c'][Math.floor(rand() * 4)])),
];
// Plaster above, panelling below. West and east have wide doorways the camera walks through, and the front is glazed.
const walls: Item[] = [
  b(X0 - 0.2, X1 + 0.2, 0, H, BACK - 0.2, BACK, '#6f4c36'), // back
  b(X0 - 0.2, X1 + 0.2, 0, 1.0, BACK, BACK + 0.04, '#3d2515'), // back panelling
  b(X0 - 0.2, X0, 0, H, BACK - 0.2, -33.2, '#6f4c36'), // west stub
  b(X0 - 0.2, X0, 2.7, H, -33.2, FRONT, '#6f4c36'), // west lintel
  b(X1, X1 + 0.2, 0, H, BACK - 0.2, -35.2, '#6f4c36'), // east
  b(X1, X1 + 0.2, 0, H, -30.4, FRONT, '#6f4c36'),
  b(X1, X1 + 0.2, 2.6, H, -35.2, -30.4, '#6f4c36'),
  b(X0 - 0.2, X1 + 0.2, H, H + 0.2, BACK - 0.2, FRONT + 0.2, '#2a1b14'), // ceiling and roof
  b(X0 - 0.2, X1 + 0.2, 0, 0.9, FRONT, FRONT + 0.2, '#3d2515'), // sill under the front glazing
  b(X0 - 0.2, X1 + 0.2, 2.9, H, FRONT, FRONT + 0.2, '#6f4c36'),
  ...Array.from({ length: 10 }, (_, i) => b(X0 - 0.2 + i * 1.95, X0 - 0.2 + i * 1.95 + 0.1, 0.9, 2.9, FRONT, FRONT + 0.1, '#2a1a10')),
  b(X0 - 0.2, X0 + 0.1, 0, H, FRONT, FRONT + 0.2, '#2a1a10'), // corner posts
  b(X1 - 0.1, X1 + 0.2, 0, H, FRONT, FRONT + 0.2, '#2a1a10'),
];
const panes: Item[] = Array.from({ length: 9 }, (_, i) => b(X0 - 0.1 + i * 1.95 + 0.1, X0 - 0.1 + (i + 1) * 1.95 + 0.0, 0.9, 2.9, FRONT + 0.05, FRONT + 0.07));
const wallMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
const plankMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.05 });

/* ------------------------------------ counter, back bar, stools ------------------------------------ */

const counterTopMat = new THREE.MeshStandardMaterial({ color: '#3a2012', roughness: 0.28, metalness: 0.1, envMapIntensity: 0.4 });
const counterTop: Item[] = [
  b(84.6, COUNTER_END, TOP - 0.06, TOP, CZ - 0.4, CZ + 0.4),
  b(BB0 - 0.1, BB1 + 0.1, 1.0, 1.05, BACK, BACK + 0.55), // back bar top
];
const dark: Item[] = [
  b(84.7, COUNTER_END - 0.1, 0.1, TOP - 0.06, CZ - 0.3, CZ + 0.25), // counter body
  b(84.7, COUNTER_END - 0.1, 0, 0.1, CZ - 0.3, CZ + 0.3), // kick
  b(BB0, BB1, 0, 1.0, BACK, BACK + 0.5), // back bar cabinet
  b(BB0 - 0.1, BB0 - 0.04, 1.05, 2.8, BACK, BACK + 0.3), // shelf uprights
  b(BB1 + 0.04, BB1 + 0.1, 1.05, 2.8, BACK, BACK + 0.3),
  b(BB0 - 0.1, BB1 + 0.1, 2.74, 2.84, BACK, BACK + 0.34), // header
];
const slats: Item[] = [
  ...Array.from({ length: 51 }, (_, i) => b(84.8 + i * 0.3, 84.8 + i * 0.3 + 0.2, 0.2, 0.94, CZ + 0.25, CZ + 0.27)),
  ...Array.from({ length: 24 }, (_, i) => b(BB0 + 0.05 + i * 0.3, BB0 + 0.05 + i * 0.3 + 0.2, 0.12, 0.92, BACK + 0.5, BACK + 0.52)),
];
const slatMat = new THREE.MeshStandardMaterial({ color: '#4a2c17', roughness: 0.45 });
const oak: Item[] = [
  ...[1.43, 1.88, 2.33].map((y) => b(BB0 - 0.04, BB1 + 0.04, y, y + 0.03, BACK, BACK + 0.28)), // shelf boards
  b(X0, X1, 1.0, 1.05, BACK, BACK + 0.05), // chair rail
];
// Two framed prints and two wall lights beside the hook board: brass frames, a dark mat, a band of colour.
const prints: Item[] = [
  b(HOOK[0] - 0.36, HOOK[0] + 0.36, 1.1, 2.18, BACK, BACK + 0.014, '#d9bd90'), // a pale board for the apron to hang against
  b(HOOK[0] - 0.39, HOOK[0] + 0.39, 1.08, 2.2, BACK, BACK + 0.008, '#a88433'), // its brass edge
  ...[[94.75, 1.9, 0.5, 0.7], [95.65, 1.75, 0.45, 0.6], [97.4, 1.85, 0.8, 0.55], [98.5, 1.8, 0.4, 0.65]].flatMap(([x, y, w, h]): Item[] => [
  b(x! - w! / 2, x! + w! / 2, y! - h! / 2, y! + h! / 2, BACK, BACK + 0.03, '#a88433'),
  b(x! - w! / 2 + 0.03, x! + w! / 2 - 0.03, y! - h! / 2 + 0.03, y! + h! / 2 - 0.03, BACK, BACK + 0.04, '#17120e'),
  b(x! - w! / 2 + 0.08, x! + w! / 2 - 0.08, y! - 0.03, y! + h! / 4, BACK, BACK + 0.045, y! > 1.8 ? '#7a2f24' : '#2d4a3a'),
])];
const printMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 });
const brassBoxes: Item[] = [
  b(84.6, COUNTER_END, TOP, TOP + 0.003, CZ + 0.355, CZ + 0.385), // brass inlay along the guests' edge
  ...[1.43, 1.88, 2.33].map((y) => b(BB0 - 0.04, BB1 + 0.04, y + 0.002, y + 0.032, BACK + 0.28, BACK + 0.292)), // brass lip on each shelf
  b(HOOK[0] - 0.05, HOOK[0] + 0.05, HOOK[1] - 0.09, HOOK[1] + 0.09, BACK + 0.005, BACK + 0.02), // the hook's plate
];
const brassBars: Item[] = [
  seg([84.8, 0.3, CZ + 0.55], [COUNTER_END - 0.2, 0.3, CZ + 0.55], 0.025), // foot rail
  ...[85, 87.5, 90, 92.5, 95, 97.5, 99.8].flatMap((x): Item[] => [seg([x, 0, CZ + 0.55], [x, 0.3, CZ + 0.55], 0.015), seg([x, 0.3, CZ + 0.55], [x, 0.3, CZ + 0.27], 0.012)]),
  ...[BB0 - 0.07, BB1 + 0.07].map((x) => seg([x, 1.05, BACK + 0.33], [x, 2.74, BACK + 0.33], 0.008)),
  // pendant cords and caps
  ...[88.6, 91.8].flatMap((x): Item[] => [seg([x, H, -35], [x, 2.55, -35], 0.006), seg([x, 2.57, -35], [x, 2.62, -35], 0.03)]),
  // stools: pole and base
  ...STOOLS.flatMap((x): Item[] => [seg([x, 0.03, CZ + 0.95], [x, 0.7, CZ + 0.95], 0.02), { p: [x, 0.015, CZ + 0.95], s: [0.22, 0.03, 0.22] }]),
  ...SCONCES.map((x) => seg([x, 2.4, BACK + 0.12], [x, 2.65, BACK + 0.12], 0.05)), // wall-light shades
  // the apron's hook
  seg([HOOK[0], HOOK[1] - 0.013, BACK + 0.02], [HOOK[0], HOOK[1] - 0.013, BACK + 0.14], 0.009),
  seg([HOOK[0], HOOK[1] - 0.013, BACK + 0.14], [HOOK[0], HOOK[1] + 0.02, BACK + 0.15], 0.009),
];
const seats: Item[] = STOOLS.map((x) => ({ p: [x, 0.74, CZ + 0.95], s: [0.18, 0.07, 0.18] }));
const seatGeo = new THREE.CylinderGeometry(1, 1, 1, 18);
const seatMat = new THREE.MeshStandardMaterial({ color: '#5a2420', roughness: 0.5 });
const glowPanelMat = new THREE.MeshStandardMaterial({ color: '#2a1608', emissive: '#ff9a40', emissiveIntensity: 0.9, roughness: 1 });
const glowPanel: Item[] = [b(BB0, BB1, 1.05, 2.74, BACK + 0.005, BACK + 0.02)];

/* ------------------------------------ bottles ------------------------------------ */

const lathe = (profile: [number, number][], segments = 10) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
const SHAPES = [
  { geo: lathe([[0, 0], [0.032, 0], [0.034, 0.01], [0.034, 0.17], [0.03, 0.2], [0.014, 0.24], [0.012, 0.3], [0.015, 0.305], [0, 0.305]]), r: 0.034, label: [0.05, 0.13] }, // wine
  { geo: lathe([[0, 0], [0.042, 0], [0.045, 0.012], [0.045, 0.14], [0.04, 0.165], [0.02, 0.185], [0.016, 0.24], [0.019, 0.246], [0, 0.246]]), r: 0.045, label: [0.04, 0.11] }, // squat spirit
  { geo: lathe([[0, 0], [0.026, 0], [0.028, 0.01], [0.028, 0.19], [0.02, 0.23], [0.011, 0.255], [0.011, 0.3], [0.014, 0.305], [0, 0.305]]), r: 0.028, label: [0.06, 0.15] }, // slim liqueur
];
const GLASS_TINTS = ['#b8660f', '#b8660f', '#c47412', '#2e6a3f', '#2a5c38', '#d4e2e8'];
const LABELS = ['#d8c9a3', '#16110d', '#8f2f2a', '#c8a24a', '#2d4a3a', '#e8e0cc'];
const bottles = SHAPES.map(() => [] as Item[]);
const labels: Item[] = [];
{
  const r = rng(5);
  for (const y of SHELF_Y) {
    for (let x = BB0 + 0.12; x < BB1 - 0.08; x += 0.23) {
      if (r() < 0.06) continue; // a gap where one has been taken down
      const k = Math.min(2, Math.floor(r() * 3));
      const s = SHAPES[k]!;
      const sy = 0.92 + r() * 0.16;
      const p: V3 = [x + (r() - 0.5) * 0.03, y, BACK + 0.14 + (r() - 0.5) * 0.04];
      bottles[k]!.push({ p, s: [1, sy, 1], c: GLASS_TINTS[Math.floor(r() * GLASS_TINTS.length)] });
      labels.push({ p: [p[0], y + ((s.label[0]! + s.label[1]!) / 2) * sy, p[2]], s: [s.r * 1.02, (s.label[1]! - s.label[0]!) * sy, s.r * 1.02], c: LABELS[Math.floor(r() * LABELS.length)] });
    }
  }
}
const bottleMat = glass.clone();
bottleMat.color.set('#ffffff');
bottleMat.opacity = 0.78;
bottleMat.roughness = 0.08;
const labelGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
const labelMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide });

/* ------------------------------------ lamps ------------------------------------ */

const domeGeo = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const domeMat = brass.clone();
domeMat.side = THREE.DoubleSide;
const bulbGeo = new THREE.SphereGeometry(1, 12, 8);
const bulbMat = glowWarm.clone();
bulbMat.emissiveIntensity = 6;
const lamps = [88.6, 91.8];
const domes: Item[] = lamps.map((x) => ({ p: [x, 2.28, -35], s: [0.2, 0.24, 0.2] }));
const bulbs: Item[] = [...lamps.map((x): Item => ({ p: [x, 2.3, -35], s: [0.06, 0.06, 0.06] })), ...SCONCES.map((x): Item => ({ p: [x, 2.55, BACK + 0.12], s: [0.045, 0.06, 0.045] })), ...JARS.map((p): Item => ({ p: [p[0], p[1] + 0.03, p[2]], s: [0.012, 0.022, 0.012] }))];

/* ------------------------------------ glasses ------------------------------------ */

const coupe = lathe([[0, 0], [0.04, 0], [0.04, 0.004], [0.006, 0.01], [0.004, 0.09], [0.012, 0.1], [0.05, 0.135], [0.054, 0.15], [0.052, 0.15], [0.048, 0.14], [0.012, 0.108], [0, 0.104]], 28);
const rocks = lathe([[0, 0], [0.034, 0], [0.036, 0.004], [0.04, 0.085], [0.0385, 0.085], [0.0345, 0.016], [0, 0.014]], 28);
const GLASS_AT = { coupe: [92.35, TOP, CZ - 0.04] as V3, rocks: [92.62, TOP, CZ + 0.1] as V3 };
const jar = lathe([[0, 0], [0.04, 0], [0.042, 0.003], [0.042, 0.07], [0.04, 0.07], [0.0395, 0.006], [0, 0.005]], 28);
const glassesGeo = mergeGeometries([
  coupe.clone().applyMatrix4(at(...GLASS_AT.coupe)),
  rocks.clone().applyMatrix4(at(...GLASS_AT.rocks)),
  coupe.clone().applyMatrix4(at(94.9, TOP, CZ + 0.05)),
  coupe.clone().applyMatrix4(at(95.15, TOP, CZ - 0.12)),
  rocks.clone().applyMatrix4(at(96.7, TOP, CZ + 0.08)),
  rocks.clone().applyMatrix4(at(96.95, TOP, CZ - 0.1)),
  ...JARS.map((p) => jar.clone().applyMatrix4(at(...p))),
])!;
const drinks = mergeGeometries([
  paint(lathe([[0, 0.106], [0.044, 0.12], [0.0, 0.12]]).applyMatrix4(at(...GLASS_AT.coupe)), () => '#e0b860'),
  paint(lathe([[0, 0.02], [0.0345, 0.02], [0.0365, 0.055], [0, 0.055]]).applyMatrix4(at(...GLASS_AT.rocks)), () => '#a8641c'),
])!;
const drinkMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, vertexColors: true, side: THREE.DoubleSide });
const hero = { opener: [91.85, TOP, CZ + 0.02] as V3 };

/* ------------------------------------ the apron on its hook ------------------------------------ */

/** Where the armband sits tucked into the apron's pocket: leaning back into it, about half above the pocket's edge. */
export const ARMBAND_IN_POCKET = { position: [HOOK[0] + 0.01, HOOK[1] - 0.56, BACK + 0.108] as V3, rotation: [0.55, 0, 0.12] as V3, scale: [1, 1, 1] as V3 };

export function Bar() {
  return (
    <>
      <Instances geometry={unitBox} material={plankMat} items={planks} />
      <Instances geometry={unitBox} material={wallMat} items={walls} />
      <Instances geometry={unitBox} material={glass} items={panes} />
      <Instances geometry={unitBox} material={counterTopMat} items={counterTop} />
      <Instances geometry={unitBox} material={darkWood} items={dark} />
      <Instances geometry={unitBox} material={slatMat} items={slats} />
      <Instances geometry={unitBox} material={wood} items={oak} />
      <Instances geometry={unitBox} material={printMat} items={prints} />
      <Instances geometry={barGeo} material={brass} items={brassBars} />
      <Instances geometry={unitBox} material={brass} items={brassBoxes} />
      <Instances geometry={unitBox} material={glowPanelMat} items={glowPanel} />
      {SHAPES.map((s, k) => (
        <Instances key={k} geometry={s.geo} material={bottleMat} items={bottles[k]!} />
      ))}
      <Instances geometry={labelGeo} material={labelMat} items={labels} />
      <Instances geometry={domeGeo} material={domeMat} items={domes} />
      <Instances geometry={bulbGeo} material={bulbMat} items={bulbs} />
      <Instances geometry={seatGeo} material={seatMat} items={seats} />
      <mesh geometry={glassesGeo} material={glass} />
      <mesh geometry={drinks} material={drinkMat} />
      <BottleOpener position={hero.opener} rotation={[0, 0.4, 0]} />
      <Apron position={[HOOK[0], HOOK[1], BACK + 0.1]} />
      {/* One light for the room. It stays on: a light that comes and goes would recompile every material. */}
      <pointLight position={[92.6, 2.2, -35]} color="#ffc27a" intensity={18} distance={10} decay={2} />
    </>
  );
}
