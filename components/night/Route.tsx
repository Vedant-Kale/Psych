'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useEffect, useRef, type RefObject } from 'react';
import type { DepthOfFieldEffect } from 'postprocessing';
import * as THREE from 'three';
import { clockAt } from '@/lib/night/clock';
import { hours } from '@/lib/night/hours';
import { routeAt, skyAt } from '@/lib/night/route';
import { frameRate } from './frameRate';
import { GreyBox } from './GreyBox';
import { nightProgress } from './scroll';
import type { Props } from './Scenes';

/** The one camera: scroll picks a point on the route and the camera glides after it. */
function Glide({ layout, tier, onShow, onTier, focus }: Props & { focus: RefObject<DepthOfFieldEffect | null> }) {
  const shown = useRef<string | null>(null);
  const rate = useRef({ since: 0, frames: 0, samples: [] as number[] });
  // A turn of the phone clears what World shows, so announce the hour again.
  useEffect(() => {
    shown.current = null;
  }, [layout]);
  const held = useRef({ eye: new THREE.Vector3(), look: new THREE.Vector3(), started: false });

  useFrame(({ camera, scene }, delta) => {
    const next = frameRate(rate.current, tier);
    if (next !== tier) onTier(next);

    const raw = nightProgress();
    const progress = Number.isFinite(raw) ? raw! : 0;
    const want = routeAt(progress);
    const now = held.current;
    if (!now.started) {
      now.started = true;
      now.eye.copy(want.eye);
      now.look.copy(want.target);
    } else {
      const dt = Math.min(delta, 1 / 20);
      for (const k of ['x', 'y', 'z'] as const) {
        now.eye[k] = THREE.MathUtils.damp(now.eye[k], want.eye[k], 4, dt);
        now.look[k] = THREE.MathUtils.damp(now.look[k], want.target[k], 4, dt);
      }
    }
    camera.position.copy(now.eye);
    camera.lookAt(now.look);
    focus.current?.target?.copy(now.look);

    const sky = skyAt(progress);
    if (scene.background instanceof THREE.Color) scene.background.copy(sky);
    else scene.background = sky;

    const art = hours[clockAt(progress).index]!.art;
    if (art !== shown.current) {
      shown.current = art;
      onShow(art);
    }
  });
  return null;
}

export default function Route(props: Props) {
  const { tier, onFail } = props;
  const focus = useRef<DepthOfFieldEffect>(null);
  const dpr = tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1;
  return (
    <Canvas
      flat
      dpr={[1, dpr]}
      camera={{ fov: 50, near: 0.05, far: 1000 }}
      gl={{ antialias: tier === 'low', powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onFail, { once: true })}
      style={{ pointerEvents: 'none' }}
    >
      <Glide {...props} focus={focus} />
      <GreyBox />
      {tier !== 'low' && (
        <EffectComposer multisampling={tier === 'high' ? 4 : 2}>
          <DepthOfField ref={focus} target={[0, 0, 0]} worldFocusRange={2.5} bokehScale={1.6} />
          <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.85} radius={0.8} />
          <Vignette offset={0.28} darkness={0.42} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
