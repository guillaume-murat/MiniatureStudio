import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateImage } from '../providers';
import type { GenerationParams, Provider } from '../types';

const realFetch = globalThis.fetch;
const FIRST = 'data:image/png;base64,iVBORw0KGgo=';
const SECOND = 'data:image/png;base64,iVBORw0KGgp=';

type Init = { headers: Record<string, string>; body: string };
let api: ReturnType<typeof vi.fn<(input: string, init: Init) => Promise<Response>>>;

beforeEach(() => {
  api = vi.fn<(input: string, init: Init) => Promise<Response>>();
  vi.stubGlobal('location', { origin: 'https://miniature-studio.test' });
  vi.stubGlobal('fetch', (input: string, init: Init) => (input.startsWith('data:') ? realFetch(input) : api(input, init)));
});
afterEach(() => vi.unstubAllGlobals());

async function sent(provider: Provider, answer: unknown) {
  api.mockResolvedValueOnce(Response.json(answer));
  const params: GenerationParams = { provider, model: 'nano-banana-3', aspectRatio: '16:9', resolution: '2K', format: 'png', safety: 'block_only_high' };
  await generateImage({ prompt: 'a cat', images: [FIRST, SECOND], params, apiKey: 'k' });
  const [url, init] = api.mock.calls[0];
  return { url: decodeURIComponent(url), body: JSON.parse(init.body) };
}

const google = { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' } }] } }] };

describe('Nano Banana 3', () => {
  it.each([
    ['gemini', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-3:generateContent'],
    ['vertex', '/vertex/models/gemini-nano-banana-3:generateContent'],
  ] as const)('is asked of %s with the resolution and the images in order', async (provider, expected) => {
    const { url, body } = await sent(provider, google);
    expect(url).toBe(expected);
    expect(body.generationConfig.imageConfig).toEqual({ aspectRatio: '16:9', imageSize: '2K' });
    expect(body.contents[0].parts.slice(1).map((p: { inlineData: { data: string } }) => p.inlineData.data)).toEqual(['iVBORw0KGgo=', 'iVBORw0KGgp=']);
  });

  it('is asked of OpenRouter', async () => {
    const { body } = await sent('openrouter', { choices: [{ message: { images: [{ image_url: { url: FIRST } }] } }] });
    expect(body.model).toBe('google/gemini-nano-banana-3');
    expect(body.image_config).toEqual({ aspect_ratio: '16:9', image_size: '2K' });
    expect(body.messages[0].content.slice(1).map((c: { image_url: { url: string } }) => c.image_url.url)).toEqual([FIRST, SECOND]);
  });

  it('is asked of Replicate, which has no safety level for it', async () => {
    const { url, body } = await sent('replicate', { status: 'succeeded', output: FIRST, urls: {} });
    expect(url).toContain('/models/google/nano-banana-3/predictions');
    expect(body.input).toEqual({ prompt: 'a cat', image_input: [FIRST, SECOND], aspect_ratio: '16:9', output_format: 'png', resolution: '2K' });
  });
});
