import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { usePost } from './common';

/** `samples` smooths geometry edges (MSAA); `threshold` is how bright a pixel must be to glow. */
export function Post({ samples = 0, threshold = 0.6 }: { samples?: number; threshold?: number }) {
  if (!usePost) return null;
  return (
    <EffectComposer multisampling={samples}>
      <Bloom mipmapBlur intensity={0.6} luminanceThreshold={threshold} />
      <Vignette offset={0.3} darkness={0.65} />
    </EffectComposer>
  );
}
