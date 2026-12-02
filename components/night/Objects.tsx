'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { brass, fabric, silver, wornBrass } from './kit';

/** The owner's worn daily objects, in metres, each standing on y = 0 of its own origin. No person is ever shown. */
type V3 = [number, number, number];
type Placed = { position: V3; rotation?: V3; scale?: number | V3 };

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Multiply each vertex's colour by shade(x, y, z): the dirt, sweat and fade of daily use. */
function wear(g: THREE.BufferGeometry, shade: (x: number, y: number, z: number) => number) {
  const p = g.attributes.position!;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(shade(p.getX(i), p.getY(i), p.getZ(i)), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

const Group = ({ position, rotation, scale, children }: Placed & { children: React.ReactNode }) => (
  <group position={position} rotation={rotation} scale={scale}>{children}</group>
);

/* ---------------------------------- Armband ---------------------------------- */

const AB_R = 0.05;
const AB_H = 0.07;
const AB_OPEN = 0.93 * Math.PI; // the gap sits at the back, the stitched C at the front (+z)
// The band is a little conical and uneven, never a perfect ring.
const bandR = (phi: number, y: number) => AB_R + 0.003 * (y / AB_H) + 0.0013 * Math.sin(phi * 3 + y * 40);

const armbandBand = (() => {
  const t = 0.00125;
  const h = AB_H / 2;
  const prof = [[-t, -h], [t, -h], [t, h], [-t, h], [-t, -h]].map(([r, y]) => new THREE.Vector2(AB_R + r!, y!));
  const g = new THREE.LatheGeometry(prof, 56, -AB_OPEN, 2 * AB_OPEN);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = (bandR(Math.atan2(x, z), y) - AB_R) / 1;
    const r = Math.hypot(x, z) + k;
    const a = Math.atan2(x, z);
    p.setXYZ(i, r * Math.sin(a), y, r * Math.cos(a));
  }
  g.computeVertexNormals();
  // Darker at the lower hem and in patches: sweat and dirt.
  return wear(g, (x, y, z) => {
    const a = Math.atan2(x, z);
    const hem = Math.max(0, 0.3 - (y / AB_H + 0.5)) / 0.3; // grubby near the lower hem
    const sweat = Math.max(0, Math.sin(a * 2 + 0.6)) * Math.max(0, 0.5 - y / AB_H - 0.1); // darker where it presses on the arm
    return 0.88 - 0.3 * hem - 0.2 * sweat + 0.1 * Math.sin(a * 7 + y * 45) * Math.sin(a * 3 - y * 20);
  });
})();

const armbandMaterial = fabric.clone();
armbandMaterial.vertexColors = true;
armbandMaterial.side = THREE.DoubleSide;

/** A "C" in darker double stitching, a pair of thin tubes lying on the band's front. */
class Stitch extends THREE.Curve<THREE.Vector3> {
  constructor(private rc: number) {
    super();
  }
  getPoint(t: number, out = new THREE.Vector3()) {
    const a = 0.35 + t * (2 * Math.PI - 0.7);
    const y = this.rc * 1.25 * Math.sin(a);
    const phi = (this.rc * Math.cos(a)) / AB_R;
    const r = bandR(phi, y) + 0.0017;
    return out.set(r * Math.sin(phi), y, r * Math.cos(phi));
  }
}
const stitchGeometries = [0.024, 0.0185].map((rc) => new THREE.TubeGeometry(new Stitch(rc), 56, 0.0006, 5));
const stitchMaterial = new THREE.MeshStandardMaterial({ color: '#5a3510', roughness: 1 });

/** A few short loose threads on the top edge only. */
const FRAY = 28;
const frayMaterial = new THREE.MeshStandardMaterial({ color: '#d9a04a', roughness: 1 });
const frayGeometry = new THREE.BoxGeometry(0.0009, 1, 0.0004);

export function Armband(props: Placed) {
  const fray = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = fray.current;
    if (!m) return;
    const rand = rng(7);
    const d = new THREE.Object3D();
    for (let i = 0; i < FRAY; i++) {
      const phi = (rand() * 2 - 1) * AB_OPEN * 0.97;
      const len = 0.004 + rand() * 0.006;
      const y = AB_H / 2 + len * 0.1; // threads stick out past the cut edge and overlap into the cloth
      const r = bandR(phi, y) + (rand() - 0.5) * 0.0016;
      d.position.set(r * Math.sin(phi), y, r * Math.cos(phi));
      d.rotation.set(0, phi, (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.5)); // loose threads lying over the cloth, not standing
      d.scale.set(1, len, 1);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <Group {...props}>
      {/* Stands on its edge, a touch squashed like a band that has been worn and put down. */}
      <group position={[0, AB_H / 2, 0]} scale={[1.2, 1, 0.8]} rotation={[0, 0.5, 0]}>
        <mesh geometry={armbandBand} material={armbandMaterial} />
        {stitchGeometries.map((g, i) => <mesh key={i} geometry={g} material={stitchMaterial} />)}
        <instancedMesh ref={fray} args={[frayGeometry, frayMaterial, FRAY]} frustumCulled={false} />
      </group>
    </Group>
  );
}

/* ----------------------------------- Apron ----------------------------------- */

const canvasMaterial = new THREE.MeshStandardMaterial({ color: '#4d443a', roughness: 1, vertexColors: true, side: THREE.DoubleSide, bumpMap: fabric.bumpMap, bumpScale: 0.6 });
const pocketMaterial = canvasMaterial.clone();
pocketMaterial.color.set('#5c5246');
const strapMaterial = new THREE.MeshStandardMaterial({ color: '#4a4036', roughness: 0.95 });

/** The cloth hangs in soft vertical folds. */
const sag = (x: number, y: number) => 0.014 * Math.sin(x * 24 + Math.sin(y * 5) * 1.5);
const stain = (x: number, y: number) => 0.85 + 0.15 * Math.sin(x * 17 + y * 9) * Math.sin(y * 13) - 0.18 * Math.max(0, -y - 0.15);

const apronCloth = (() => {
  const g = new THREE.PlaneGeometry(0.5, 0.7, 20, 28);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const t = (0.35 - p.getY(i)) / 0.7; // 0 at the bib, 1 at the hem
    const x = p.getX(i) * (0.5 + 0.5 * THREE.MathUtils.smoothstep(t, 0, 0.4));
    p.setXYZ(i, x, p.getY(i), sag(x, p.getY(i)));
  }
  g.computeVertexNormals();
  return wear(g, (x, y) => stain(x, y));
})();
const apronPocket = (() => {
  const g = new THREE.PlaneGeometry(0.26, 0.15, 10, 8);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setZ(i, sag(p.getX(i), p.getY(i) - 0.12) + 0.006);
  g.translate(0, -0.12, 0);
  g.computeVertexNormals();
  return wear(g, (x, y) => stain(x, y) * 1.05);
})();
const apronStrap = new THREE.TorusGeometry(0.125, 0.006, 6, 28, Math.PI).scale(1, 1, 0.45);
// Three folds stacked and not quite aligned, so the edge reads as layered cloth.
const foldedLayer = wear(new RoundedBoxGeometry(0.32, 0.017, 0.24, 4, 0.0065), (x, y, z) => 0.85 + 0.15 * Math.sin(x * 21 + z * 17) - 0.08 * Math.max(0, -z * 6));
const FOLDS: [number, number, number][] = [[0, 0, 0], [0.006, 0.012, -0.05], [-0.004, -0.008, 0.07]]; // x, z, yaw
const foldedPocket = wear(new RoundedBoxGeometry(0.15, 0.006, 0.09, 2, 0.002), (x, y, z) => 1.05 + 0.1 * Math.sin(x * 40 + z * 25));
const foldedStrap = new THREE.TorusGeometry(0.07, 0.006, 6, 24, Math.PI * 1.6).scale(1, 1, 0.5);

