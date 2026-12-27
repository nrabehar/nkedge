import { afterEach, describe, expect, it, vi } from 'vitest';

import { readsText } from './ai-models';
import { probeModel } from './ai-probe';

const target = {
  kind: 'openai' as const,
  baseUrl: 'https://ai.example.com/v1',
  model: 'some-model',
  apiKey: 'k',
  timeoutMs: 1000,
};

const answer = (content: string): void => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(Response.json({ choices: [{ message: { content } }] })),
    ),
  );
};

afterEach(() => vi.unstubAllGlobals());

describe('model test', () => {
  it('accepts a model that answers in the expected format', async () => {
    answer('```json\n{"ok": true}\n```');
    await expect(probeModel(target)).resolves.toBeUndefined();
  });

  it('refuses a model that answers something else', async () => {
    answer('Hello! How can I help?');
    await expect(probeModel(target)).rejects.toThrow('unreadable answer');
  });

  it('leaves out models that cannot read a text', () => {
    const names = [
      'gemini-flash-lite-latest',
      'nano-banana-pro-preview',
      'gemini-embedding-001',
      'whisper-large-v3',
      'openai/gpt-oss-120b',
      'gemini-2.5-flash-preview-tts',
      'deepseek/deepseek-v4-flash',
    ];
    expect(names.filter(readsText)).toEqual([
      'gemini-flash-lite-latest',
      'openai/gpt-oss-120b',
      'deepseek/deepseek-v4-flash',
    ]);
  });
});
