'use client';

import * as THREE from 'three';
import { Apron, BottleOpener, Laptop } from '../Objects';
import { glass, glowWarm } from '../kit';
import { barGeo, Instances, type Item, KitBag, rng, seg, unitBox, type V3 } from './shared';

/** The desk loft at 01:00, in metres. The back wall is at BACK; the loft is open to the west (the street) and to the south (the river). */
export const LOFT = { x0: 156, x1: 174, back: -46, front: -38 };
export const FLOOR_Y = 3.8;
const CEIL = 7.05;
const DESK_TOP = FLOOR_Y + 0.76;
const LAPTOP: V3 = [160.3, DESK_TOP, -45.15];
const CHAIR: V3 = [160.8, FLOOR_Y, -44.25];
const CHAIR_YAW = -0.35;
/** Where the apron's neck strap sits on the chair back, in the chair's own frame. */
const APRON_ON_CHAIR: V3 = [0, 0.99, 0.285];

/** The opener and armband lie either side of the keyboard. */
const OPENER: V3 = [LAPTOP[0] + 0.21, DESK_TOP, -44.78];
export const ARMBAND_ON_DESK: V3 = [LAPTOP[0] - 0.22, DESK_TOP, -44.76];
/** The desk lamp's shade, and where its light sits. */
export const LAMP_LIGHT: V3 = [158.92, DESK_TOP + 0.43, -45.2];

const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): Item => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});
const { x0: X0, x1: X1, back: BACK, front: FRONT } = LOFT;
const FY = FLOOR_Y;
const rand = rng(41);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]!;

/* ------------------------------------ the room ------------------------------------ */

