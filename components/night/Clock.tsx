'use client';

import { useSyncExternalStore } from 'react';
import { CLOCK_STEP, NIGHT_MINUTES, clockAt, progressFromScroll, scrollFromProgress, snap } from '@/lib/night/clock';
import { hours } from '@/lib/night/hours';

// Scroll is the one source of truth: the clock only reads it, or moves it.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** Where the clock asked to go while a crossfade has not scrolled there yet. */
let target: number | null = null;

/** Null while the hours are not in the document: React reads the clock before a returning page is on screen. */
function tops() {
  const sections = hours.map((h) => document.getElementById(h.id));
  if (!sections.every((s) => s !== null)) return null;
  return sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
}
function read() {
  if (target !== null) return target;
  const at = tops();
  return at && snap(progressFromScroll(window.scrollY, at));
}
const hourOf = (minutes: number) => clockAt(minutes / NIGHT_MINUTES).index;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('scroll', listener, { passive: true });
  window.addEventListener('resize', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('scroll', listener);
    window.removeEventListener('resize', listener);
  };
}

function move() {
  if (target === null) return;
  const at = tops(); // gone if the visitor left the page during a crossfade
  if (at) window.scrollTo(0, scrollFromProgress(target / NIGHT_MINUTES, at));
  target = null;
  notify();
}

/** Jumps the page to a time. Crossing into another hour crossfades; there is never a sliding move. */
function go(minutes: number) {
  const from = hourOf(read() ?? minutes);
  const waiting = target !== null;
  target = minutes;
  notify();
  if (waiting) return; // the crossfade in progress will scroll to the newest target
  if (hourOf(minutes) === from || !document.startViewTransition) move();
  else document.startViewTransition(move).ready.catch(() => {}); // skipped when the next jump overtakes it
}

export function Clock() {
  // Null on the server and without JavaScript: a clock that cannot move anything is not shown.
  const minutes = useSyncExternalStore(subscribe, read, () => null);
  if (minutes === null) return null;
  const { time, label, index } = clockAt(minutes / NIGHT_MINUTES);

  return (
    <div className="night-clock">
      <label htmlFor="night-clock">Clock</label>
      <input
        id="night-clock"
        type="range"
        min={0}
        max={NIGHT_MINUTES}
        step={CLOCK_STEP}
        value={minutes}
        aria-valuetext={label}
        onChange={(e) => go(Number(e.target.value))}
      />
      <span className="night-clock-now" aria-hidden="true">
        <strong>{time}</strong> {hours[index]!.title}
      </span>
    </div>
  );
}
