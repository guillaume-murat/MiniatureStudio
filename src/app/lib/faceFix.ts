/**
 * « Corriger visage »: what is sent so that the model draws the chosen person.
 * Shown the former face, even marked, Nano Banana 3 kept its shape and only changed
 * details. So the painted face is blurred first (its features are gone, the light, the
 * head's direction and a hint of the expression stay), and a close-up is sent, where the
 * face has enough pixels to be recognisable.
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The close-up's side, in painted areas: room to see how the face fits its surroundings. */
const FRAME = 2.2;
/** The blur, in painted areas: the features are lost, not the light nor the head's direction. */
const BLUR = 0.05;

/** The close-up around the painted `area`: the image's ratio, inside the image. */
export function faceFrame(area: Rect, width: number, height: number): Rect {
  const scale = Math.min(1, Math.max((area.width * FRAME) / width, (area.height * FRAME) / height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const inside = (centre: number, size: number, max: number) => Math.round(Math.min(max - size, Math.max(0, centre - size / 2)));
  return { left: inside(area.left + area.width / 2, w, width), top: inside(area.top + area.height / 2, h, height), width: w, height: h };
}

/**
 * Blurs `rgba` (width × height, in place) where `mask` > 0: three box blurs, close to a Gaussian.
 * On the pixels, as a canvas' `filter` is not supported by every WebKit, where it would do nothing.
 */
export function blurMasked(rgba: Uint8ClampedArray, width: number, height: number, mask: Float32Array, radius: number): void {
  const r = Math.max(1, Math.round(radius));
  let from = new Float32Array(rgba);
  let to = new Float32Array(rgba.length);
  const pass = (lines: number, length: number, lineStep: number, step: number) => {
    for (let line = 0; line < lines; line++) {
      for (let ch = 0; ch < 3; ch++) {
        // The edge pixels are repeated outside the image.
        const at = (i: number) => from[(line * lineStep + Math.min(length - 1, Math.max(0, i)) * step) * 4 + ch];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < length; i++) {
          to[(line * lineStep + i * step) * 4 + ch] = sum / (2 * r + 1);
          sum += at(i + r + 1) - at(i - r);
        }
      }
    }
    [from, to] = [to, from];
  };
  for (let n = 0; n < 3; n++) {
    pass(height, width, width, 1);
    pass(width, height, 1, width);
  }
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] <= 0) continue;
    const m = Math.min(1, mask[i]);
    for (let ch = 0; ch < 3; ch++) rgba[i * 4 + ch] = rgba[i * 4 + ch] * (1 - m) + from[i * 4 + ch] * m;
  }
}

function context(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D not available');
  return ctx;
}

function toPng(ctx: CanvasRenderingContext2D): Promise<Blob> {
  return new Promise((resolve, reject) => ctx.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Encoding failed'))), 'image/png'));
}

/** How painted each pixel is, 0 to 1 (the brush paints translucent), and the box holding them. */
function painted(mask: CanvasImageSource, width: number, height: number): { weights: Float32Array; area: Rect } {
  const ctx = context(width, height);
  ctx.drawImage(mask, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  const weights = new Float32Array(width * height);
  let max = 0;
  for (let i = 0; i < weights.length; i++) max = Math.max(max, data[i * 4 + 3]);
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let i = 0; i < weights.length; i++) {
    const alpha = data[i * 4 + 3];
    if (!alpha) continue;
    weights[i] = alpha / max;
    const x = i % width;
    const y = (i - x) / width;
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  return { weights, area: x1 < 0 ? { left: 0, top: 0, width, height } : { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } };
}

/**
 * The close-up to send, its face blurred, and the mask in it (to mark where the face goes).
 * `place` puts the model's close-up back over the whole image, to be merged with the mask.
 */
export async function hideFace(image: Blob, mask: HTMLCanvasElement) {
  const bmp = await createImageBitmap(image);
  const { width, height } = bmp;
  const whole = context(width, height);
  whole.drawImage(bmp, 0, 0);
  bmp.close();

  const { weights, area } = painted(mask, width, height);
  const frame = faceFrame(area, width, height);
  const { left, top, width: w, height: h } = frame;
  const pixels = whole.getImageData(left, top, w, h);
  const inFrame = new Float32Array(w * h);
  for (let y = 0; y < h; y++) inFrame.set(weights.subarray((top + y) * width + left, (top + y) * width + left + w), y * w);
  blurMasked(pixels.data, w, h, inFrame, Math.min(area.width, area.height) * BLUR);
  const blurred = context(w, h);
  blurred.putImageData(pixels, 0, 0);

  // Enlarged to the thumbnail's size: the model then works on a large face.
  const closeUp = context(width, height);
  closeUp.imageSmoothingQuality = 'high';
  closeUp.drawImage(blurred.canvas, 0, 0, width, height);
  const closeMask = context(width, height);
  closeMask.drawImage(mask, (left / width) * mask.width, (top / height) * mask.height, (w / width) * mask.width, (h / height) * mask.height, 0, 0, width, height);

  return {
    closeUp: await toPng(closeUp),
    mask: closeMask.canvas,
    place: async (edited: Blob): Promise<Blob> => {
      const face = await createImageBitmap(edited);
      whole.imageSmoothingQuality = 'high';
      whole.drawImage(face, left, top, w, h);
      face.close();
      return toPng(whole);
    },
  };
}
