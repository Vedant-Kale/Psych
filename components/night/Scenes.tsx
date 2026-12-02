'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, Vignette } from '@react-three/postprocessing';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { DepthOfFieldEffect } from 'postprocessing';
import * as THREE from 'three';
import { hours } from '@/lib/night/hours';
import { journey } from '@/lib/night/journey';
import { loadMesh } from '@/lib/night/mesh';
import { stepDown, type Tier } from '@/lib/night/tiers';
import { coverView, seatMatrix } from '@/lib/night/view';
import { nightProgress } from './scroll';

export type Layout = 'wide' | 'phone';

/** Written beside each scene's files by assets/blender/export.py. */
type Meta = {
  eye: [number, number, number];
  target: [number, number, number];
  fov: number;
  aspect: number;
  groups: string[];
  /** Parts whose texture is the seat's own view of them. */
  projected: string[];
  glow: Record<string, [number, number, number]>;
};

/** A scene in memory: its objects, its camera and the colours to dim as night closes over the camera. */
type Loaded = { meta: Meta; root: THREE.Group; paints: { color: THREE.Color; lit: THREE.Color }[]; free: () => void };

const NIGHT = '#05060a';

/** Paints a part with the picture the seat saw of it, looked up per pixel from where that pixel is in the scene. */
function seenFromSeat(meta: Meta, map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { map: { value: map }, seat: { value: seatMatrix(meta) }, tint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `uniform mat4 seat; varying vec4 vSeat;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vSeat = seat * world;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; varying vec4 vSeat;
      void main() {
        vec2 at = vSeat.xy / vSeat.w * 0.5 + 0.5;
        gl_FragColor = vec4(texture2D(map, vec2(at.x, 1.0 - at.y)).rgb * tint, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Fetches one hour: geometry and small textures first, so something true shows quickly, then the full textures.
 * A failed download is reported, never thrown. Everything is freed when the take has moved well past.
 */
function useScene(base: string, anisotropy: number, onFail: () => void, onSharp: () => void) {
  const [scene, setScene] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    const owned: { dispose: () => void }[] = [];
    const free = () => owned.splice(0).forEach((o) => o.dispose());
    const loader = new THREE.TextureLoader();
    const texture = async (url: string) => {
      const map = await loader.loadAsync(url);
      map.flipY = false;
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, anisotropy);
      owned.push(map);
      return map;
    };

    (async () => {
      const response = await fetch(`${base}/meta.json`);
      if (!response.ok) throw new Error(`${base}: ${response.status}`);
      const meta = (await response.json()) as Meta;
      const [parts, ...low] = await Promise.all([loadMesh(`${base}/mesh.bin`), ...meta.groups.map((g) => texture(`${base}/${g}.low.webp`))]);
      if (!live) return free();
      const root = new THREE.Group();
      const paints: Loaded['paints'] = [];
      const textured = new Map<string, (map: THREE.Texture) => THREE.Texture | null>(); // swaps in a map, returns the old one
      for (const part of parts) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(part.uvs, 2, true));
        geometry.setIndex(new THREE.BufferAttribute(part.index, 1));
        // A baked texture already holds the finished picture; a glowing part is brighter than white, so it blooms.
        const glow = meta.glow[part.name];
        const group = meta.groups.indexOf(part.name);
        let material: THREE.Material;
        let color: THREE.Color;
        if (meta.projected.includes(part.name)) {
          const seen = seenFromSeat(meta, low[group]!);
          material = seen;
          color = seen.uniforms.tint!.value as THREE.Color;
          textured.set(part.name, (map) => {
            const old = seen.uniforms.map!.value as THREE.Texture;
            seen.uniforms.map!.value = map;
            return old;
          });
        } else {
          const basic = new THREE.MeshBasicMaterial({ map: group >= 0 ? low[group]! : null, toneMapped: false, side: THREE.DoubleSide });
          if (glow) basic.color.setRGB(...glow);
          material = basic;
          color = basic.color;
          if (group >= 0) {
            textured.set(part.name, (map) => {
              const old = basic.map;
              basic.map = map;
              return old;
            });
          }
        }
        owned.push(geometry, material);
        paints.push({ color, lit: color.clone() });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        root.add(mesh);
      }
      setScene({ meta, root, paints, free });

      for (const name of meta.groups) {
        const full = await texture(`${base}/${name}.webp`);
        if (!live) return free();
        textured.get(name)?.(full)?.dispose();
      }
      onSharp();
    })().catch(() => live && onFail());

    return () => {
      live = false;
      free();
    };
  }, [base, anisotropy, onFail, onSharp]);

  return scene;
}

function Hour({ index, layout, current, onLoad, onSharp, onFail }: {
  index: number;
  layout: Layout;
  current: boolean;
  onLoad: (index: number, scene: Loaded | null) => void;
  onSharp: (index: number) => void;
  onFail: () => void;
}) {
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const sharp = useCallback(() => onSharp(index), [index, onSharp]);
  const scene = useScene(`/night/3d/${hours[index]!.art}/${layout}`, anisotropy, onFail, sharp);
  useEffect(() => {
    if (!scene) return;
    onLoad(index, scene);
    return () => onLoad(index, null);
  }, [index, scene, onLoad]);
  return scene && <primitive object={scene.root} visible={current} />;
}

/** One frame-rate sample a second; asks for a lighter tier after three slow ones. */
function frameRate(state: { since: number; frames: number; samples: number[] }, tier: Tier): Tier {
  const now = performance.now();
  if (!state.since || now - state.since > 2000) {
    // First frame, or a pause (hidden tab): start a fresh second.
    state.since = now;
    state.frames = 0;
    return tier;
  }
  state.frames++;
  if (now - state.since < 1000) return tier;
  state.samples.push((state.frames * 1000) / (now - state.since));
  state.since = now;
  state.frames = 0;
  const next = stepDown(tier, state.samples);
  if (next !== tier) state.samples = [];
  return next;
}

/**
 * The one camera. It follows the time of night (scroll and clock) along the journey, and moves the visitor's head a
 * little with the mouse or a slow idle sway, so near things slide against far ones.
 */
function Take({ layout, tier, onShow, onTier, onFail, focus }: Props & { focus: RefObject<DepthOfFieldEffect | null> }) {
  const [current, setCurrent] = useState(() => journey(nightProgress() ?? 0).set);
  const [sharp, setSharp] = useState<ReadonlySet<number>>(new Set());
  const loaded = useRef(new Map<number, Loaded>());
  const shown = useRef<string | null>(null);
  const pointer = useRef({ x: 0, y: 0, moved: false });
  const rate = useRef({ since: 0, frames: 0, samples: [] as number[] });
  const working = useRef({ eye: new THREE.Vector3(), target: new THREE.Vector3(), forward: new THREE.Vector3(), head: new THREE.Vector3(), framed: '' });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1, moved: true };
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  const onLoad = useCallback((index: number, scene: Loaded | null) => {
    if (scene) loaded.current.set(index, scene);
    else loaded.current.delete(index);
  }, []);
  const onSharp = useCallback((index: number) => setSharp((s) => new Set(s).add(index)), []);

  useFrame(({ camera, clock, size }, delta) => {
    const next = frameRate(rate.current, tier);
    if (next !== tier) onTier(next);

    const at = nightProgress();
    if (at === null) return;
    const step = journey(at);
    if (step.set !== current) setCurrent(step.set);
    const scene = loaded.current.get(step.set);
    const name = scene && step.set === current ? hours[step.set]!.art : null;
    if (name !== shown.current) {
      shown.current = name;
      onShow(name);
    }
    if (!scene) return;

    // Frame exactly as the still picture is framed, then move from that seat.
    const scratch = working.current;
    const lens = camera as THREE.PerspectiveCamera;
    const framed = `${step.set} ${size.width}x${size.height}`;
    const arrived = scratch.framed !== framed;
    if (arrived) {
      scratch.framed = framed;
      const view = coverView(size.width, size.height, scene.meta.aspect);
      lens.fov = scene.meta.fov;
      lens.near = 0.05;
      lens.far = 1200;
      lens.setViewOffset(view.fullWidth, view.fullHeight, view.x, view.y, size.width, size.height);
    }
    scratch.eye.set(...scene.meta.eye);
    scratch.target.set(...scene.meta.target);
    scratch.forward.subVectors(scratch.target, scratch.eye);
    const reach = Math.min(scratch.forward.length(), 4);
    scratch.forward.normalize();
    const p = pointer.current;
    const t = clock.elapsedTime;
    const x = p.moved ? p.x : Math.sin(t * 0.33) * 0.7;
    const y = p.moved ? p.y : Math.sin(t * 0.21) * 0.35;
    const head = scratch.head
      .copy(scratch.eye)
      .addScaledVector(scratch.forward, step.move * reach * 0.2);
    head.x += x * reach * 0.045;
    head.y += -y * reach * 0.022 + Math.abs(step.move) * reach * 0.025;
    if (arrived) lens.position.copy(head);
    else lens.position.lerp(head, 1 - Math.exp(-4 * Math.min(delta, 1 / 20)));
    lens.lookAt(scratch.target);
    focus.current?.target?.copy(scratch.target);

    for (const { color, lit } of scene.paints) color.copy(lit).multiplyScalar(1 - step.dark);
  });

  // The hour on screen first; its neighbours once it is sharp, so the first picture never waits for them.
  const mounted = hours.map((_, i) => i).filter((i) => i === current || (Math.abs(i - current) === 1 && sharp.has(current)));
  return mounted.map((i) => <Hour key={i} index={i} layout={layout} current={i === current} onLoad={onLoad} onSharp={onSharp} onFail={onFail} />);
}

type Props = {
  layout: Layout;
  tier: Tier;
  onShow: (scene: string | null) => void;
  onTier: (t: Tier) => void;
  onFail: () => void;
};

export default function Scenes(props: Props) {
  const { tier, onFail } = props;
  const focus = useRef<DepthOfFieldEffect>(null);
  const dpr = tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1;
  return (
    <Canvas
      flat
      dpr={[1, dpr]}
      gl={{ antialias: tier === 'low', powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onFail, { once: true })}
      style={{ pointerEvents: 'none' }}
    >
      <color attach="background" args={[NIGHT]} />
      <Take key={props.layout} {...props} focus={focus} />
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