const PLANKS = ['#4a2e1a', '#3f2616', '#52331e', '#47301c'];
const room: Item[] = [
  b(X0 - 0.2, X1 + 0.2, FY - 0.14, FY - 0.02, BACK - 0.2, FRONT + 0.2, '#2a1b14'), // floor slab
  ...Array.from({ length: 36 }, (_, i) => b(X0 + i * 0.5 + 0.004, X0 + (i + 1) * 0.5 - 0.004, FY - 0.02, FY, BACK, FRONT, pick(PLANKS))),
  b(X0 - 0.2, X1 + 0.2, CEIL - 0.1, CEIL, BACK - 0.2, FRONT + 0.2, '#1c1511'), // ceiling
  ...[-45, -43, -41, -39].map((z) => b(X0 - 0.2, X1 + 0.2, CEIL - 0.3, CEIL - 0.1, z - 0.1, z + 0.1, '#2e2018')), // beams
  b(X0 - 0.2, X1 + 0.2, FY, CEIL, BACK - 0.2, BACK, '#5a4640'), // back wall
  b(X0 - 0.2, X1 + 0.2, FY, FY + 0.16, BACK, BACK + 0.03, '#241a14'), // skirting
  b(X0 - 0.2, X1 + 0.2, CEIL - 0.35, CEIL - 0.3, BACK, BACK + 0.04, '#2a1b14'), // picture rail
  // The window wall at the far west end of the open side: a sill wall, a wall above, and a frame between.
  b(X0 - 0.2, X0, FY, FY + 0.95, BACK - 0.2, -44.7, '#5a4640'),
  b(X0 - 0.2, X0, 6.4, CEIL, BACK - 0.2, -44.7, '#5a4640'),
  b(X0 - 0.2, X0, FY + 0.95, 6.4, BACK - 0.2, BACK, '#5a4640'),
  b(X1, X1 + 0.2, FY, CEIL, BACK - 0.2, FRONT + 0.2, '#5a4640'), // east wall
  // The east bay: a day bed under a framed print, and a floor lamp
  b(167.4, 170.2, FY, FY + 0.3, BACK, -44.5, '#2a1a10'),
  b(167.45, 170.15, FY + 0.3, FY + 0.45, BACK + 0.02, -44.52, '#1f2c4a'),
  b(167.5, 168.1, FY + 0.45, FY + 0.55, BACK + 0.05, -45.3, '#d9d0c0'),
  b(168.4, 170.1, FY + 0.45, FY + 0.5, -45.5, -44.55, '#6a3a30'),
  b(167.6, 169.9, 5.0, 5.9, BACK, BACK + 0.03, '#241a14'),
  b(167.66, 169.84, 5.06, 5.84, BACK + 0.03, BACK + 0.035, '#3d4f5a'),
  b(168.1, 169.2, 5.3, 5.6, BACK + 0.035, BACK + 0.04, '#c9a15a'),
  b(165.4, 173.4, FY, FY + 0.012, -44.4, -39.6, '#243048'), // the east bay rug and a low table
  b(165.55, 173.25, FY + 0.012, FY + 0.014, -44.25, -39.75, '#3a4a68'),
  b(166.2, 172.6, FY + 0.014, FY + 0.016, -43.8, -40.2, '#1d2740'),
  b(168.4, 170.2, FY + 0.34, FY + 0.38, -42.7, -41.5, '#47301c'),
  ...[[168.45, -42.65], [170.1, -42.65], [168.45, -41.55], [170.1, -41.55]].map(([x, z]) => b(x! - 0.03, x! + 0.03, FY + 0.016, FY + 0.34, z! - 0.03, z! + 0.03, '#241a14')),
  // Rug and desk
  b(158.0, 164.0, FY, FY + 0.012, -45.6, -42.0, '#4a2024'),
  b(158.12, 163.88, FY + 0.012, FY + 0.014, -45.48, -42.12, '#6a3a30'),
  b(158.3, 163.7, FY + 0.014, FY + 0.016, -45.3, -42.3, '#35181c'),
  b(158.0, 162.0, DESK_TOP - 0.05, DESK_TOP, BACK, -44.45, '#6b4423'), // top
  b(158.04, 158.12, FY, DESK_TOP - 0.05, BACK + 0.05, -44.5, '#2a1a10'), // end panels
  b(161.92, 162.0, FY, DESK_TOP - 0.05, BACK + 0.05, -44.5, '#2a1a10'),
  b(160.6, 161.92, FY + 0.12, DESK_TOP - 0.05, BACK + 0.05, -44.55, '#3a2616'), // drawer unit
  ...[0, 1, 2].map((i) => b(160.64, 161.88, FY + 0.15 + i * 0.2, FY + 0.33 + i * 0.2, -44.55, -44.53, '#47301c')),
  ...[0, 1, 2].map((i) => b(161.05, 161.45, FY + 0.235 + i * 0.2, FY + 0.255 + i * 0.2, -44.53, -44.5, '#b08a3a')), // pulls
  b(158.12, 160.6, DESK_TOP - 0.3, DESK_TOP - 0.05, -45.9, -45.86, '#241a14'), // modesty panel
  // The notebook, pen and a coaster beside the lamp
  b(160.85, 161.12, DESK_TOP, DESK_TOP + 0.014, -45.2, -44.88, '#e6ddcc'),
  b(160.87, 161.12, DESK_TOP + 0.014, DESK_TOP + 0.02, -45.16, -44.9, '#1b2a4d'),
  // Floating shelf over the desk, and the pin board
  b(158.2, 160.4, 5.46, 5.5, BACK, BACK + 0.26, '#47301c'),
  b(158.3, 158.34, 5.38, 5.46, BACK, BACK + 0.2, '#241a14'),
  b(160.26, 160.3, 5.38, 5.46, BACK, BACK + 0.2, '#241a14'),
  b(161.0, 162.4, 5.0, 5.9, BACK, BACK + 0.04, '#7a5a3a'), // cork
  b(160.96, 162.44, 4.96, 5.0, BACK, BACK + 0.05, '#241a14'),
  b(160.96, 162.44, 5.9, 5.94, BACK, BACK + 0.05, '#241a14'),
  b(160.96, 160.99, 5.0, 5.9, BACK, BACK + 0.05, '#241a14'),
  b(162.41, 162.44, 5.0, 5.9, BACK, BACK + 0.05, '#241a14'),
  // Chair seat (in world space; the rest of the chair is built below from the same frame)
  // The tall book case at the east end of the back wall
  ...[0.55, 1.0, 1.45, 1.9].map((y) => b(163.3, 165.5, FY + y, FY + y + 0.035, BACK, BACK + 0.46, '#47301c')),
  b(163.3, 165.5, FY + 2.3, FY + 2.34, BACK, BACK + 0.47, '#47301c'),
  b(163.3, 163.34, FY, FY + 2.34, BACK, BACK + 0.47, '#47301c'),
  b(165.46, 165.5, FY, FY + 2.34, BACK, BACK + 0.47, '#47301c'),
  b(163.34, 165.46, FY, FY + 2.3, BACK, BACK + 0.02, '#17100b'), // back board
  // Window frame: jambs, sill, head, mullions and a transom, in dark steel
  ...[BACK + 0.05, -44.76].map((z) => b(X0 - 0.06, X0 + 0.04, FY + 0.95, 6.4, z - 0.05, z + 0.05, '#171a1c')),
  b(X0 - 0.07, X0 + 0.12, FY + 0.9, FY + 0.95, BACK, -44.7, '#26292c'), // sill
  b(X0 - 0.06, X0 + 0.04, 6.35, 6.4, BACK, -44.7, '#171a1c'),
  b(X0 - 0.05, X0 + 0.03, FY + 0.95, 6.4, -45.35 - 0.025, -45.35 + 0.025, '#171a1c'), // mullion
  b(X0 - 0.05, X0 + 0.03, 5.5, 5.54, BACK, -44.7, '#171a1c'), // transom
  // The chair, on its own frame
  ...(() => {
    const out: Item[] = [];
    const [cx, , cz] = CHAIR;
    const c = Math.cos(CHAIR_YAW);
    const s = Math.sin(CHAIR_YAW);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), CHAIR_YAW);
    const w = (x: number, y: number, z: number): V3 => [cx + x * c + z * s, FY + y, cz - x * s + z * c];
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: string): Item => ({ p: w((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), s: [x1 - x0, y1 - y0, z1 - z0], q, c: col });
    out.push(box(-0.23, 0.23, 0.44, 0.49, -0.22, 0.22, '#3a2616'), box(-0.21, 0.21, 0.49, 0.53, -0.2, 0.2, '#6a4a30'));
    out.push(box(-0.23, 0.23, 0.87, 0.97, 0.22, 0.27, '#3a2616'));
    for (const y of [0.58, 0.7]) out.push(box(-0.2, 0.2, y, y + 0.06, 0.205, 0.225, '#3a2616'));
    return out;
  })(),
];
const roomMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.03 });

