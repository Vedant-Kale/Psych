'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { WAYPOINTS } from '@/lib/night/route';

// Plain stand-ins for each place, so the camera's route can be felt before any art exists.
const box = new THREE.BoxGeometry(1, 1, 1);
const grey = new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 1 });
const room = new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 1, side: THREE.BackSide });
const water = new THREE.MeshStandardMaterial({ color: '#1a2633', roughness: 1 });
const glow = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#ffd9a0', emissiveIntensity: 3 });
const armband = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#e8b04a', emissiveIntensity: 3 });
const ring = new THREE.TorusGeometry(0.06, 0.015, 8, 16);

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
  </>
);

const Street = () => (
  <>
    {[0, 1, 2, 3, 4].flatMap((i) =>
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
    <Block at={[160, 5.4, -42]} size={[8, 3.2, 8]} material={room} />
    <Block at={[160, 4.4, -43.5]} size={[2.2, 0.08, 1]} />
    <Block at={[160, 4.9, -43.9]} size={[0.6, 0.4, 0.02]} material={glow} rotate={[-0.2, 0, 0]} />
    <Block at={[160, 4.46, -43.3]} size={[0.6, 0.02, 0.4]} />
  </>
);

const River = () => (
  <>
    <mesh geometry={box} material={water} position={[205, -0.5, 30]} scale={[60, 0.1, 60]} />
    <Block at={[205, 0.02, -6]} size={[60, 0.04, 5]} />
    <Block at={[205, 1, -3.4]} size={[60, 0.06, 0.06]} />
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
    <Block at={[255, 60, 45]} size={[14, 120, 14]} />
  </>
);

const PLACES = { pitch: Pitch, tram: Tram, bar: Bar, street: Street, desk: Desk, river: River, dawn: Dawn };

export function GreyBox() {
  const sky = useRef<THREE.HemisphereLight>(null);
  useFrame(({ scene }) => {
    if (sky.current && scene.background instanceof THREE.Color) sky.current.color.copy(scene.background);
  });
  return (
    <>
      <Block at={[150, -0.05, 0]} size={[500, 0.1, 400]} />
      <hemisphereLight ref={sky} groundColor="#404048" intensity={2.5} />
      {WAYPOINTS.map((w) => {
        const Place = PLACES[w.place];
        return (
          <group key={w.place}>
            <Place />
            <pointLight position={[w.eye[0], w.eye[1] + 1.5, w.eye[2]]} color="#ffd9a0" intensity={400} distance={60} decay={2} />
            <mesh geometry={ring} material={armband} position={w.target} />
          </group>
        );
      })}
    </>
  );
}
