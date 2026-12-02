'use client';

import * as THREE from 'three';
import { Apron } from '../Objects';
import { brass, glowWarm } from '../kit';
import { barGeo, Instances, type Item, KitBag, rng, seg, unitBox, type V3 } from './shared';

/** The walk home at 23:30, in metres: a street of terraces running along x, the road at z = -32, pavements either side. */
const X0 = 101.7; // the road starts at the bar's east wall
const X1 = 158;
const N_FACE = -41.5; // north terraces face +z from here
const S_FACE = -23; // south terraces face -z from here
const ROAD_N = -39;
const ROAD_S = -25.5;
const PAVE = 0.12;
const ROW_X = 111;
const BAY = 5.5;
const HOUSES = 7;

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): Item => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});

/* ------------------------------------ road, pavements, kerbs ------------------------------------ */

const ground: Item[] = [
  b(X0, X1, 0, 0.02, ROAD_N, ROAD_S, '#1d1e22'), // asphalt
  ...Array.from({ length: 14 }, (_, i) => b(X0 + 6 + i * 4.2, X0 + 8.4 + i * 4.2, 0.02, 0.023, -32.1, -31.95, '#8a8466')), // centre dashes
  b(ROW_X - 2, X1, 0, PAVE, N_FACE, ROAD_N, '#3a3a3e'), // north pavement
  b(ROW_X - 2, X1, 0, PAVE, ROAD_S, S_FACE, '#3a3a3e'), // south pavement
  b(ROW_X - 2, X1, 0, PAVE + 0.012, ROAD_N - 0.18, ROAD_N, '#6c6c70'), // kerbs
  b(ROW_X - 2, X1, 0, PAVE + 0.012, ROAD_S, ROAD_S + 0.18, '#6c6c70'),
  ...Array.from({ length: 36 }, (_, i) => b(ROW_X - 2 + i * 1.3, ROW_X - 2 + i * 1.3 + 0.02, PAVE, PAVE + 0.004, N_FACE, ROAD_N, '#2b2b2f')), // paving joints, north
  ...Array.from({ length: 36 }, (_, i) => b(ROW_X - 2 + i * 1.3, ROW_X - 2 + i * 1.3 + 0.02, PAVE, PAVE + 0.004, ROAD_S, S_FACE, '#2b2b2f')),
];
const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });

/* ------------------------------------ the terraces ------------------------------------ */

const bodies: Item[] = [];
const trim: Item[] = [];
const doors: Item[] = [];
const awnings: Item[] = [];
const steps: Item[] = [];
const litWindows: Item[] = [];
const darkWindows: Item[] = [];
const knobs: Item[] = [];

const BRICK = ['#7a3b2c', '#8a5a3c', '#5e3a30', '#6e6a62', '#8b7355', '#6a3228'];
const DOOR = ['#1f3a2c', '#5a1f22', '#1a2a46', '#2a2a2e', '#4a3418'];
const AWN = ['#7a1f24', '#1f4a38', '#1e3258', '#8a6a24'];
const LIGHT = ['#ffd9a0', '#ffd9a0', '#ffc070', '#ffe2b8', '#9fc8ff'];
const r = rng(23);
const tilt = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);

