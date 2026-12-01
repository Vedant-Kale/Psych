/**
 * Where a box of `width`×`height` sits inside a picture of shape `aspect` scaled to cover it, centred across and
 * pinned to the top, as the still frame is shown. Feeds `PerspectiveCamera.setViewOffset`.
 */
export function coverView(width: number, height: number, aspect: number) {
  const fullWidth = Math.round(Math.max(width, height * aspect));
  const fullHeight = Math.round(fullWidth / aspect);
  return { fullWidth, fullHeight, x: Math.round((fullWidth - width) / 2), y: 0 };
}
