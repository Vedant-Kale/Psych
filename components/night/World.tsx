'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { chooseTier, type Tier } from '@/lib/night/tiers';
import { KeepTheStill } from './KeepTheStill';
import type { Layout } from './Scenes';

// three.js and the scenes are only downloaded by visitors whose device can show them.
const Scenes = dynamic(() => import('./Scenes'), { ssr: false });
const Route = dynamic(() => import('./Route'), { ssr: false });

function thisDevice() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const probe = document.createElement('canvas').getContext('webgl2');
  const info = probe?.getExtension('WEBGL_debug_renderer_info');
  const renderer = probe && info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  probe?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow few contexts: hand this one back
  return {
    webgl2: probe !== null,
    software: /swiftshader|llvmpipe|software/i.test(renderer),
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    coarse: window.matchMedia('(pointer: coarse)').matches,
    saveData: nav.connection?.saveData === true,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

/**
 * The 3D night behind the page: one canvas for all five hours. While it has nothing to show (a still-tier device,
 * a scene still arriving, any failure) each hour's rendered picture shows instead.
 */
export function World() {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ tier: Tier; pinned: boolean; layout: Layout; route: boolean } | null>(null);
  const [showing, setShowing] = useState<string | null>(null);

  useEffect(() => {
    // The same rule the <picture> elements use, so the 3D framing always matches the stills.
    const upright = window.matchMedia('(orientation: portrait)');
    const layout = (): Layout => (upright.matches ? 'phone' : 'wide');
    const turned = () => {
      setShowing(null);
      setView((v) => v && { ...v, layout: layout() });
    };
    upright.addEventListener('change', turned);
    // After this frame, so the words and the first picture are painted before any 3D work starts.
    const start = window.setTimeout(() => {
      const ask = new URLSearchParams(location.search);
      // ?tier=low|medium|high pins the tier for testing on machines with no graphics card; it never steps down.
      const pin = ask.get('tier');
      const pinned = pin === 'high' || pin === 'medium' || pin === 'low' ? pin : null;
      setView({ tier: pinned ?? chooseTier(thisDevice()), pinned: pinned !== null, layout: layout(), route: ask.has('route') });
    }, 0);
    return () => {
      window.clearTimeout(start);
      upright.removeEventListener('change', turned);
    };
  }, []);

  const live = view !== null && view.tier !== 'still';
  const on = live && showing !== null;
  useEffect(() => {
    const night = box.current?.closest<HTMLElement>('.night');
    if (night) night.toggleAttribute('data-world', on);
  }, [on]);

  const stop = useCallback(() => setView((v) => v && { ...v, tier: 'still' }), []);
  const onTier = useCallback((tier: Tier) => setView((v) => v && (v.pinned ? v : { ...v, tier })), []);

  return (
    <div ref={box} className="night-world" aria-hidden="true" data-ready={on ? showing : undefined}>
      {view && view.tier !== 'still' && (
        <KeepTheStill onFail={stop}>
          {view.route ? <Route layout={view.layout} tier={view.tier} onShow={setShowing} onTier={onTier} onFail={stop} /> : <Scenes layout={view.layout} tier={view.tier} onShow={setShowing} onTier={onTier} onFail={stop} />}
        </KeepTheStill>
      )}
    </div>
  );
}
