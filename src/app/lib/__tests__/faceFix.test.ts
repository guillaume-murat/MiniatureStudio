import { describe, expect, it } from 'vitest';
import { blurMasked, faceFrame } from '../faceFix';

describe('faceFrame', () => {
  it('is a close-up of the thumbnail’s ratio, centred on the face and wide enough to show around it', () => {
    const f = faceFrame({ left: 600, top: 300, width: 100, height: 100 }, 1600, 900);
    expect(f.height).toBe(220);
    expect(f.width / f.height).toBeCloseTo(16 / 9, 1);
    expect(Math.abs(f.left + f.width / 2 - 650)).toBeLessThanOrEqual(1);
    expect(Math.abs(f.top + f.height / 2 - 350)).toBeLessThanOrEqual(1);
  });

  it('holds a wide area in a vertical thumbnail', () => {
    const f = faceFrame({ left: 200, top: 700, width: 200, height: 100 }, 900, 1600);
    expect(f.width).toBeGreaterThanOrEqual(400);
    expect(f.left).toBeGreaterThanOrEqual(0);
  });

  it('never leaves the image', () => {
    expect(faceFrame({ left: 0, top: 0, width: 100, height: 100 }, 1600, 900)).toMatchObject({ left: 0, top: 0 });
    const corner = faceFrame({ left: 1500, top: 800, width: 100, height: 100 }, 1600, 900);
    expect(corner.left + corner.width).toBe(1600);
    expect(corner.top + corner.height).toBe(900);
    expect(faceFrame({ left: 100, top: 0, width: 800, height: 880 }, 1600, 900)).toEqual({ left: 0, top: 0, width: 1600, height: 900 });
  });
});

describe('blurMasked', () => {
  /** Black and white stripes, 2 px wide: fine detail a blur must remove. */
  const stripes = (w: number, h: number) => {
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) rgba.set([...Array(3).fill((i % w) % 4 < 2 ? 0 : 255), 255], i * 4);
    return rgba;
  };

  it('removes the detail inside the mask and leaves the rest as it is', () => {
    const w = 60;
    const rgba = stripes(w, 40);
    const before = rgba.slice();
    const mask = new Float32Array(w * 40).map((_, i) => (i % w >= 20 && i % w < 40 ? 1 : 0));
    blurMasked(rgba, w, 40, mask, 5);
    const at = (x: number) => rgba[(20 * w + x) * 4];
    expect(Math.abs(at(29) - at(31))).toBeLessThan(10);
    expect(at(30)).toBeGreaterThan(100);
    expect(at(30)).toBeLessThan(155);
    for (const x of [0, 5, 19, 40, 59]) expect(at(x)).toBe(before[(20 * w + x) * 4]);
  });
});
