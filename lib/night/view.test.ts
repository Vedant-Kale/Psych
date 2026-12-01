import { Vector4 } from 'three';
import { describe, expect, it } from 'vitest';
import { VIEW_MARGIN, coverView, seatMatrix } from './view';

// The still picture is shown with `object-fit: cover; object-position: 50% 0`. The 3D camera must frame the same.
describe('coverView', () => {
  const aspect = 16 / 9;

  it('shows the whole picture in a box of the same shape', () => {
    expect(coverView(1600, 900, aspect)).toEqual({ fullWidth: 1600, fullHeight: 900, x: 0, y: 0 });
  });

  it('crops both sides equally in a narrower box', () => {
    expect(coverView(900, 900, aspect)).toEqual({ fullWidth: 1600, fullHeight: 900, x: 350, y: 0 });
  });

  it('crops only the bottom in a wider box', () => {
    expect(coverView(2400, 900, aspect)).toEqual({ fullWidth: 2400, fullHeight: 1350, x: 0, y: 0 });
  });
});

describe('seatMatrix: where the seat saw a point', () => {
  const seat = { eye: [0, 1, 0], target: [0, 1, -10], fov: 60, aspect: 2 } as const;
  const uv = (x: number, y: number, z: number) => {
    const p = new Vector4(x, y, z, 1).applyMatrix4(seatMatrix(seat));
    return [p.x / p.w / 2 + 0.5, p.y / p.w / 2 + 0.5];
  };

  it('puts what the seat looks at in the middle of the picture, at any distance', () => {
    expect(uv(0, 1, -10)[0]).toBeCloseTo(0.5);
    expect(uv(0, 1, -500)[1]).toBeCloseTo(0.5);
  });

  it('leaves the margin the view texture was rendered with', () => {
    // The top of the seat's own frame, 10 m away, sits inside the 1.3× wider texture.
    const top = 1 + 10 * Math.tan(Math.PI / 6);
    expect(uv(0, top, -10)[1]).toBeCloseTo(0.5 + 0.5 / VIEW_MARGIN);
    expect(uv(2 * 10 * Math.tan(Math.PI / 6), 1, -10)[0]).toBeCloseTo(0.5 + 0.5 / VIEW_MARGIN);
  });
});