/* ------------------------------------ metal bits ------------------------------------ */

const chairPoint = (x: number, y: number, z: number): V3 => {
  const c = Math.cos(CHAIR_YAW);
  const s = Math.sin(CHAIR_YAW);
  return [CHAIR[0] + x * c + z * s, FY + y, CHAIR[2] - x * s + z * c];
};
const iron: Item[] = [
  // posts under the floor and at the corners
  ...[[X0 + 0.15, BACK + 0.15], [X0 + 0.15, FRONT - 0.15], [(X0 + X1) / 2, BACK + 0.15], [(X0 + X1) / 2, FRONT - 0.15], [X1 - 0.15, BACK + 0.15], [X1 - 0.15, FRONT - 0.15]].map(([x, z]) =>
    seg([x!, 0, z!], [x!, FY - 0.14, z!], 0.09, '#2a3330'),
  ),
  seg([X0 + 0.15, FY, FRONT - 0.15], [X0 + 0.15, CEIL - 0.1, FRONT - 0.15], 0.05, '#2a3330'), // front corners up to the roof
  // desk lamp: base, two arms
  seg([158.45, DESK_TOP, -45.4], [158.45, DESK_TOP + 0.02, -45.4], 0.1, '#1c2420'),
  seg([158.45, DESK_TOP + 0.02, -45.4], [158.52, DESK_TOP + 0.42, -45.45], 0.011, '#7a6028'),
  seg([158.52, DESK_TOP + 0.42, -45.45], [158.9, DESK_TOP + 0.56, -45.28], 0.01, '#7a6028'),
  seg([166.6, FY, -45.3], [166.6, FY + 1.5, -45.3], 0.015, '#7a6028'),
  seg([166.6, FY, -45.3], [166.6, FY + 0.03, -45.3], 0.12, '#1c2420'),
  // chair legs and back posts
  ...[[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]].map(([x, z]) => seg(chairPoint(x!, 0, z!), chairPoint(x!, 0.44, z!), 0.017, '#1c1815')),
  ...[-0.21, 0.21].map((x) => seg(chairPoint(x, 0.49, 0.2), chairPoint(x, 0.95, 0.25), 0.018, '#1c1815')),
];
const ironMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.5 });

/* ------------------------------------ books ------------------------------------ */

