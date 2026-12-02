'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { tramAt } from '@/lib/night/beats';
import { nightProgress } from '../scroll';
import { darkWood, glass, steel } from '../kit';
import { barGeo, Instances, KitBag, seg, unitBox, type Item } from './shared';

/** The tram stop at 19:30, in metres. Rails run along x at z = TRACK; the platform and glass shelter sit on the street side (+z). */
const TRACK = -20.4;
const PLAT = 0.3; // platform height

/* ------------------------------------ ground ------------------------------------ */

const ground: Item[] = [
  { p: [52, 0.02, -105], s: [60, 0.04, 186], c: '#222326' }, // road, out to the horizon (x stops short of the bar)
  { p: [51.5, 0.03, -20.76], s: [61, 0.06, 3.68], c: '#2d2d2f' }, // track bed
  { p: [40, PLAT / 2, -16.15], s: [36, PLAT, 5.5], c: '#5d5e62' }, // platform
  { p: [40, 0.16, -18.84], s: [36, 0.32, 0.12], c: '#7d7e82' }, // kerb
  { p: [40, PLAT + 0.005, -18.53], s: [36, 0.01, 0.5], c: '#8c7c3a' }, // tactile strip
  { p: [40, PLAT + 0.003, -16.15], s: [36, 0.006, 0.03], c: '#47484c' }, // paving seams
  ...Array.from({ length: 17 }, (_, i): Item => ({ p: [24 + i * 2, PLAT + 0.003, -16.15], s: [0.03, 0.006, 5.5], c: '#47484c' })),
];
const paneMat = glass.clone();
paneMat.roughness = 0.3; // soft sheen, not a mirror hot-spot from the stop's lamp
const glowMat = new THREE.MeshStandardMaterial({ color: '#222222', emissive: '#ffd9a0', emissiveIntensity: 1.4 });
const concreteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });

const rails: Item[] = [-0.7175, 0.7175].map((o) => ({ p: [51.5, 0.13, TRACK + o], s: [61, 0.14, 0.07] }));
const ties: Item[] = Array.from({ length: 80 }, (_, i) => ({ p: [21.4 + i * 0.75, 0.1, TRACK], s: [0.16, 0.08, 2.1] }));
const railMat = new THREE.MeshStandardMaterial({ color: '#8a8d92', roughness: 0.35, metalness: 0.9 });
const tieMat = new THREE.MeshStandardMaterial({ color: '#3a2c22', roughness: 1 });

/* ------------------------------------ overhead wire ------------------------------------ */

const WIRE_Y = 5.4;
const overhead: Item[] = [
  seg([18, WIRE_Y, TRACK], [82, WIRE_Y, TRACK], 0.018),
  ...[24, 40, 56, 72].flatMap((x) => [seg([x, 0, -24], [x, 6.6, -24], 0.1), seg([x, 6.3, -24], [x, WIRE_Y + 0.15, TRACK], 0.035)]),
];
const poleMat = new THREE.MeshStandardMaterial({ color: '#2f3237', roughness: 0.5, metalness: 0.8 });

/* ------------------------------------ the shelter ------------------------------------ */

const SX = 32;
const FRONT = -16.6;
const BACKZ = -18.2;
const shelterSteel: Item[] = [
  ...[SX - 1.8, SX + 1.8].flatMap((x) => [FRONT, BACKZ].map((z): Item => ({ p: [x, PLAT + 1.2, z], s: [0.08, 2.4, 0.08] }))),
  { p: [SX, PLAT + 2.45, (FRONT + BACKZ) / 2], s: [3.95, 0.1, 1.95] }, // roof
  { p: [SX, PLAT + 0.15, BACKZ], s: [3.6, 0.05, 0.06] },
  { p: [SX, PLAT + 2.2, BACKZ], s: [3.6, 0.05, 0.06] },
  { p: [SX - 1.2, PLAT + 0.24, -17.95], s: [0.05, 0.48, 0.4] }, // seat brackets
  { p: [SX + 1.2, PLAT + 0.24, -17.95], s: [0.05, 0.48, 0.4] },
  { p: [SX - 1.0, 1.36, -18.155], s: [0.78, 1.1, 0.05] }, // timetable frame
];
const panes: Item[] = [
  { p: [SX, PLAT + 1.16, BACKZ], s: [3.5, 2.06, 0.02] },
  { p: [SX - 1.8, PLAT + 1.16, -17.4], s: [0.02, 2.06, 1.55] },
  { p: [SX + 1.8, PLAT + 1.16, -17.4], s: [0.02, 2.06, 1.55] },
];
const seat: Item[] = [{ p: [SX, PLAT + 0.5, -17.95], s: [2.6, 0.05, 0.42] }];
const led: Item[] = [{ p: [SX, PLAT + 2.38, -17.6], s: [3.3, 0.02, 0.06] }];
const SEAT_TOP = PLAT + 0.525;

