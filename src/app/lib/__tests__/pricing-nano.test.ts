import { describe, expect, it } from 'vitest';
import { imagePrice } from '../models';

describe('imagePrice', () => {
  it('gives Google’s price for Nano Banana 3 at each resolution', () => {
    expect(imagePrice('nano-banana-3', '1K', 'fr')).toBe('0,034 $');
    expect(imagePrice('nano-banana-3', '2K', 'en')).toBe('$0.05');
    expect(imagePrice('nano-banana-3', '4K', 'fr')).toBe('0,113 $');
  });

  it('follows the model and the resolution, in the language’s format', () => {
    expect(imagePrice('nano-banana-pro', '2K', 'fr')).toBe('0,134 $');
    expect(imagePrice('nano-banana-pro', '4K', 'en')).toBe('$0.24');
  });
});
