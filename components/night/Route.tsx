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
import { World3D } from './World3D';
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
  const held = useRef({ p: 0, started: false });

  // The composer renders several passes a frame; reset the counters once per frame, first, so renderer.info covers the whole frame.
  useFrame(({ gl }) => gl.info.reset(), -1000);

  useFrame(({ camera, scene }, delta) => {
    const next = frameRate(rate.current, tier);
    if (next !== tier) onTier(next);

    const raw = nightProgress();
    const progress = Number.isFinite(raw) ? raw! : 0;
    // Glide along the route itself, so a jump of the clock flies the curve rather than cutting through the world.
    const now = held.current;
    now.p = now.started ? THREE.MathUtils.damp(now.p, progress, 4, Math.min(delta, 1 / 20)) : progress;
    now.started = true;
    const at = routeAt(now.p);
    camera.position.copy(at.eye);
    camera.lookAt(at.target);
    focus.current?.target?.copy(at.target);

    const sky = skyAt(now.p);
    if (scene.background instanceof THREE.Color) scene.background.copy(sky);
    else scene.background = sky;

    const art = hours[clockAt(now.p).index]!.art;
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
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onFail, { once: true });
        gl.info.autoReset = false; // reset per frame in Glide, not per render pass
        // The e2e budget guard reads this live (calls, triangles) rather than a copy.
        if (new URLSearchParams(location.search).has('route')) (window as unknown as { __nightInfo?: unknown }).__nightInfo = gl.info;
      }}
      style={{ pointerEvents: 'none' }}
    >
      <Glide {...props} focus={focus} />
      <World3D />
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
