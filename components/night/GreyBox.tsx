'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { NIGHT_MINUTES } from '@/lib/night/clock';
import { WAYPOINTS, routeAt } from '@/lib/night/route';
import { useEnvironment } from './kit';
import { Apron, Armband, BottleOpener, CoffeeCup, Laptop } from './Objects';

// Plain stand-ins for each place, so the camera's route can be felt before any art exists.
const box = new THREE.BoxGeometry(1, 1, 1);
const grey = new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 1 });
const room = new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 1, side: THREE.BackSide });
const water = new THREE.MeshStandardMaterial({ color: '#1a2633', roughness: 1 });
const glow = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#ffd9a0', emissiveIntensity: 3 });

type V3 = [number, number, number];
type BoxProps = { at: V3; size: V3; material?: THREE.Material; rotate?: V3 };

function Block({ at, size, material = grey, rotate }: BoxProps) {
  return <mesh geometry={box} material={material} position={at} scale={size} rotation={rotate} />;
}

const Pitch = () => (
  <>
    <Block at={[0, 0.005, 0]} size={[40, 0.01, 60]} />
    {([[-20, -30], [20, -30], [-20, 30], [20, 30]] as const).map(([x, z]) => (
      <group key={`${x}${z}`}>
        <Block at={[x, 6, z]} size={[0.4, 12, 0.4]} />
        <Block at={[x, 12.2, z]} size={[2, 0.6, 1]} material={glow} />
      </group>
    ))}
  </>
);

const Tram = () => (
  <>
    <Block at={[48, 2.6, -22]} size={[5, 0.15, 2]} />
    <Block at={[45.7, 1.3, -22]} size={[0.15, 2.6, 1.8]} />
    <Block at={[50.3, 1.3, -22]} size={[0.15, 2.6, 1.8]} />
    <Block at={[50, 0.02, -18]} size={[50, 0.04, 0.1]} />
    <Block at={[50, 0.02, -19.4]} size={[50, 0.04, 0.1]} />
  </>
);

const Bar = () => (
  <>
    <Block at={[90, 2, -33]} size={[12, 4, 12]} material={room} />
    <Block at={[90, 0.55, -32]} size={[5, 1.1, 0.7]} />
    {[1.3, 1.8, 2.3].map((y) => (
      <Block key={y} at={[90, y, -38.6]} size={[7, 0.06, 0.4]} />
    ))}
    {[88, 92].map((x) => (
      <Block key={x} at={[x, 2.8, -33]} size={[0.3, 0.3, 0.3]} material={glow} />
    ))}
    {/* Stand-in placing: the real bar moves these into a detailed place later. */}
    <Apron folded position={[89.5, 1.1, -32]} rotation={[0, 0.3, 0]} />
    <BottleOpener position={[90.3, 1.1, -32]} rotation={[0, 0.5, 0]} />
  </>
);

const Street = () => (
  <>
    {/* Four blocks per side: a fifth stood where the desk is. */}
    {[0, 1, 2, 3].flatMap((i) =>
      [-45, -18].map((z, row) => {
        const h = 9 + ((i * 7 + row * 3) % 5) * 3; // 3 to 5 storeys
        const x = 118 + i * 11;
        const face = row === 0 ? z + 4.9 : z - 4.9;
        return (
          <group key={`${i}${row}`}>
            <Block at={[x, h / 2, z]} size={[10, h, 10]} />
            <Block at={[x, h * 0.55, face]} size={[8, h * 0.6, 0.2]} material={glow} />
          </group>
        );
      }),
    )}
  </>
);

const Desk = () => (
  <>
    {/* An open loft: floor, ceiling and back wall only, so the take comes in from the street and leaves for the river through glass. */}
    <Block at={[160, 3.75, -42]} size={[8, 0.1, 8]} />
    <Block at={[160, 7.05, -42]} size={[8, 0.1, 8]} />
    <Block at={[160, 5.4, -46]} size={[8, 3.2, 0.1]} />
    <Block at={[160, 4.4, -43.5]} size={[2.2, 0.08, 1]} />
    <Laptop position={[160, 4.44, -43.4]} />
  </>
);

const River = () => (
  <>
    <mesh geometry={box} material={water} position={[205, 0.05, 30]} scale={[60, 0.1, 60]} />
    <Block at={[205, 0.02, -6]} size={[60, 0.04, 5]} />
    <Block at={[205, 1, -3.4]} size={[60, 0.06, 0.06]} />
    <CoffeeCup steam position={[205, 1.03, -3.4]} />
    {[190, 200, 210, 220].map((x) => (
      <Block key={x} at={[x, 0.5, -3.4]} size={[0.06, 1, 0.06]} />
    ))}
  </>
);

const Dawn = () => (
  <>
    {Array.from({ length: 15 }, (_, i) => {
      const h = 30 + ((i * 37) % 61);
      return <Block key={i} at={[275 + (i % 5) * 16, h / 2, 70 + Math.floor(i / 5) * 30]} size={[12, h, 12]} />;
    })}
    <Block at={[250, 60, 80]} size={[14, 120, 14]} />
    <CoffeeCup steam position={[300.4, 0, 120.2]} />
  </>
);


/** Lamp posts beside the walk down from the desk to the river (02:00 to 04:40), so that stretch of the night is never a dark void. */
const LANE = [480, 520, 560, 600, 640].map((m) => {
  const { eye } = routeAt(m / NIGHT_MINUTES);
  return { x: eye.x + 3, z: eye.z - 2, lit: m === 520 || m === 600 };
});

const Lane = () => (
  <>
    {LANE.map(({ x, z, lit }) => (
      <group key={`${x}${z}`}>
        <Block at={[x, 2, z]} size={[0.12, 4, 0.12]} />
        <Block at={[x, 4.05, z]} size={[0.5, 0.12, 0.5]} material={glow} />
        {lit && <pointLight position={[x, 3.8, z]} color="#ffd9a0" intensity={40} distance={20} decay={2} />}
      </group>
    ))}
  </>
);

/** Where the armband rests: on a surface near the target, else on the ground below it. */
const ARMBAND_AT: Partial<Record<(typeof WAYPOINTS)[number]['place'], V3>> = {
  pitch: [0, 0.01, 0],
  tram: [48, 0, -20.4],
  street: [140, 0, -36],
  dawn: [300, 0, 120],
  bar: [89.9, 1.1, -32.25],
  desk: [160.4, 4.44, -43.3],
  river: [204.6, 0.04, -4.3],
};

const PLACES = { pitch: Pitch, tram: Tram, bar: Bar, street: Street, desk: Desk, river: River, dawn: Dawn };

export function GreyBox() {
  useEnvironment();
  const sky = useRef<THREE.HemisphereLight>(null);
  useFrame(({ scene }) => {
    if (sky.current && scene.background instanceof THREE.Color) sky.current.color.copy(scene.background);
  });
  return (
    <>
      <Block at={[150, -0.05, 0]} size={[500, 0.1, 400]} />
      <Lane />
      <hemisphereLight ref={sky} groundColor="#404048" intensity={2.5} />
      {WAYPOINTS.map((w) => {
        const Place = PLACES[w.place];
        return (
          <group key={w.place}>
            <Place />
            {/* Above what the camera looks at, not on the camera, so the near ground never glares. */}
            <pointLight position={[w.target[0], w.target[1] + 1.8, w.target[2]]} color="#ffd9a0" intensity={30} distance={25} decay={2} />
            <Armband position={ARMBAND_AT[w.place] ?? [...w.target]} />
          </group>
        );
      })}
    </>
  );
}
