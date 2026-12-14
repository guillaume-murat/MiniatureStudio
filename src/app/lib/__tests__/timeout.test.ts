import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateImage, generateText } from '../providers';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the longest a call may take', () => {
  it('is 3 minutes for an image, 1 minute for a text', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await generateImage({
      prompt: 'x',
      images: [],
      params: { provider: 'gemini', model: 'nano-banana-3', aspectRatio: '16:9', resolution: '1K', format: 'png', safety: 'block_only_high' },
      apiKey: 'k',
    }).catch(() => {});
    expect(timeout).toHaveBeenLastCalledWith(180_000);
    await generateText({ provider: 'gemini', apiKey: 'k', prompt: 'x' }).catch(() => {});
    expect(timeout).toHaveBeenLastCalledWith(60_000);
  });
});
