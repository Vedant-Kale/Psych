'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dogGait, dogHere } from '@/lib/night/beats';
import { NIGHT_MINUTES } from '@/lib/night/clock';
import { at, minutesNow, part, smoothstep } from './places/shared';

/**
 * His dog: a friendly golden retriever, facing +z, standing on y = 0. Round, soft shapes, floppy ears, a short blunt muzzle, big
 * dark eyes and a feathery wagging tail, so it can never be read as a wolf.
 */
const GOLD = '#d9a04a';
const CREAM = '#ecca86';
const EAR = '#b87a2e';

const flat = (c: string) => () => c;
const ball = (r: number, x: number, y: number, z: number, s: [number, number, number], c: string) =>
  part(new THREE.SphereGeometry(r, 14, 10), at(x, y, z, 0, 0, 0, s), flat(c));
/** A capsule from a to b. */
function bone(a: [number, number, number], b: [number, number, number], r: number, c: string | ((x: number, y: number, z: number) => string)) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 4, 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return part(g, at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), typeof c === 'function' ? c : flat(c));
}

const bodyGeo = mergeGeometries([
  bone([0, 0.46, -0.24], [0, 0.46, 0.28], 0.185, (_x, y) => (y < 0.33 ? CREAM : GOLD)), // barrel, paler belly
  ball(0.2, 0, 0.47, -0.26, [1, 1.02, 1], GOLD), // hindquarters
  ball(0.185, 0, 0.45, 0.27, [1, 1.05, 1], CREAM), // deep, fluffy chest
  bone([0, 0.5, 0.3], [0, 0.68, 0.42], 0.12, GOLD), // neck
  ball(0.075, 0.1, 0.34, -0.3, [0.8, 1.5, 1.3], GOLD), // thighs
  ball(0.075, -0.1, 0.34, -0.3, [0.8, 1.5, 1.3], GOLD),
])!;

const headGeo = mergeGeometries([
  ball(0.122, 0, 0, 0, [1, 0.96, 1.04], GOLD), // skull
  ball(0.07, 0, -0.045, 0.13, [0.95, 0.78, 1.25], CREAM), // short, soft muzzle
  ball(0.027, 0, -0.012, 0.21, [1.15, 0.85, 0.9], '#1b1210'), // nose
  ball(0.022, 0.058, 0.04, 0.09, [1, 1.1, 0.7], '#241309'), // eyes: big, dark, kind
  ball(0.022, -0.058, 0.04, 0.09, [1, 1.1, 0.7], '#241309'),
  ball(0.007, 0.064, 0.051, 0.104, [1, 1, 1], '#ffffff'), // a glint in each
  ball(0.007, -0.052, 0.051, 0.104, [1, 1, 1], '#ffffff'),
  ball(0.085, 0.112, -0.03, -0.012, [0.32, 1.1, 0.8], EAR), // soft ears, folded and hanging
  ball(0.085, -0.112, -0.03, -0.012, [0.32, 1.1, 0.8], EAR),
  ball(0.022, 0, -0.1, 0.15, [1.2, 0.5, 1.8], '#e47f8c'), // tongue, out in a happy pant
])!;

const legGeo = mergeGeometries([
  bone([0, -0.02, 0], [0, -0.28, 0.01], 0.062, (_x, y) => (y < -0.18 ? CREAM : GOLD)),
  ball(0.06, 0, -0.32, 0.03, [1, 0.7, 1.35], CREAM), // paw
])!;

const tailGeo = mergeGeometries([
  bone([0, 0, 0], [0, 0.25, 0], 0.045, GOLD),
  ball(0.06, 0, 0.16, 0, [0.9, 2.3, 0.85], CREAM), // the long feathery plume
])!;

const fur = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, vertexColors: true, emissive: '#3a2410', emissiveIntensity: 0.55 });

/** The dog stays ahead of him and a little to the left, by this much (metres). */
const AHEAD = 5;
const LEFT = 0.55;
const GROUND = 0.075;
/** The promenade rail is at z = -0.3: never walk the dog into the river. */
const BANK_Z = -1.9;

/** The dog follows the route's heading, leaning toward wherever the camera looks (up to this much) so it stays in frame. */
const BIAS = 0.31;
const heading = new THREE.Vector3(0, 0, 1);
const want = new THREE.Vector3();
const view = new THREE.Vector3();
const last = new THREE.Vector3();
const path = { a: 0 };

