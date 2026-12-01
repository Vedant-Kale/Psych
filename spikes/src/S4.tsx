import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { dpr, FpsProbe, reducedMotion } from './common';
import { Post } from './Post';

/** A bottle: lathe profile (stand-in for the bar's hero object). */
const PROFILE = new THREE.Path()
  .moveTo(0, 0)
  .lineTo(0.31, 0)
  .quadraticCurveTo(0.34, 0, 0.34, 0.04)
  .lineTo(0.34, 0.86)
  .bezierCurveTo(0.34, 1.07, 0.12, 1.08, 0.115, 1.26) // rounded shoulder into the neck
  .lineTo(0.11, 1.53)
  .quadraticCurveTo(0.135, 1.545, 0.13, 1.57)
  .quadraticCurveTo(0.13, 1.6, 0.1, 1.6)
  .lineTo(0, 1.6);
const BOTTLE = new THREE.LatheGeometry(PROFILE.getPoints(24), 128);

const frag = /* glsl */ `
  uniform float uProgress, uCrossfade, uDpr; uniform vec3 uLight;
  varying vec3 vN, vWorld, vView;
  float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // Hatch lines with one pixel of softness on each side, so they neither stair-step nor shimmer.
  float lines(vec2 p, float spacing, float width){
    float u = p.x / (spacing * uDpr);
    float w = fwidth(u);
    return 1. - smoothstep(width - w, width + w, abs(fract(u) - .5));
  }
  void main(){
    vec3 N = normalize(vN), V = normalize(vView), L = normalize(uLight);
    float ndl = max(dot(N, L), 0.);
    // Lit pass: amber glass-ish.
    vec3 lit = vec3(.85, .45, .12) * (.12 + .88 * ndl) + pow(max(dot(reflect(-L, N), V), 0.), 48.) * vec3(1., .9, .7);
    // Ink pass: paper, tone hatching in screen space, fresnel edge as the outline.
    vec2 sp = gl_FragCoord.xy;
    float ink = 0.;
    ink = max(ink, lines(vec2(sp.x + sp.y, 0.), 4.5, .17) * (1. - smoothstep(.8, .9, ndl)));
    ink = max(ink, lines(vec2(sp.x - sp.y, 0.), 4.5, .17) * (1. - smoothstep(.4, .5, ndl)));
    ink = max(ink, lines(vec2(sp.x, 0.), 3., .2) * (1. - smoothstep(.15, .25, ndl)));
    ink = max(ink, smoothstep(.55, .65, 1. - abs(dot(N, V))));
    vec3 inked = mix(vec3(.86, .82, .73), vec3(.07, .05, .04), ink);
    // Dissolve: noise mask driven by progress, with a hot amber burn edge that the bloom picks up.
    float n = noise(vWorld * 4.) * .75 + noise(vWorld * 11.) * .25;
    float t = uProgress * 1.1 - .05;
    float aa = fwidth(n);
    vec3 c = mix(lit, inked, smoothstep(t - aa, t + aa, n));
    c += vec3(1.4, .6, .15) * (1. - smoothstep(0., .035, abs(n - t))) * step(.01, uProgress) * step(uProgress, .99);
    if (uCrossfade > .5) c = mix(inked, lit, uProgress); // reduced motion: plain crossfade
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;
const vert = /* glsl */ `
  varying vec3 vN, vWorld, vView;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.);
    vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vView = cameraPosition - w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

function Bottle({ value, auto }: { value: number; auto: boolean }) {
  const uniforms = useMemo(() => ({ uProgress: { value: 0 }, uCrossfade: { value: reducedMotion ? 1 : 0 }, uLight: { value: new THREE.Vector3(2, 3, 2) }, uDpr: { value: 1 } }), []);
  // Pushed out along the surface normal, so the ink line has the same width everywhere.
  const outline = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        uniforms: { uColor: { value: new THREE.Color('#1f1712') }, uOpacity: { value: 1 } },
        vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * .011, 1.); }',
        fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; void main(){ gl_FragColor = vec4(uColor, uOpacity);\n#include <colorspace_fragment>\n }',
      }),
    [],
  );
  const paper = useMemo(() => new THREE.Color('#efe7d6'), []);
  const bar = useMemo(() => new THREE.Color('#0b0806'), []);
  useFrame(({ clock, scene, gl }) => {
    uniforms.uDpr.value = gl.getPixelRatio();
    const p = auto ? 0.5 - 0.5 * Math.cos((clock.elapsedTime * Math.PI) / 4) : value;
    uniforms.uProgress.value = p;
    outline.uniforms.uOpacity!.value = 1 - THREE.MathUtils.smoothstep(p, 0.4, 0.8); // ink silhouette fades as the bottle becomes real
    // The page is paper while it's a drawing and turns into the dark bar as it becomes real.
    (scene.background as THREE.Color).lerpColors(paper, bar, THREE.MathUtils.smoothstep(p, 0.2, 0.9));
  });
  return (
    <group position-y={-0.8}>
      <mesh geometry={BOTTLE}>
        <shaderMaterial args={[{ uniforms, vertexShader: vert, fragmentShader: frag }]} />
      </mesh>
      {/* Inverted hull: a back-face copy, grown along its normals, draws the ink outline. */}
      <mesh geometry={BOTTLE} material={outline} />
    </group>
  );
}

/** S4: one object drawn in ink, dissolving into its lit version as progress goes 0 → 1. */
export function S4() {
  const [value, setValue] = useState(0);
  const [auto, setAuto] = useState(!reducedMotion);
  return (
    <>
      <Canvas dpr={dpr} camera={{ position: [0, 0.2, 3], fov: 40 }} gl={{ antialias: false }}>
        <color attach="background" args={['#0b0806']} />
        <Bottle value={value} auto={auto} />
        <Post samples={4} threshold={1} />
        <FpsProbe />
      </Canvas>
      <div className="bar">
        <label>
          progress <input type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => (setAuto(false), setValue(Number(e.target.value)))} />
        </label>
        <button onClick={() => setAuto((a) => !a)}>{auto ? 'Stop auto' : 'Auto'}</button>
      </div>
    </>
  );
}
