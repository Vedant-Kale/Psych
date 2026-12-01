import { describe, expect, it } from 'vitest';
import { coverView } from './view';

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
