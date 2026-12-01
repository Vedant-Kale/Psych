'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { chooseTier, type Tier } from '@/lib/night/tiers';
import type { Layout } from './BarScene';
import { KeepTheStill } from './KeepTheStill';

// three.js and the scene are only downloaded when a visitor who can show them gets near the bar.
const BarScene = dynamic(() => import('./BarScene'), { ssr: false });

function thisDevice() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const probe = document.createElement('canvas').getContext('webgl2');
  probe?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow few contexts: hand this one back
  return {
    webgl2: probe !== null,
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    coarse: window.matchMedia('(pointer: coarse)').matches,
    saveData: nav.connection?.saveData === true,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

/** The 3D layer over the 21:00 still picture. Renders nothing until it is near the screen and the device can cope. */
export function Stage() {
  const box = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<{ tier: Tier; layout: Layout } | null>(null);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current!;
    let chosen = false;
    // The same rule the <picture> uses, so the 3D framing always matches the still behind it.
    const upright = window.matchMedia('(orientation: portrait)');
    const layout = (): Layout => (upright.matches ? 'phone' : 'wide');
    const turned = () => {
      setReady(false);
      setScene((s) => s && { ...s, layout: layout() });
    };
    upright.addEventListener('change', turned);
    const seen = new IntersectionObserver(
      ([entry]) => {
        setActive(entry!.isIntersecting);
        if (!entry!.isIntersecting || chosen) return;
        chosen = true;
        setScene({ tier: chooseTier(thisDevice()), layout: layout() });
      },
      { rootMargin: '25% 0px' },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      upright.removeEventListener('change', turned);
    };
  }, []);

  const stop = useCallback(() => setScene((s) => s && { ...s, tier: 'still' }), []);
  const onTier = useCallback((tier: Tier) => setScene((s) => s && { ...s, tier }), []);
  const onReady = useCallback(() => setReady(true), []);
  const live = scene !== null && scene.tier !== 'still';

  return (
    <div ref={box} className="hour-stage" aria-hidden="true" data-ready={live && ready ? '' : undefined}>
      {scene && scene.tier !== 'still' && (
        <KeepTheStill onFail={stop}>
          <BarScene layout={scene.layout} tier={scene.tier} active={active} onReady={onReady} onTier={onTier} onLost={stop} />
        </KeepTheStill>
      )}
    </div>
  );
}
