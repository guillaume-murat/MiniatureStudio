import { describe, expect, it } from 'vitest';
import { CUSTOM_MODEL, modelNote, textModelId, textModelNote, gptSize, isCustomModel, imagePrice, modelAvailable, outputSize, resolutionsFor, resolvedResolution, savedModel, savedProvider } from '../models';

describe('image models', () => {
  it('serves GPT Image 2.5 Sunburst on Replicate and OpenRouter only', () => {
    expect((['replicate', 'gemini', 'openrouter', 'vertex'] as const).filter((p) => modelAvailable('gpt-image-2.5-sunburst', p))).toEqual(['replicate', 'openrouter']);
    expect(modelAvailable('nano-banana-pro', 'vertex')).toBe(true);
  });

  it('uses Nano Banana 3 until another model is chosen, on every provider', () => {
    expect(savedModel(undefined)).toBe('nano-banana-3');
    expect(savedModel('a-model-no-longer-offered')).toBe('nano-banana-3');
    expect(savedModel('nano-banana-pro')).toBe('nano-banana-pro');
    expect((['replicate', 'gemini', 'openrouter', 'vertex'] as const).every((p) => modelAvailable('nano-banana-3', p))).toBe(true);
    expect(modelNote({ model: 'nano-banana-3', provider: 'vertex' })).toBe('Nano Banana 3 · Vertex AI');
  });

  it('gives the sizes of Nano Banana 3, in both formats (Gemini API documentation)', () => {
    expect(outputSize('nano-banana-3', '1K', '16:9')).toEqual({ width: 1344, height: 756 });
    expect(outputSize('nano-banana-3', '2K', '16:9')).toEqual({ width: 2720, height: 1530 });
    expect(outputSize('nano-banana-3', '4K', '16:9')).toEqual({ width: 5440, height: 3060 });
    expect(outputSize('nano-banana-3', '1K', '9:16')).toEqual({ width: 756, height: 1344 });
    expect(resolutionsFor('nano-banana-3', 'gemini')).toEqual(['1K', '2K', '4K']);
  });

  it('gives the sizes the earlier Nano Banana produce, in both formats', () => {
    expect(outputSize('nano-banana-pro', '1K', '16:9')).toEqual({ width: 1376, height: 768 });
    expect(outputSize('nano-banana-pro', '2K', '16:9')).toEqual({ width: 2752, height: 1536 });
    expect(outputSize('nano-banana-pro', '4K', '16:9')).toEqual({ width: 5504, height: 3072 });
    expect(outputSize('nano-banana-pro', '1K', '9:16')).toEqual({ width: 768, height: 1376 });
  });

  it('asks GPT Image for the same sizes, within its limits (edges multiple of 16, at most 3840 px)', () => {
    for (const r of ['1K', '2K'] as const)
      for (const ratio of ['16:9', '9:16'] as const) {
        const { width, height } = outputSize('nano-banana-pro', r, ratio);
        expect(width % 16).toBe(0);
        expect(height % 16).toBe(0);
        expect(Math.max(width, height)).toBeLessThanOrEqual(3840);
        expect(gptSize(r, ratio)).toBe(`${width}x${height}`);
      }
    expect(Math.max(outputSize('nano-banana-pro', '4K', '16:9').width)).toBeGreaterThan(3840);
  });

  it('offers the resolutions each model reaches', () => {
    expect(resolutionsFor('nano-banana-pro', 'gemini')).toEqual(['1K', '2K', '4K']);
    expect(resolutionsFor('nano-banana-2-lite', 'gemini')).toEqual(['1K']);
    expect(resolutionsFor('gpt-image-2.5-sunburst', 'replicate')).toEqual(['1K', '2K']);
    // OpenRouter's image route takes an aspect ratio, not a size.
    expect(resolutionsFor('gpt-image-2.5-sunburst', 'openrouter')).toEqual([]);
    expect(resolvedResolution('gpt-image-2.5-sunburst', 'replicate', '4K')).toBe('2K');
    expect(resolvedResolution('nano-banana-2-lite', 'gemini', '2K')).toBe('1K');
    expect(resolvedResolution('gpt-image-2.5-sunburst', 'openrouter', '2K')).toBeNull();
  });


  it('estimates the GPT Image price from its quality and size', () => {
    expect(imagePrice('gpt-image-2.5-sunburst', '1K', 'en', 'medium')).toBe('≈ $0.028');
    expect(imagePrice('gpt-image-2.5-sunburst', '2K', 'fr', 'high')).toBe('≈ 0,443 $');
    expect(imagePrice('nano-banana-2', '2K', 'en')).toBe('$0.101');
    // Size left to OpenRouter: OpenAI's own landscape size, 1536×1024.
    expect(imagePrice('gpt-image-2.5-sunburst', null, 'en', 'low')).toBe('≈ $0.005');
  });

  it('takes a model typed by hand, sent as Nano Banana would be, on every provider', () => {
    expect(isCustomModel(CUSTOM_MODEL)).toBe(true);
    expect((['replicate', 'gemini', 'openrouter', 'vertex'] as const).every((p) => modelAvailable(CUSTOM_MODEL, p))).toBe(true);
    expect(resolutionsFor(CUSTOM_MODEL, 'openrouter')).toEqual(['1K', '2K', '4K']);
    // Its price is unknown.
    expect(imagePrice(CUSTOM_MODEL, '1K', 'fr')).toBe('prix inconnu');
    expect(imagePrice(CUSTOM_MODEL, '1K', 'en')).toBe('unknown price');
  });

  it('goes back to Google Gemini when the saved provider is no longer served', () => {
    expect(savedProvider('openai')).toBe('gemini');
    expect(savedProvider('mammouth')).toBe('gemini');
    expect(savedProvider('openrouter')).toBe('openrouter');
    expect(savedProvider('vertex')).toBe('vertex');
    // Nothing saved yet: a first use.
    expect(savedProvider(undefined)).toBe('replicate');
  });

  it('names the model and provider a prompt goes to', () => {
    expect(modelNote({ model: 'nano-banana-2', provider: 'gemini' })).toBe('Nano Banana 2 · Google Gemini');
    expect(modelNote({ model: 'gpt-image-2.5-sunburst', provider: 'replicate', quality: 'low' })).toBe('GPT Image 2.5 Sunburst · Replicate');
    expect(modelNote({ model: 'custom', provider: 'openrouter', customModel: 'black-forest-labs/flux-2-pro' })).toBe('black-forest-labs/flux-2-pro · OpenRouter');
    expect(textModelNote('vertex')).toBe('gemini-3.8-flash · Vertex AI');
    expect(textModelId('replicate')).toBe('google/gemini-3-flash');
  });

});
