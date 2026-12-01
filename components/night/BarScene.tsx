'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { stepDown, type Tier } from '@/lib/night/tiers';
import { coverView } from '@/lib/night/view';
import phone from '@/public/night/3d/phone/meta.json';
import wide from '@/public/night/3d/wide/meta.json';

const META = { phone, wide };
export type Layout = keyof typeof META;

/** The parts of bar.glb whose light is baked into a texture of the same name (assets/blender/export.py). */
const BAKED = ['room', 'counter', 'bottles', 'props'] as const;
/** Parts that are pure light: brighter than white, so the bloom makes them glow. */
const GLOW: Record<string, [number, number, number]> = { bulbs: [6, 3.2, 1.3], strips: [2.4, 1.15, 0.38] };

/**
 * Fetches the files itself rather than through a suspending hook: a failed download must end in the still picture,
 * not in an error report. Everything is freed again when the scene goes away.
 */
function Bar({ layout, onReady, onFail }: { layout: Layout; onReady: () => void; onFail: () => void }) {
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let live = true;
    let free = () => {};
    const base = `/night/3d/${layout}`;
    const textureLoader = new THREE.TextureLoader();
    Promise.all([new GLTFLoader().loadAsync(`${base}/bar.glb`), ...BAKED.map((name) => textureLoader.loadAsync(`${base}/${name}.webp`))])
      .then(([model, ...textures]) => {
        const materials = new Map<string, THREE.Material>();
        BAKED.forEach((name, i) => {
          const map = textures[i] as THREE.Texture;
          map.flipY = false; // glTF texture coordinates start at the top
          map.colorSpace = THREE.SRGBColorSpace;
          map.anisotropy = Math.min(8, anisotropy);
          // The texture already holds the finished picture: no lights, no second tone curve.
          materials.set(name, new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }));
        });
        for (const [name, rgb] of Object.entries(GLOW)) {
          materials.set(name, new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), toneMapped: false, side: THREE.DoubleSide }));
        }
        const root = (model as GLTF).scene;
        const geometries: THREE.BufferGeometry[] = [];
        root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.material = materials.get((o.material as THREE.Material).name) ?? o.material;
          geometries.push(o.geometry as THREE.BufferGeometry);
        });
        free = () => {
          geometries.forEach((g) => g.dispose());
          materials.forEach((m) => m.dispose());
          textures.forEach((t) => (t as THREE.Texture).dispose());
        };
        if (live) setScene(root);
        else free();
      })
      .catch(() => live && onFail());
    return () => {
      live = false;
      free();
    };
  }, [layout, anisotropy, onFail]);

  useEffect(() => {
    if (scene) onReady();
  }, [scene, onReady]);
  return scene && <primitive object={scene} />;
}

/**
 * Frames the scene like the still picture, then moves the visitor's head a little: with the pointer, with a slow
 * idle sway on touch screens, and forward as the hour scrolls by. Near things slide against far things: depth.
 */
function Head({ layout }: { layout: Layout }) {
  const size = useThree((s) => s.size);
  const meta = META[layout];
  const eye = useMemo(() => new THREE.Vector3(...(meta.eye as [number, number, number])), [meta]);
  const target = useMemo(() => new THREE.Vector3(...(meta.target as [number, number, number])), [meta]);
  const pointer = useRef({ x: 0, y: 0, moved: false });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1, moved: true };
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    const view = coverView(size.width, size.height, meta.aspect);
    camera.fov = meta.fov;
    camera.near = 0.1;
    camera.far = 20;
    camera.setViewOffset(view.fullWidth, view.fullHeight, view.x, view.y, size.width, size.height);
    camera.position.copy(eye);
    camera.lookAt(target);
  }, [get, size, meta, eye, target]);

  const wanted = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera: cam, clock, gl }, delta) => {
    const bar = gl.domElement.closest('section');
    // -1 as the hour comes up from below, 0 when it fills the screen, 1 as it leaves at the top.
    const passed = bar ? THREE.MathUtils.clamp(-bar.getBoundingClientRect().top / window.innerHeight, -1, 1) : 0;
    const t = clock.elapsedTime;
    const p = pointer.current;
    const x = p.moved ? p.x : Math.sin(t * 0.33) * 0.7;
    const y = p.moved ? p.y : Math.sin(t * 0.21) * 0.35;
    wanted.set(eye.x + x * 0.09, eye.y - y * 0.045 - Math.max(0, passed) * 0.1, eye.z - passed * 0.16);
    cam.position.lerp(wanted, 1 - Math.exp(-3 * Math.min(delta, 1 / 20)));
    cam.lookAt(target);
  });
  return null;
}

/** One frame-rate sample a second; asks for a lighter tier after three slow ones. */
function FrameRate({ tier, onTier }: { tier: Tier; onTier: (t: Tier) => void }) {
  const state = useRef({ since: 0, frames: 0, samples: [] as number[] });
  useFrame(() => {
    const now = performance.now();
    const s = state.current;
    if (!s.since || now - s.since > 2000) {
      // First frame, or a pause (hidden tab, scrolled away): start a fresh second.
      s.since = now;
      s.frames = 0;
      return;
    }
    s.frames++;
    if (now - s.since < 1000) return;
    s.samples.push((s.frames * 1000) / (now - s.since));
    s.since = now;
    s.frames = 0;
    const next = stepDown(tier, s.samples);
    if (next !== tier) {
      s.samples = [];
      onTier(next);
    }
  });
  return null;
}

export default function BarScene({
  layout,
  tier,
  active,
  onReady,
  onTier,
  onLost,
}: {
  layout: Layout;
  tier: Exclude<Tier, 'still'>;
  active: boolean;
  onReady: () => void;
  onTier: (t: Tier) => void;
  onLost: () => void;
}) {
  const sharp = tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1;
  return (
    <Canvas
      flat
      dpr={[1, sharp]}
      frameloop={active ? 'always' : 'never'}
      gl={{ antialias: tier === 'low', powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })}
      style={{ pointerEvents: 'none' }}
    >
      <color attach="background" args={['#0b0a08']} />
      <Bar key={layout} layout={layout} onReady={onReady} onFail={onLost} />
      <Head layout={layout} />
      <FrameRate tier={tier} onTier={onTier} />
      {tier !== 'low' && (
        <EffectComposer multisampling={tier === 'high' ? 4 : 2}>
          <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1} />
          <Vignette offset={0.28} darkness={0.45} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
