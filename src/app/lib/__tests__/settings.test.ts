import { describe, expect, it } from 'vitest';
import { useSettings } from '../../stores/settings';
import type { ModelId } from '../types';

describe('the chosen model', () => {
  it('goes to Nano Banana 3 when a project or a version brings one no longer offered', () => {
    for (const retired of ['nano-banana-2', 'nano-banana-2-lite']) {
      useSettings.getState().set({ provider: 'gemini', model: 'nano-banana-pro' });
      useSettings.getState().set({ model: retired as ModelId });
      expect(useSettings.getState().model).toBe('nano-banana-3');
    }
  });

  it('keeps Nano Banana Pro', () => {
    useSettings.getState().set({ provider: 'gemini', model: 'nano-banana-pro' });
    useSettings.getState().set({ resolution: '2K' });
    expect(useSettings.getState().params()).toMatchObject({ model: 'nano-banana-pro', resolution: '2K' });
  });
});
