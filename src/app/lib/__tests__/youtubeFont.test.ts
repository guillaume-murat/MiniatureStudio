import { afterEach, describe, expect, it, vi } from 'vitest';
import { youtubeFontFiles } from '../youtubeFont';

const CSS = `/* latin-ext */
@font-face { font-family: 'YouTube Marquee'; src: url(https://fonts.gstatic.com/ext.woff2) format('woff2'); unicode-range: U+0100-02BA; }
/* latin */
@font-face { font-family: 'YouTube Marquee'; src: url(https://fonts.gstatic.com/latin.woff2) format('woff2'); unicode-range: U+0000-00FF; }`;

const online = () => vi.fn(async (url: string) => new Response(url.includes('css2') ? CSS : url));
const offline = () => vi.fn(async () => Promise.reject(new TypeError('offline')));

function fakeCaches() {
  const kept = new Map<string, Response>();
  return {
    open: async () => ({
      match: async (url: string) => kept.get(url)?.clone(),
      put: async (url: string, res: Response) => void kept.set(url, res),
    }),
  };
}

const read = async () => (await youtubeFontFiles()).map((f) => [new TextDecoder().decode(f.bytes), f.unicodeRange]);
const FILES = [
  ['https://fonts.gstatic.com/ext.woff2', 'U+0100-02BA'],
  ['https://fonts.gstatic.com/latin.woff2', 'U+0000-00FF'],
];

afterEach(() => vi.unstubAllGlobals());

describe('youtubeFontFiles', () => {
  it('fetches the font once, then reads it from this computer, even offline', async () => {
    vi.stubGlobal('caches', fakeCaches());
    vi.stubGlobal('fetch', online());
    expect(await read()).toEqual(FILES);
    const later = offline();
    vi.stubGlobal('fetch', later);
    expect(await read()).toEqual(FILES);
    expect(later).not.toHaveBeenCalled();
  });

  it('keeps nothing from a failed answer', async () => {
    vi.stubGlobal('caches', fakeCaches());
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    await expect(youtubeFontFiles()).rejects.toThrow('503');
    vi.stubGlobal('fetch', online());
    expect(await read()).toEqual(FILES);
  });

  it('works without a cache', async () => {
    vi.stubGlobal('caches', undefined);
    vi.stubGlobal('fetch', online());
    expect(await read()).toEqual(FILES);
  });
});
