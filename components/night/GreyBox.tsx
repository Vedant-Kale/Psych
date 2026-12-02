'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { WAYPOINTS } from '@/lib/night/route';
import { useEnvironment } from './kit';
import { Armband, CoffeeCup } from './Objects';
import { Bar, ARMBAND_IN_POCKET } from './places/Bar';
import { ARMBAND_ON_DESK, Desk, LAMP_LIGHT } from './places/Desk';
import { Lane } from './places/Lane';
import { ARMBAND_SPOT, Pitch } from './places/Pitch';
import { ARMBAND_ON_STEP, Street } from './places/Street';
import { Tram } from './places/Tram';

// Plain stand-ins for each place, so the camera's route can be felt before any art exists.
const box = new THREE.BoxGeometry(1, 1, 1);
const grey = new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 1 });
const water = new THREE.MeshStandardMaterial({ color: '#1a2633', roughness: 1 });

type V3 = [number, number, number];
type BoxProps = { at: V3; size: V3; material?: THREE.Material; rotate?: V3 };

function Block({ at, size, material = grey, rotate }: BoxProps) {
  return <mesh geometry={box} material={material} position={at} scale={size} rotation={rotate} />;
}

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


/** Where the armband rests: on a surface near the target, else on the ground below it. */
const ARMBAND_AT: Partial<Record<(typeof WAYPOINTS)[number]['place'], V3>> = {
  pitch: ARMBAND_SPOT, // on the team bench
  tram: [31.3, 0.825, -17.85], // on the shelter seat
  street: ARMBAND_ON_STEP,
  dawn: [300, 0, 120],
  bar: ARMBAND_IN_POCKET.position, // tucked in the apron's pocket
  desk: ARMBAND_ON_DESK,
  river: [204.6, 0.04, -4.3],
};

/** Armbands that are not simply standing on their edge. */
const ARMBAND_POSE: Partial<Record<(typeof WAYPOINTS)[number]['place'], { rotation: V3; scale: V3 }>> = { bar: ARMBAND_IN_POCKET };

/** Where a waypoint's own light sits when above the target would be wrong (the street target is a metre from a wall). */
const LIGHT_AT: Partial<Record<(typeof WAYPOINTS)[number]['place'], V3>> = { street: [131.6, 3.4, -37.6], desk: LAMP_LIGHT };

/** Places whose own light should be softer than the default. */
const LIGHT_LEVEL: Partial<Record<(typeof WAYPOINTS)[number]['place'], number>> = { desk: 6 };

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
            <pointLight position={LIGHT_AT[w.place] ?? [w.target[0], w.target[1] + 1.8, w.target[2]]} color="#ffd9a0" intensity={LIGHT_LEVEL[w.place] ?? 30} distance={25} decay={2} />
            <Armband position={ARMBAND_AT[w.place] ?? [...w.target]} {...ARMBAND_POSE[w.place]} />
          </group>
        );
      })}
    </>
  );
}