/** Dark canvas apron, hung by its neck strap (origin at the top of the strap) or `folded` flat on a counter (origin at its base). */
export function Apron({ folded = false, ...props }: Placed & { folded?: boolean }) {
  return (
    <Group {...props}>
      {folded ? (
        <>
          {FOLDS.map(([x, z, yaw], i) => (
            <mesh key={i} geometry={foldedLayer} material={canvasMaterial} position={[x, 0.0085 + i * 0.0165, z]} rotation={[0, yaw, 0]} />
          ))}
          <mesh geometry={foldedPocket} material={pocketMaterial} position={[0.03, 0.0515, 0.03]} rotation={[0, 0.06, 0]} />
          <mesh geometry={foldedStrap} material={strapMaterial} position={[-0.05, 0.0495, -0.03]} rotation={[Math.PI / 2, 0, 0.7]} />
        </>
      ) : (
        <group position={[0, -0.125, 0]}>
          <mesh geometry={apronStrap} material={strapMaterial} position={[0, 0, 0.004]} />
          <mesh geometry={apronCloth} material={canvasMaterial} position={[0, -0.35, 0]} />
          <mesh geometry={apronPocket} material={pocketMaterial} position={[0, -0.35, 0.004]} />
        </group>
      )}
    </Group>
  );
}