const SPINES = ['#7a2f2a', '#24405a', '#3a4a2a', '#8a6a2a', '#4a3050', '#2a2a30', '#6a5a46', '#8a8272', '#1f3a38', '#5a2a38'];
const books: Item[] = [];
/** A row of books standing on `y0`, from x0 to x1, the last one leaning on the end of the row. */
function shelf(x0: number, x1: number, y0: number, z: number, depth: number, hMax: number) {
  let x = x0 + 0.02;
  while (x < x1 - 0.1) {
    const w = 0.03 + rand() * 0.04;
    const h = hMax * (0.7 + rand() * 0.3);
    books.push({ p: [x + w / 2, y0 + h / 2, z], s: [w, h, depth * (0.8 + rand() * 0.2)], c: pick(SPINES) });
    x += w + 0.002;
  }
  const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.28);
  books.push({ p: [x + 0.06, y0 + hMax * 0.45, z], s: [0.04, hMax * 0.85, depth * 0.85], q: lean, c: pick(SPINES) });
}
shelf(158.36, 160.2, 5.5, BACK + 0.13, 0.19, 0.23);
for (const y of [0.55, 1.0, 1.45, 1.9]) shelf(163.35, 165.45, FY + y + 0.035, BACK + 0.23, 0.32, 0.36);
shelf(163.35, 165.45, FY + 0.02, BACK + 0.23, 0.32, 0.46);
books.push({ p: [LAPTOP[0] - 0.62, DESK_TOP + 0.03, -45.4], s: [0.2, 0.045, 0.27], c: '#6a5a46', q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.2) }); // two books on the desk
books.push({ p: [LAPTOP[0] - 0.62, DESK_TOP + 0.075, -45.4], s: [0.18, 0.04, 0.25], c: '#24405a', q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.15) });
books.push({ p: [169.0, FY + 0.38 + 0.02, -42.1], s: [0.22, 0.04, 0.3], c: '#8a6a2a' }, { p: [169.0, FY + 0.38 + 0.06, -42.1], s: [0.2, 0.04, 0.27], c: '#1f3a38' }, { p: [169.7, FY + 0.38 + 0.015, -42.0], s: [0.3, 0.03, 0.22], c: '#7a2f2a' });
// Notes pinned to the cork
const NOTES = [[161.2, 5.6, 0.2, '#e6ddcc'], [161.55, 5.25, 0.16, '#d9c58a'], [161.95, 5.62, 0.2, '#cfd6da'], [162.1, 5.2, 0.15, '#e6ddcc'], [161.15, 5.2, 0.14, '#9fb7c9']] as const;
for (const [x, y, w, c] of NOTES) books.push({ p: [x, y, BACK + 0.047], s: [w, w * 1.3, 0.004], c });
const bookMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });

/* ------------------------------------ glass, shade ------------------------------------ */

const panes: Item[] = [
  b(X0 - 0.01, X0 + 0.01, FY + 0.97, 5.5, BACK + 0.1, -45.39),
  b(X0 - 0.01, X0 + 0.01, FY + 0.97, 5.5, -45.31, -44.76),
  b(X0 - 0.01, X0 + 0.01, 5.54, 6.35, BACK + 0.1, -45.39),
  b(X0 - 0.01, X0 + 0.01, 5.54, 6.35, -45.31, -44.76),
];
const shadeGeo = new THREE.CylinderGeometry(0.04, 0.11, 0.14, 20, 1, true);
const shadeMat = new THREE.MeshStandardMaterial({ color: '#1f3a2c', roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });
const bulbGeo = new THREE.SphereGeometry(0.03, 12, 8);
const domeGeo = new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(1, 0.8, 1);
const domeMat = new THREE.MeshStandardMaterial({ color: '#e8d6a8', roughness: 0.9, emissive: '#ffc27a', emissiveIntensity: 1.6 });
const shadeAt: V3 = [158.98, DESK_TOP + 0.5, -45.24];
const shadeTilt: V3 = [0.25, 0, -0.35];

export function Desk() {
  return (
    <>
      <Instances geometry={unitBox} material={roomMat} items={room} />
      <Instances geometry={barGeo} material={ironMat} items={iron} />
      <Instances geometry={unitBox} material={bookMat} items={books} />
      <Instances geometry={unitBox} material={glass} items={panes} />
      <mesh geometry={shadeGeo} material={shadeMat} position={shadeAt} rotation={shadeTilt} />
      <mesh geometry={bulbGeo} material={glowWarm} position={[shadeAt[0] + 0.01, shadeAt[1] - 0.04, shadeAt[2]]} />
      <mesh geometry={domeGeo} material={domeMat} position={[166.6, FY + 1.5, -45.3]} />
      {/* The floor lamp lights the day bed and lets the loft glow from outside. It stays on. */}
      <pointLight position={[166.6, FY + 1.4, -45.0]} color="#ffc27a" intensity={5} distance={9} decay={2} />
      <KitBag position={[159.5, FLOOR_Y + 0.016, -43.9]} rotation={[0, 0.25, 0]} />
      <Laptop position={LAPTOP} scale={1.25} />
      <BottleOpener position={OPENER} rotation={[0, 0.5, 0]} />
      <group position={CHAIR} rotation={[0, CHAIR_YAW, 0]}>
        <Apron position={APRON_ON_CHAIR} rotation={[0.08, 0, 0]} />
      </group>
      {/* The laptop's own cool glow on the desk. It stays on. */}
      <pointLight position={[LAPTOP[0], DESK_TOP + 0.3, LAPTOP[2] + 0.45]} color="#9fc8ff" intensity={3} distance={3} decay={2} />
    </>
  );
}