/** A cool-lit timetable, drawn once. */
function timetable() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 280;
  c.height = 400;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d1e36';
  g.fillRect(0, 0, 280, 400);
  g.fillStyle = '#2f78c4';
  g.fillRect(0, 0, 280, 86);
  g.fillStyle = '#f4f9ff';
  g.font = 'bold 54px sans-serif';
  g.fillText('96', 18, 62);
  g.font = '22px sans-serif';
  g.fillText('to Bourke St', 90, 52);
  g.fillStyle = '#9ec6f0';
  g.font = '19px sans-serif';
  g.fillText('Weeknights', 18, 120);
  g.fillStyle = '#e6f1ff';
  g.font = '28px monospace';
  ['19:34', '19:41', '19:49', '19:56', '20:04', '20:11', '20:19', '20:26'].forEach((t, i) => g.fillText(t, 18 + (i % 2) * 130, 166 + Math.floor(i / 2) * 50));
  g.fillStyle = '#2f78c4';
  g.fillRect(0, 372, 280, 28);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ------------------------------------ the tram ------------------------------------ */

const bodyGeo = new THREE.BoxGeometry(14, 2.2, 2.4);
const bodyMat = new THREE.MeshStandardMaterial({ color: '#1a4a34', roughness: 0.4, metalness: 0.3 });
const trimMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.2 });
const trim: Item[] = [
  { p: [0, 2.8, 0], s: [13.6, 0.2, 2.0], c: '#80848a' }, // roof
  { p: [-2.6, 3.1, 0], s: [2.2, 0.4, 1.2], c: '#6c7076' },
  { p: [2.8, 3.1, 0], s: [2.2, 0.4, 1.2], c: '#6c7076' },
  { p: [0, 0.55, 0], s: [13.4, 0.5, 2.2], c: '#101112' }, // skirt over the bogies
  { p: [0, 1.15, 1.207], s: [13.9, 0.14, 0.02], c: '#e0d6b4' }, // cream waistline
  { p: [0, 1.15, -1.207], s: [13.9, 0.14, 0.02], c: '#e0d6b4' },
  { p: [7.06, 0.72, 0], s: [0.14, 0.34, 2.1], c: '#2a2b2e' }, // bumpers
  { p: [-7.06, 0.72, 0], s: [0.14, 0.34, 2.1], c: '#2a2b2e' },
];
const lit: Item[] = [
  ...[1, -1].flatMap((side) => Array.from({ length: 8 }, (_, i): Item => ({ p: [-5.6 + i * 1.6, 1.85, side * 1.208], s: [1.2, 0.85, 0.03] }))),
  { p: [7.005, 1.7, 0], s: [0.03, 0.95, 1.8] }, // windscreen
  { p: [-7.005, 1.7, 0], s: [0.03, 0.95, 1.8] },
  { p: [7.012, 2.55, 0], s: [0.03, 0.24, 1.1] }, // destination board
  { p: [7.01, 0.95, 0.85], s: [0.03, 0.2, 0.3] }, // headlights
  { p: [7.01, 0.95, -0.85], s: [0.03, 0.2, 0.3] },
];
const pantograph: Item[] = [
  seg([-0.8, 2.95, 0], [0.7, 4.4, 0], 0.04),
  seg([0.7, 4.4, 0], [0, WIRE_Y - 0.04, 0], 0.04),
  seg([0, WIRE_Y - 0.02, -0.55], [0, WIRE_Y - 0.02, 0.55], 0.03),
];

export function Tram() {
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const { tex, panel } = useMemo(() => {
    const t = timetable();
    return { tex: t, panel: new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.15, roughness: 0.5 }) };
  }, []);
  useEffect(
    () => () => {
      tex?.dispose();
      panel.dispose();
    },
    [tex, panel],
  );

  useFrame(() => {
    const raw = nightProgress();
    const x = tramAt(Number.isFinite(raw) ? raw! : 0);
    if (group.current) {
      group.current.visible = x !== null;
      if (x !== null) group.current.position.x = x;
    }
    // Intensity, not visibility: toggling a light would recompile every material.
    if (light.current) {
      light.current.intensity = x === null ? 0 : 22;
      if (x !== null) light.current.position.x = x;
    }
  });

  return (
    <>
      <Instances geometry={unitBox} material={concreteMat} items={ground} />
      <Instances geometry={unitBox} material={tieMat} items={ties} />
      <Instances geometry={unitBox} material={railMat} items={rails} />
      <Instances geometry={barGeo} material={poleMat} items={overhead} />

      <Instances geometry={unitBox} material={steel} items={shelterSteel} />
      <Instances geometry={unitBox} material={paneMat} items={panes} />
      <Instances geometry={unitBox} material={darkWood} items={seat} />
      <Instances geometry={unitBox} material={glowMat} items={led} />
      <mesh material={panel} position={[SX - 1.0, 1.36, -18.128]}>
        <planeGeometry args={[0.7, 1.0]} />
      </mesh>
      <KitBag position={[SX + 0.2, SEAT_TOP, -17.95]} rotation={[0, 0.18, 0]} />

      {/* Outside the hidden group: three skips lights in invisible subtrees, which would recompile every material. */}
      <pointLight ref={light} position={[25, 2, TRACK + 1.6]} color="#ffd9a0" intensity={0} distance={14} decay={2} />
      <group ref={group} position={[25, 0, TRACK]} visible={false}>
        <mesh geometry={bodyGeo} material={bodyMat} position={[0, 1.6, 0]} />
        <Instances geometry={unitBox} material={trimMat} items={trim} />
        <Instances geometry={unitBox} material={glowMat} items={lit} />
        <Instances geometry={barGeo} material={poleMat} items={pantograph} />
      </group>
    </>
  );
}
