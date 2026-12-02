'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { WAYPOINTS } from '@/lib/night/route';
import { useEnvironment } from './kit';
import { Dog } from './Dog';
import { Armband } from './Objects';
import { Bar, ARMBAND_IN_POCKET } from './places/Bar';
import { ARMBAND_ON_DESK, Desk, LAMP_LIGHT } from './places/Desk';
import { Lane } from './places/Lane';
import { ARMBAND_SPOT, Pitch } from './places/Pitch';
import { ARMBAND_ON_STEP, Street } from './places/Street';
import { Tram } from './places/Tram';
import { Dawn } from './places/Dawn';
import { ARMBAND_ON_BENCH, RAIL_BAND, RIVER_LAMP, River } from './places/River';
import { minutesNow, smoothstep } from './places/shared';

// The one shared box and grey material, used by the few plain blocks the places still lean on.
const box = new THREE.BoxGeometry(1, 1, 1);
const grey = new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 1 });
// The world's ground is a dark verge of path, park and river bank, so it never shows as a grey band at the horizon.
const verge = new THREE.MeshStandardMaterial({ color: '#1b2220', roughness: 1 });

type V3 = [number, number, number];
type BoxProps = { at: V3; size: V3; material?: THREE.Material; rotate?: V3 };

function Block({ at, size, material = grey, rotate }: BoxProps) {
  return <mesh geometry={box} material={material} position={at} scale={size} rotation={rotate} />;
}

/** Where the armband rests: on a surface near the target, else on the ground below it. */
const ARMBAND_AT: Partial<Record<(typeof WAYPOINTS)[number]['place'], V3>> = {
  pitch: ARMBAND_SPOT, // on the team bench
  tram: [31.3, 0.825, -17.85], // on the shelter seat
  street: ARMBAND_ON_STEP,
  dawn: RAIL_BAND, // on the rail, beside the cup
  bar: ARMBAND_IN_POCKET.position, // tucked in the apron's pocket
  desk: ARMBAND_ON_DESK,
  river: ARMBAND_ON_BENCH, // on the bench by the water
};

/** Armbands that are not simply standing on their edge. */
const ARMBAND_POSE: Partial<Record<(typeof WAYPOINTS)[number]['place'], { rotation: V3; scale: V3 }>> = { bar: ARMBAND_IN_POCKET };

/** Where a waypoint's own light sits when above the target would be wrong (the street target is a metre from a wall). */
const LIGHT_AT: Partial<Record<(typeof WAYPOINTS)[number]['place'], V3>> = { street: [131.6, 3.4, -37.6], desk: LAMP_LIGHT, river: RIVER_LAMP, dawn: [222.4, 2.4, -2.6] };

/** Places whose own light should be softer than the default. */
const LIGHT_LEVEL: Partial<Record<(typeof WAYPOINTS)[number]['place'], number>> = { desk: 6, dawn: 7 };

const MIST = new THREE.Color('#8896a8');

const PLACES = { pitch: Pitch, tram: Tram, bar: Bar, street: Street, desk: Desk, river: River, dawn: Dawn };

export function World3D() {
  useEnvironment();
  const sky = useRef<THREE.HemisphereLight>(null);
  const mist = useRef<THREE.Fog>(null);
  useFrame(({ scene, clock }) => {
    if (!(scene.background instanceof THREE.Color)) return;
    if (sky.current) sky.current.color.copy(scene.background);
    const fog = mist.current;
    if (fog) {
      // Mist rises as he reaches the river (04:00 to 05:00), then thins to a haze that layers the skyline at dawn.
      const m = minutesNow(clock.elapsedTime);
      const k = smoothstep(590, 650, m);
      const haze = smoothstep(700, 780, m);
      fog.near = 1000 + (3 - 1000) * k + (40 - 3) * haze * k;
      fog.far = 3000 + (115 - 3000) * k + (560 - 115) * haze * k;
      fog.color.copy(scene.background).lerp(MIST, 0.35 * k * (1 - haze));
    }
  });
  return (
    <>
      <Block at={[150, -0.05, 250]} size={[900, 0.1, 900]} material={verge} />
      <fog ref={mist} attach="fog" args={['#05060a', 1000, 3000]} />
      <Dog />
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
