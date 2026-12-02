import { Matrix4, PerspectiveCamera } from 'three';

/**
 * Where a box of `width`×`height` sits inside a picture of shape `aspect` scaled to cover it, centred across and
 * pinned to the top, as the still frame is shown. Feeds `PerspectiveCamera.setViewOffset`.
 */
export function coverView(width: number, height: number, aspect: number) {
  const fullWidth = Math.round(Math.max(width, height * aspect));
  const fullHeight = Math.round(fullWidth / aspect);
  return { fullWidth, fullHeight, x: Math.round((fullWidth - width) / 2), y: 0 };
}

/** How much wider than the seat's own frame a view texture is rendered (assets/blender/export.py). */
export const VIEW_MARGIN = 1.3;

type Seat = { eye: readonly [number, number, number]; target: readonly [number, number, number]; fov: number; aspect: number };

/**
 * Takes a point in the scene to where the seat saw it in a view texture (after dividing by w). Ground, water and sky
 * are painted with this, per pixel, so their texture stays true however few triangles they have.
 */
export function seatMatrix({ eye, target, fov, aspect }: Seat): Matrix4 {
  const wide = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * VIEW_MARGIN) * 180) / Math.PI;
  const seat = new PerspectiveCamera(wide, aspect, 0.05, 2000);
  seat.position.set(...eye);
  seat.lookAt(...target);
  seat.updateMatrixWorld();
  return seat.projectionMatrix.clone().multiply(seat.matrixWorldInverse);
}