/* -------------------------------- BottleOpener -------------------------------- */

const OP_T = 0.004;
const opener = (() => {
  // A flat bar, a rounded far end with the cap slot, and a ring at the other end.
  const s = new THREE.Shape();
  const w = 0.0145;
  s.moveTo(-0.065, -w);
  s.lineTo(0.065, -w);
  s.absarc(0.065, 0, w, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-0.065, w);
  s.closePath();
  const slot = new THREE.Path();
  slot.moveTo(0.02, -0.0075);
  slot.lineTo(0.06, -0.0075);
  slot.absarc(0.06, 0, 0.0075, -Math.PI / 2, Math.PI / 2, false);
  slot.lineTo(0.02, 0.0075);
  slot.closePath();
  s.holes.push(slot);
  const g = new THREE.ExtrudeGeometry(s, { depth: OP_T, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 1, curveSegments: 12 });
  g.translate(0, 0, -OP_T / 2);
  g.rotateX(-Math.PI / 2);
  return g;
})();
const openerRing = new THREE.TorusGeometry(0.0115, 0.0035, 8, 24).rotateX(Math.PI / 2);
const openerGrip = new THREE.PlaneGeometry(0.06, 0.0125).rotateX(-Math.PI / 2);

/** A brass bar-blade opener, bright where thumbs and palms have held it. */
export function BottleOpener(props: Placed) {
  return (
    <Group {...props}>
      <group position={[0, OP_T / 2 + 0.0005, 0]}>
        <mesh geometry={opener} material={brass} />
        <mesh geometry={openerRing} material={brass} position={[-0.0755, 0, 0]} />
        {/* Worn grip patches, a hair above each face. */}
        <mesh geometry={openerGrip} material={wornBrass} position={[-0.03, OP_T / 2 + 0.0009, 0]} />
        <mesh geometry={openerGrip} material={wornBrass} position={[-0.03, -(OP_T / 2 + 0.0009), 0]} rotation={[Math.PI, 0, 0]} />
      </group>
    </Group>
  );
}

/* ----------------------------------- Laptop ----------------------------------- */

const LW = 0.31;
const LD = 0.215;
const LH = 0.014;
const lapBase = new RoundedBoxGeometry(LW, LH, LD, 3, 0.005);
const lapLid = new RoundedBoxGeometry(LW, 0.006, LD, 2, 0.0028);
const lapWell = new THREE.BoxGeometry(0.285, 0.0006, 0.105);
const lapPad = new RoundedBoxGeometry(0.1, 0.0008, 0.065, 1, 0.0004);
const lapHinge = new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 12).rotateZ(Math.PI / 2);
const lapKey = new THREE.BoxGeometry(1, 0.0025, 1);
const lapBezel = new THREE.PlaneGeometry(0.304, 0.209).rotateX(Math.PI / 2);
const lapDisplay = new THREE.PlaneGeometry(0.29, 0.185).rotateX(Math.PI / 2);
const darkMetal = new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.6, metalness: 0.4 });
const padMaterial = new THREE.MeshStandardMaterial({ color: '#a4a7ad', roughness: 0.28, metalness: 1 });
const keyMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
// Worn keys are the brighter instances: polished smooth and a little metallic, in the same single instanced mesh.
keyMaterial.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.55, 0.12, step(0.1, vColor.r));')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(0.0, 0.3, step(0.1, vColor.r));');
};
const bezelMaterial = new THREE.MeshBasicMaterial({ color: '#040405', toneMapped: false });

