import type { GenerationParams, ImageQuality, ModelId, OutputRatio, Provider, Resolution } from './types';

/**
 * The image models: who serves them, the sizes they reach and what they cost.
 * Nano Banana (Google) is served by every provider; GPT Image 2.5 Sunburst
 * (OpenAI) only by Replicate and OpenRouter.
 */
export const GPT_IMAGE: ModelId = 'gpt-image-2.5-sunburst';
export const IMAGE_QUALITIES: ImageQuality[] = ['low', 'medium', 'high'];
/** A model typed by hand: sent like Nano Banana, its price unknown. */
export const CUSTOM_MODEL: ModelId = 'custom';

export function isCustomModel(model: ModelId): boolean {
  return model === CUSTOM_MODEL;
}

export function isGptImage(model: ModelId): boolean {
  return model === GPT_IMAGE;
}

export function modelAvailable(model: ModelId, provider: Provider): boolean {
  return !isGptImage(model) || provider === 'replicate' || provider === 'openrouter';
}

/** The model used until one is chosen, and when a provider doesn't serve the chosen one. */
export const DEFAULT_MODEL: ModelId = 'nano-banana-3';
export const IMAGE_MODELS: ModelId[] = [DEFAULT_MODEL, 'nano-banana-pro', 'nano-banana-2', 'nano-banana-2-lite', GPT_IMAGE, CUSTOM_MODEL];

/** The model saved in the settings, or the default one when there is none or it is no longer offered. */
export function savedModel(saved: unknown): ModelId {
  return IMAGE_MODELS.find((m) => m === saved) ?? DEFAULT_MODEL;
}

export const PROVIDERS: Provider[] = ['replicate', 'gemini', 'openrouter', 'vertex'];

/** The provider saved in the settings; one the studio no longer offers goes back to Google Gemini. */
export function savedProvider(saved: unknown): Provider {
  if (saved === undefined) return 'replicate';
  return PROVIDERS.find((p) => p === saved) ?? 'gemini';
}

/** Sizes at 16:9 (Gemini API documentation); 9:16 swaps them. */
const NANO_BANANA_3_SIZES: Record<Resolution, { width: number; height: number }> = {
  '1K': { width: 1344, height: 756 },
  '2K': { width: 2720, height: 1530 },
  '4K': { width: 5440, height: 3060 },
};
/** The earlier Nano Banana, and what GPT Image is asked for. */
const SIZES: Record<Resolution, { width: number; height: number }> = {
  '1K': { width: 1376, height: 768 },
  '2K': { width: 2752, height: 1536 },
  '4K': { width: 5504, height: 3072 },
};

export function outputSize(model: ModelId, resolution: Resolution, ratio: OutputRatio): { width: number; height: number } {
  const { width, height } = (model === 'nano-banana-3' ? NANO_BANANA_3_SIZES : SIZES)[resolution];
  return ratio === '9:16' ? { width: height, height: width } : { width, height };
}

/** The same size asked of GPT Image (« 1376x768 »): its edges are multiples of 16, none above 3840 px. */
export function gptSize(resolution: Resolution, ratio: OutputRatio): string {
  const { width, height } = outputSize(GPT_IMAGE, resolution, ratio);
  return `${width}x${height}`;
}

/**
 * What can be chosen: Lite is 1K only; GPT Image stops at 2K (4K is past its 3840 px edge), and
 * on OpenRouter, whose image route takes an aspect ratio only, OpenAI picks the size (none to choose).
 */
export function resolutionsFor(model: ModelId, provider: Provider): Resolution[] {
  if (model === 'nano-banana-2-lite') return ['1K'];
  if (isGptImage(model)) return provider === 'openrouter' ? [] : ['1K', '2K'];
  return ['1K', '2K', '4K'];
}

/** The resolution actually asked for, the highest the model reaches up to the chosen one; null when the provider picks it. */
export function resolvedResolution(model: ModelId, provider: Provider, chosen: Resolution): Resolution | null {
  const allowed = resolutionsFor(model, provider);
  if (!allowed.length) return null;
  return allowed.includes(chosen) ? chosen : allowed[allowed.length - 1];
}