/** One terrace row. `dir` is +1 for the north row (faces +z) and -1 for the south row (faces -z). */
function row(face: number, dir: 1 | -1, depth: number) {
  for (let i = 0; i < HOUSES; i++) {
    const x0 = ROW_X + i * BAY;
    const h = 9.4 + r() * 0.8;
    const zc = face - dir * (depth / 2);
    const out = (d: number) => face + dir * d; // distance out from the facade
    const span = (a: number, c: number, y0: number, y1: number, d0: number, d1: number, col?: string) => b(x0 + a, x0 + c, y0, y1, out(d0) < out(d1) ? out(d0) : out(d1), out(d0) < out(d1) ? out(d1) : out(d0), col);
    bodies.push({ p: [x0 + BAY / 2, h / 2, zc], s: [BAY - 0.02, h, depth], c: BRICK[Math.floor(r() * BRICK.length)] });
    trim.push(span(-0.04, BAY + 0.04, h, h + 0.4, -0.12, 0.1, '#b9b09a')); // parapet cornice
    trim.push(span(-0.04, BAY + 0.04, 3.2, 3.3, 0, 0.06, '#b9b09a')); // floor string course
    for (let y = 0.4; y < h; y += 0.45) trim.push(span(0, BAY, y, y + 0.014, 0, 0.012, '#2a1a16')); // mortar courses
    // door and fanlight
    const dc = x0 + 1.2;
    doors.push(span(0.6, 1.8, 0, 2.5, 0, 0.07, DOOR[Math.floor(r() * DOOR.length)]));
    trim.push(span(0.5, 1.9, 2.5, 2.62, -0.01, 0.1, '#b9b09a'));
    knobs.push(span(1.35, 1.45, 1.0, 1.1, 0.07, 0.11));
    steps.push(span(0.35, 2.05, 0, PAVE + 0.16, 0, 1.0));
    const win = (cx: number, cy: number, w: number, hh: number) => {
      const lit = r() < (cy < 3 ? 0.55 : 0.4);
      trim.push(span(cx - w / 2 - 0.09, cx + w / 2 + 0.09, cy - hh / 2 - 0.09, cy + hh / 2 + 0.09, -0.01, 0.06, '#c9c0aa')); // frame
      trim.push(span(cx - w / 2 - 0.16, cx + w / 2 + 0.16, cy - hh / 2 - 0.15, cy - hh / 2 - 0.09, 0, 0.16, '#a89f8a')); // sill
      const pane = span(cx - w / 2, cx + w / 2, cy - hh / 2, cy + hh / 2, 0.055, 0.075);
      if (lit) litWindows.push({ ...pane, c: LIGHT[Math.floor(r() * LIGHT.length)] });
      else darkWindows.push(pane);
    };
    // fanlight above the door
    {
      const lit = r() < 0.5;
      const pane = span(0.75, 1.65, 2.66, 3.0, 0.02, 0.05);
      (lit ? litWindows : darkWindows).push(lit ? { ...pane, c: LIGHT[0] } : pane);
    }
    win(3.9, 1.65, 1.3, 1.6); // ground window
    for (const cx of [1.2, 3.9]) {
      win(cx, 4.7, 1.2, 1.7);
      win(cx, 7.4, 1.1, 1.5);
    }
    // one awning over the ground window in three houses
    if (i % 3 === 1) {
      const col = AWN[Math.floor(r() * AWN.length)];
      awnings.push({ p: [x0 + 3.9, 2.75, out(0.6)], s: [2.2, 0.04, 1.3], q: tilt(dir * 0.38), c: col });
      awnings.push({ p: [x0 + 3.9, 2.42, out(1.21)], s: [2.2, 0.18, 0.04], c: col }); // the valance
    }
  }
}
row(N_FACE, 1, 8);
row(S_FACE, -1, 8);

const brickMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });
const trimMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
const doorMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
const awningMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
const stepMat = new THREE.MeshStandardMaterial({ color: '#6f6f72', roughness: 0.9 });
const litMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const darkGlass = new THREE.MeshStandardMaterial({ color: '#0d1218', roughness: 0.12, metalness: 0.5 });

/* ------------------------------------ street lamps ------------------------------------ */

const iron = new THREE.MeshStandardMaterial({ color: '#1c2420', roughness: 0.5, metalness: 0.7 });
const LAMPS: V3[] = [[129.2, 0, -39.3], [140.5, 0, -39.3], [118, 0, -25.3], [132, 0, -25.3], [146, 0, -25.3]];
const lampPoles: Item[] = LAMPS.flatMap(([x, , z]): Item[] => [
  seg([x, PAVE, z], [x, 4.0, z], 0.05),
  { p: [x, PAVE + 0.2, z], s: [0.14, 0.4, 0.14] }, // flared foot
  seg([x, 4.38, z], [x, 4.46, z], 0.2), // cap
]);
const lampHeads: Item[] = LAMPS.map(([x, , z]) => ({ p: [x, 4.2, z], s: [0.28, 0.36, 0.28] }));

/* ------------------------------------ the step with the kit bag ------------------------------------ */

/** The kit bag and the folded apron on the doorstep of the fourth terrace; the camera comes to rest here. */
export const STEP: V3 = [ROW_X + 4 * BAY + 1.2, PAVE + 0.16, N_FACE + 0.45];
const BAG_YAW = -0.54;
/** Where the armband lies, on the step beside the bag. */
export const ARMBAND_ON_STEP: V3 = [STEP[0] + 0.62, STEP[1], STEP[2] + 0.28];

export function Street() {
  return (
    <>
      <Instances geometry={unitBox} material={groundMat} items={ground} />
      <Instances geometry={unitBox} material={brickMat} items={bodies} />
      <Instances geometry={unitBox} material={trimMat} items={trim} />
      <Instances geometry={unitBox} material={doorMat} items={doors} />
      <Instances geometry={unitBox} material={stepMat} items={steps} />
      <Instances geometry={unitBox} material={awningMat} items={awnings} />
      <Instances geometry={unitBox} material={litMat} items={litWindows} />
      <Instances geometry={unitBox} material={darkGlass} items={darkWindows} />
      <Instances geometry={unitBox} material={brass} items={knobs} />
      <Instances geometry={barGeo} material={iron} items={lampPoles} />
      <Instances geometry={unitBox} material={glowWarm} items={lampHeads} />
      <group position={STEP} rotation={[0, BAG_YAW, 0]}>
        <KitBag position={[0, 0, 0]} />
        <Apron folded position={[-0.26, 0.31, 0.02]} rotation={[0, 0.25, 0.2]} scale={[1, 1, 0.75]} />
      </group>
      {/* One lamp's light on the step; it stays on. */}
      <pointLight position={[129.4, 4.0, -38.9]} color="#ffd9a0" intensity={40} distance={14} decay={2} />
    </>
  );
}
