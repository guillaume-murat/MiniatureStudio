/**
 * YouTube Marquee, the font of channel names on YouTube. Its licence is
 * restricted to Google, so its files must never ship with the app or enter the
 * repository: they are fetched once from Google Fonts, as YouTube does, then
 * kept on this computer.
 */

export const YOUTUBE_FONT = 'YouTube Marquee';

/** The same file YouTube asks for: optical size 36, width 25, weight 600. */
const CSS_URL = 'https://fonts.googleapis.com/css2?family=YouTube+Marquee:opsz,wdth,wght@36,25,600';

/** Not one of the service worker's caches, which its updates empty. */
const CACHE = 'youtube-font';

/** A file from this computer, else from the network, kept for next time. */
async function keptFile(url: string): Promise<Response> {
  // No cache at all (blocked storage): the font is then fetched each time.
  const cache = await globalThis.caches?.open(CACHE).catch(() => undefined);
  const kept = await cache?.match(url).catch(() => undefined);
  if (kept) return kept;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Google Fonts: ${res.status}`);
  await cache?.put(url, res.clone()).catch(() => undefined);
  return res;
}

/** The font's files (one per group of characters), as Google's CSS lists them. */
export async function youtubeFontFiles(): Promise<Array<{ bytes: ArrayBuffer; unicodeRange?: string }>> {
  const css = await (await keptFile(CSS_URL)).text();
  const blocks = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map(([block]) => ({
    url: block.match(/url\((https:[^)]+)\)/)?.[1],
    unicodeRange: block.match(/unicode-range:\s*([^;]+);/)?.[1],
  }));
  return Promise.all(blocks.flatMap(({ url, unicodeRange }) => (url ? [keptFile(url).then(async (res) => ({ bytes: await res.arrayBuffer(), unicodeRange }))] : [])));
}

let ready: Promise<void> | null = null;

/** Makes the font usable in this page. Never fetched yet and offline: does nothing, and the next call tries again. */
export async function loadYouTubeFont(): Promise<void> {
  ready ??= youtubeFontFiles().then(async (files) => {
    const faces = files.map(({ bytes, unicodeRange }) => new FontFace(YOUTUBE_FONT, bytes, { weight: '600', unicodeRange }));
    for (const face of await Promise.all(faces.map((f) => f.load()))) document.fonts.add(face);
  });
  try {
    await ready;
  } catch {
    ready = null;
  }
}