/**
 * Google's standard price per image, in dollars (Gemini API price list, checked in December 2026).
 * Indicative with the other providers. Lite only exists in 1K.
 */
const NANO_BANANA_PRICES: Record<Exclude<ModelId, 'gpt-image-2.5-sunburst' | 'custom'>, Partial<Record<Resolution, number>>> = {
  'nano-banana-3': { '1K': 0.034, '2K': 0.05, '4K': 0.113 },
  'nano-banana-pro': { '1K': 0.134, '2K': 0.134, '4K': 0.24 },
  'nano-banana-2': { '1K': 0.067, '2K': 0.101, '4K': 0.151 },
  'nano-banana-2-lite': { '1K': 0.034 },
};

/**
 * GPT Image: OpenAI bills tokens ($30 per million output tokens for 2.5 Sunburst, as for GPT Image 2)
 * and publishes per-image costs for GPT Image 2 only, at 1536×1024. These are scaled by the image's
 * area: an estimate, Sunburst may spend more tokens.
 */
const GPT_PRICES_1536x1024: Record<ImageQuality, number> = { low: 0.005, medium: 0.041, high: 0.165 };
const GPT_REFERENCE_AREA = 1536 * 1024;

function dollars(price: number, lang: 'en' | 'fr'): string {
  return lang === 'fr' ? `${String(price).replace('.', ',')} $` : `$${price}`;
}

/** « 0,067 $ », "$0.067", « ≈ 0,028 $ » for an estimate; `resolution` null: the provider's own size. */
export function imagePrice(model: ModelId, resolution: Resolution | null, lang: 'en' | 'fr', quality: ImageQuality = 'medium'): string {
  if (isCustomModel(model)) return lang === 'fr' ? 'prix inconnu' : 'unknown price';
  if (isGptImage(model)) {
    const { width, height } = resolution ? outputSize(model, resolution, '16:9') : { width: 1536, height: 1024 };
    const price = Math.round(GPT_PRICES_1536x1024[quality] * ((width * height) / GPT_REFERENCE_AREA) * 1000) / 1000;
    return `≈ ${dollars(price, lang)}`;
  }
  const prices = NANO_BANANA_PRICES[model as keyof typeof NANO_BANANA_PRICES];
  return dollars((resolution && prices[resolution]) ?? prices['1K']!, lang);
}

// ─── What a prompt goes to, named under its eye ─────────────

export const PROVIDER_NAMES: Record<Provider, string> = {
  replicate: 'Replicate',
  gemini: 'Google Gemini',
  openrouter: 'OpenRouter',
  vertex: 'Vertex AI',
};

const IMAGE_MODEL_NAMES: Record<Exclude<ModelId, 'custom'>, string> = {
  'nano-banana-3': 'Nano Banana 3',
  'nano-banana-pro': 'Nano Banana Pro',
  'nano-banana-2': 'Nano Banana 2',
  'nano-banana-2-lite': 'Nano Banana 2 Lite',
  'gpt-image-2.5-sunburst': 'GPT Image 2.5 Sunburst',
};

/** The text model of each provider: the concept assistant and the ranking (`providers.ts`). */
const TEXT_MODEL_IDS: Record<Provider, string> = {
  replicate: 'google/gemini-3-flash',
  gemini: 'gemini-3.8-flash',
  vertex: 'gemini-3.8-flash',
  openrouter: 'google/gemini-3.8-flash',
};

export function textModelId(provider: Provider): string {
  return TEXT_MODEL_IDS[provider];
}

/** « Nano Banana 2 · Google Gemini »: the image model and provider a call goes to. */
export function modelNote(params: Pick<GenerationParams, 'model' | 'provider'> & Partial<Pick<GenerationParams, 'customModel' | 'quality'>>): string {
  const name = params.model === 'custom' ? params.customModel || '?' : IMAGE_MODEL_NAMES[params.model];
  return `${name} · ${PROVIDER_NAMES[params.provider]}`;
}

/** « gemini-3.8-flash · Vertex AI »: the text model and provider of the assistant and the ranking. */
export function textModelNote(provider: Provider): string {
  return `${TEXT_MODEL_IDS[provider]} · ${PROVIDER_NAMES[provider]}`;
}

