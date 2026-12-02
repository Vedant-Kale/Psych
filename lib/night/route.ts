import * as THREE from 'three';
import { NIGHT_MINUTES } from './clock';

export type Place = 'pitch' | 'tram' | 'bar' | 'street' | 'desk' | 'river' | 'dawn';
export type Waypoint = {
  /** Minutes after 18:00. */
  at: number;
  place: Place;
  eye: readonly [number, number, number];
  target: readonly [number, number, number];
  sky: string;
};

/** The one camera take through Melbourne, in metres. The five hour stops match `hours[].at`. */
export const WAYPOINTS: readonly Waypoint[] = [
  { at: 0, place: 'pitch', eye: [16.3, 1.25, 0.5], target: [14.5, 0.8, -1.2], sky: '#3a2a5a' },
  { at: 90, place: 'tram', eye: [27.8, 1.5, -11.6], target: [31.4, 1.3, -17.4], sky: '#1a1530' },
  { at: 180, place: 'bar', eye: [91.4, 1.4, -32.4], target: [91.9, 1.1, -34.3], sky: '#05060a' },
  { at: 330, place: 'street', eye: [132, 1.3, -37.2], target: [134.4, 0.95, -40.9], sky: '#05060a' },
  { at: 420, place: 'desk', eye: [160.15, 4.95, -43.3], target: [160.35, 4.4, -45.1], sky: '#05060a' },
  { at: 660, place: 'river', eye: [203, 1.55, -4.3], target: [213, 0.5, -1], sky: '#2a3140' },
  { at: 780, place: 'dawn', eye: [222, 1.25, -1.15], target: [231, 11, 100], sky: '#f0a060' },
];

const vec = (a: readonly [number, number, number]) => new THREE.Vector3(...a);
const eyeCurve = new THREE.CatmullRomCurve3(WAYPOINTS.map((w) => vec(w.eye)), false, 'centripetal');
const targetCurve = new THREE.CatmullRomCurve3(WAYPOINTS.map((w) => vec(w.target)), false, 'centripetal');
const skies = WAYPOINTS.map((w) => new THREE.Color(w.sky));

/** The share of a leg spent resting at its place, and how far the camera drifts in that time. */
const HOLD = 0.45;
const DRIFT = 0.1;
const smooth = (t: number) => t * t * (3 - 2 * t);
const ease = (s: number) => (s < HOLD ? (DRIFT * s) / HOLD : DRIFT + (1 - DRIFT) * smooth((s - HOLD) / (1 - HOLD)));

/** Which leg progress falls in, and how far along it (eased). The last waypoint is its own end. */
function leg(progress: number): { i: number; e: number } {
  const minutes = Math.min(1, Math.max(0, progress)) * NIGHT_MINUTES;
  const last = WAYPOINTS.length - 1;
  if (minutes >= WAYPOINTS[last]!.at) return { i: last - 1, e: 1 };
  const i = WAYPOINTS.findLastIndex((w) => w.at <= minutes);
  const s = (minutes - WAYPOINTS[i]!.at) / (WAYPOINTS[i + 1]!.at - WAYPOINTS[i]!.at);
  return { i, e: ease(s) };
}

/** Camera eye and look target at a progress (0 dusk to 1 dawn), resting at each place. */
export function routeAt(progress: number): { eye: THREE.Vector3; target: THREE.Vector3 } {
  const { i, e } = leg(progress);
  const t = (i + e) / (WAYPOINTS.length - 1);
  return { eye: eyeCurve.getPoint(t), target: targetCurve.getPoint(t) };
}

/** Sky colour at a progress, blended between the neighbouring places by the same easing. */
export function skyAt(progress: number): THREE.Color {
  const { i, e } = leg(progress);
  return new THREE.Color().lerpColors(skies[i]!, skies[i + 1]!, e);
}
