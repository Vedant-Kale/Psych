import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Amber Noir: near-black surfaces, one warm light, glass, wood and brass. Shared by every place and object. */

/** A tiny woven-cloth bump, drawn once. Server renders have no document, so they get plain cloth. */
function weave() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 32; i += 2) {
    for (let j = 0; j < 32; j += 2) {
      g.fillStyle = (i + j) % 4 === 0 ? '#bbb' : '#444';
      g.fillRect(i, j, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  return t;
}

const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const cloth = weave();

export const wood = std('#6b4423', 0.55);
export const darkWood = std('#2a1a10', 0.5);
export const brass = std('#a88433', 1, 1);
brass.roughness = 0.32;
export const wornBrass = std('#e0c070', 1, 1);
wornBrass.roughness = 0.16;
export const glass = new THREE.MeshPhysicalMaterial({
  color: '#dfe9ee', roughness: 0.04, ior: 1.5, transparent: true, opacity: 0.28, depthWrite: false, envMapIntensity: 1.5,
});
export const fabric = std('#c98a2b', 1, 0, cloth ? { bumpMap: cloth, bumpScale: 0.6 } : {});
export const steel = std('#8d9096', 0.35, 1);
export const silver = std('#b9bcc2', 0.34, 1);
export const concrete = std('#4a4a4d', 1);
export const grass = std('#1f3a22', 1);
export const water = std('#0b1a26', 0.08, 0.6);
export const glowWarm = std('#222222', 1, 0, { emissive: '#ffd9a0', emissiveIntensity: 3 });
export const glowCool = std('#222222', 1, 0, { emissive: '#9fc8ff', emissiveIntensity: 3 });
export const screen = new THREE.MeshBasicMaterial({ color: '#0c0e12', toneMapped: false });

/** One PMREM room environment so metal, glass and brass have something to reflect. Call once inside the canvas. */
export function useEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    // eslint-disable-next-line react-hooks/immutability -- the r3f scene is meant to be mutated; there is no setter
    scene.environment = target.texture;
    scene.environmentIntensity = 0.35; // it is night: reflections stay dim
    room.dispose();
    pmrem.dispose();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene]);
}