/** Key cells: x, z in metres and width, plus whether this key is worn shiny. */
const KEYS = (() => {
  const keys: [number, number, number, boolean][] = [];
  const pitch = 0.0195;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 14; c++) {
      const worn = r === 2 && c >= 2 && c <= 5; // the home keys
      keys.push([(c - 6.5) * pitch, -0.082 + r * pitch, r === 0 ? 0.0155 : 0.0175, worn || (r === 3 && c === 12) || (r === 4 && c === 3)]);
    }
  }
  for (const x of [-0.1, -0.08, 0.08, 0.1]) keys.push([x, -0.082 + 5 * pitch, 0.0175, false]);
  keys.push([0, -0.082 + 5 * pitch, 0.09, true]);
  return keys;
})();

/** Fake code, drawn once per laptop as bars of colour: it reads as an editor, not as words. */
function drawCode() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 327;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c0e12';
  g.fillRect(0, 0, 512, 327);
  g.fillStyle = '#14171d';
  g.fillRect(0, 0, 512, 22);
  g.fillStyle = '#1b1f27';
  g.fillRect(14, 4, 96, 18);
  const rand = rng(21);
  const palette = ['#e8b04a', '#7aa7d9', '#8bc58f', '#6b7280', '#c586c0', '#d7dae0'];
  let indent = 0;
  for (let row = 0; row < 24; row++) {
    const y = 36 + row * 12;
    g.fillStyle = '#3b414d';
    g.fillRect(12, y, 12, 6);
    indent = Math.max(0, Math.min(4, indent + (rand() < 0.3 ? 1 : rand() < 0.45 ? -1 : 0)));
    let x = 40 + indent * 16;
    for (let k = 0; k < 2 + Math.floor(rand() * 4) && x < 440; k++) {
      const w = 14 + rand() * 60;
      g.fillStyle = palette[Math.floor(rand() * palette.length)]!;
      g.fillRect(x, y, w, 6);
      x += w + 8;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Silver laptop, lid open at 110 degrees, no logo; the keys under his hands have gone shiny. */
export function Laptop(props: Placed) {
  const code = useMemo(() => drawCode(), []);
  const display = useMemo(() => new THREE.MeshBasicMaterial({ map: code, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), [code]);
  useEffect(() => () => { code.dispose(); display.dispose(); }, [code, display]);
  // Set up at attach, before the first render, so the material compiles with per-key colour.
  const placeKeys = (m: THREE.InstancedMesh | null) => {
    if (!m) return;
    const d = new THREE.Object3D();
    const dark = new THREE.Color(0.02, 0.02, 0.025);
    const shiny = new THREE.Color(0.17, 0.17, 0.18);
    KEYS.forEach(([x, z, w, worn], i) => {
      d.position.set(x, LH + 0.0006 + 0.00125, z);
      d.scale.set(w, 1, 0.0165);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, worn ? shiny : dark);
    });
  };
  const hinge: V3 = [0, LH + 0.003, -LD / 2 + 0.002];
  return (
    <Group {...props}>
      <mesh geometry={lapBase} material={silver} position={[0, LH / 2, 0]} />
      <mesh geometry={lapWell} material={darkMetal} position={[0, LH + 0.0003, -0.03]} />
      <instancedMesh ref={placeKeys} args={[lapKey, keyMaterial, KEYS.length]} />
      <mesh geometry={lapPad} material={padMaterial} position={[0, LH + 0.0004, 0.072]} />
      <mesh geometry={lapHinge} material={darkMetal} position={hinge} />
      {/* Lid pivots at the back edge; local +z runs up the lid. */}
      <group position={hinge} rotation={[(-110 * Math.PI) / 180, 0, 0]}>
        <mesh geometry={lapLid} material={silver} position={[0, 0, LD / 2]} />
        <mesh geometry={lapBezel} material={bezelMaterial} position={[0, -0.0036, LD / 2]} />
        <mesh geometry={lapDisplay} material={display} position={[0, -0.0042, LD / 2 + 0.004]} />
      </group>
      {/* The screen throws a little cool light onto the keys. */}
      <pointLight position={[0, 0.12, 0.05]} color="#9fc8ff" intensity={0.05} distance={1} decay={2} />
    </Group>
  );
}

/* ---------------------------------- CoffeeCup ---------------------------------- */

const CUP_H = 0.125;
const cupR = (y: number) => 0.0275 + ((0.0425 - 0.0275) * y) / CUP_H;
const cupBody = new THREE.LatheGeometry(
  [[0, 0], [0.026, 0], [0.0275, 0.004], [0.0425, 0.122], [0.0445, 0.125], [0.0435, 0.128], [0.0415, 0.126]].map(([r, y]) => new THREE.Vector2(r, y)),
  40,
);
const cupLid = new THREE.LatheGeometry(
  [[0.0445, 0.124], [0.0468, 0.127], [0.0468, 0.1305], [0.0447, 0.132], [0.041, 0.1335], [0.037, 0.139], [0.031, 0.1405], [0, 0.1405]].map(([r, y]) => new THREE.Vector2(r, y)),
  40,
);
const cupSleeve = wear(
  new THREE.LatheGeometry([[cupR(0.03) + 0.0008, 0.03], [cupR(0.092) + 0.0008, 0.092]].map(([r, y]) => new THREE.Vector2(r, y)), 40),
  (x, y, z) => 0.95 - 0.12 * Math.max(0, Math.sin(Math.atan2(x, z) * 2 + 1)) * (1 - y * 6), // a darker, handled side
);
const cupSip = new THREE.BoxGeometry(0.013, 0.0016, 0.007);
// A drip stain run down the front from the lid.
const cupDrip = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3([0.126, 0.114, 0.104, 0.095].map((y, i) => new THREE.Vector3(0.004 * Math.sin(i * 1.4), y, cupR(y) + 0.0012))),
  16, 0.001, 5,
);
const paper = new THREE.MeshStandardMaterial({ color: '#e6ddcc', roughness: 0.9 });
const plasticLid = new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.38 });
const cardboard = new THREE.MeshStandardMaterial({ color: '#a47244', roughness: 0.95, vertexColors: true, side: THREE.DoubleSide });
const dripMaterial = new THREE.MeshStandardMaterial({ color: '#4a2a14', roughness: 0.7 });

function steamTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const STEAM = 6;
/** Six soft puffs rising off the lid, each fading as it climbs. */
function Steam() {
  const map = useMemo(() => steamTexture(), []);
  const mats = useMemo(() => Array.from({ length: STEAM }, () => new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, color: '#f2e9dc' })), [map]);
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  useEffect(() => () => { mats.forEach((m) => m.dispose()); map.dispose(); }, [mats, map]);
  useFrame(({ clock }) => {
    sprites.current.forEach((s, i) => {
      if (!s) return;
      const t = (clock.elapsedTime * 0.12 + i / STEAM) % 1;
      s.position.set(0.012 * Math.sin(t * 6 + i * 2), 0.15 + t * 0.28, 0.01 * Math.cos(t * 5 + i));
      s.scale.setScalar(0.035 + t * 0.1);
      mats[i]!.opacity = 0.3 * Math.sin(Math.PI * t);
    });
  });
  return <>{mats.map((m, i) => <sprite key={i} ref={(s) => { sprites.current[i] = s; }} material={m} />)}</>;
}

/** A takeaway coffee cup, lid, sleeve and a drip down the side; `steam` lets it breathe. */
export function CoffeeCup({ steam = false, ...props }: Placed & { steam?: boolean }) {
  return (
    <Group {...props}>
      <mesh geometry={cupBody} material={paper} />
      <mesh geometry={cupSleeve} material={cardboard} />
      <mesh geometry={cupLid} material={plasticLid} />
      <mesh geometry={cupSip} material={darkMetal} position={[0, 0.1403, 0.03]} rotation={[0.2, 0, 0]} />
      <mesh geometry={cupDrip} material={dripMaterial} />
      {steam && <Steam />}
    </Group>
  );
}