export function Dog() {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Mesh | null)[]>([]);
  const state = useRef({ speed: 0, ready: false });
  const legPivots = useMemo(
    () => [
      { x: 0.12, z: 0.27, y: 0.36, sign: 1 }, // front left
      { x: -0.12, z: 0.27, y: 0.36, sign: -1 }, // front right
      { x: 0.12, z: -0.3, y: 0.34, sign: -1 }, // back left
      { x: -0.12, z: -0.3, y: 0.34, sign: 1 }, // back right
    ],
    [],
  );

  useFrame(({ camera, clock }, delta) => {
    const g = root.current;
    const h = head.current;
    if (!g || !h) return;
    const t = clock.elapsedTime;
    const m = minutesNow(t);
    const p = m / NIGHT_MINUTES;
    g.visible = dogHere(p); // meshes only: lights are never toggled
    if (!g.visible) {
      state.current.ready = false;
      state.current.speed = 0;
      return;
    }

    // He walks forward, so the dog's heading is the camera's own motion (flipped if he scrolls back); it keeps its last heading while he stands still.
    const st = state.current;
    view.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const seen = Math.atan2(view.x, view.z);
    if (!st.ready) {
      last.copy(camera.position); // first visible frame: no stride spike
      path.a = seen;
      heading.set(Math.sin(seen), 0, Math.cos(seen));
    }
    want.set(camera.position.x - last.x, 0, camera.position.z - last.z);
    if (want.lengthSq() > 1e-8) {
      want.normalize();
      const moved = Math.atan2(want.x, want.z);
      const back = Math.cos(moved - path.a) < 0; // scrolling back: keep facing the way he was walking
      path.a = back ? moved + Math.PI : moved;
    }
    const turn0 = Math.atan2(Math.sin(seen - path.a), Math.cos(seen - path.a));
    const to = path.a + THREE.MathUtils.clamp(turn0, -BIAS, BIAS) * (1 - smoothstep(716, 750, m));
    want.set(Math.sin(to), 0, Math.cos(to));
    heading.lerp(want, 1 - Math.exp(-5 * Math.min(delta, 0.1))).normalize();

    // At about 05:30 it looks back up at him and leans in.
    const look = smoothstep(664, 684, m) * (1 - smoothstep(698, 718, m));
    const ahead = AHEAD - 1.1 * look;
    const left = LEFT - 0.3 * look;
    const x = camera.position.x + heading.x * ahead + heading.z * left;
    let z = camera.position.z + heading.z * ahead - heading.x * left;
    if (x > 186 && z > BANK_Z) z = BANK_Z;

    // How fast he is walking, smoothed, decides how much of a trot it is.
    st.speed += (Math.min(last.distanceTo(camera.position) / Math.max(delta, 1e-3), 3) - st.speed) * (1 - Math.exp(-6 * delta));
    st.ready = true;
    last.copy(camera.position);
    const stride = smoothstep(0.05, 0.8, st.speed);

    const gait = dogGait(t);
    const phase = (Math.PI * 2 * t) / 0.5;
    let yaw = Math.atan2(heading.x, heading.z);
    // Local frame of the dog, to know where the camera is from its head.
    const dx = camera.position.x - x;
    const dz = camera.position.z - z;
    const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const toward = Math.atan2(lx, lz);
    const turn = THREE.MathUtils.clamp(toward, -2.6, 2.6);
    yaw += look * turn * 1.0;
    g.position.set(x, GROUND + gait.bob * (0.35 + 0.65 * stride), z);
    g.rotation.y = yaw;
    g.rotation.z = look * -0.05 * Math.sign(lx); // a lean toward him

    for (let i = 0; i < 4; i++) {
      const leg = legs.current[i];
      if (leg) leg.rotation.x = legPivots[i]!.sign * 0.55 * stride * Math.sin(phase);
    }
    if (tail.current) tail.current.rotation.y = gait.tail * (1.1 + look * 0.6);
    // Head: a gentle tilt as it trots; looks back and up at him when it is time.
    const lookYaw = THREE.MathUtils.clamp(turn * 0.1, -1.2, 1.2);
    const horizontal = Math.hypot(lx, lz);
    const lookUp = THREE.MathUtils.clamp(Math.atan2(camera.position.y - (GROUND + 0.7), Math.max(horizontal, 0.5)) + 0.3, 0, 0.95);
    h.rotation.set(-look * lookUp, look * lookYaw, gait.head * (1 - look) + look * 0.3 * Math.sign(lx || 1), 'YXZ');
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={bodyGeo} material={fur} />
      <group ref={head} position={[0, 0.72, 0.46]}>
        <mesh geometry={headGeo} material={fur} />
      </group>
      <group ref={tail} position={[0, 0.52, -0.45]}>
        <mesh geometry={tailGeo} material={fur} rotation={[-1.1, 0, 0]} />
      </group>
      {legPivots.map((l, i) => (
        <group key={i} position={[l.x, l.y, l.z]}>
          <mesh ref={(m) => { legs.current[i] = m; }} geometry={legGeo} material={fur} />
        </group>
      ))}
    </group>
  );
}
