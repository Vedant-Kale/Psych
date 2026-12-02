import { progressFromScroll } from '@/lib/night/clock';
import { hours } from '@/lib/night/hours';

// Scroll is the one source of truth for the time of night: the clock and the camera both read it here.

/** Where each hour starts on the page. Null while the hours are not in the document. */
export function tops() {
  const sections = hours.map((h) => document.getElementById(h.id));
  if (!sections.every((s) => s !== null)) return null;
  return sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
}

/** 0 at dusk to 1 at dawn, or null while the page is not there to measure. */
export function nightProgress() {
  const at = tops();
  return at && progressFromScroll(window.scrollY, at);
}
