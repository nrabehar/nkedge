import { afterEach, describe, expect, it, vi } from 'vitest';

import { listModels } from './ai-models';

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe('listModels', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads OpenAI compatible model lists from the base URL', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      reply(200, { data: [{ id: 'b' }, { id: 'a' }, { id: 'a' }] }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const models = await listModels({
      kind: 'openai',
      baseUrl: 'https://api.groq.com/openai/v1/',
      apiKey: 'k',
    });
    expect(models).toEqual(['a', 'b']);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.groq.com/openai/v1/models',
    );
  });

  it('keeps only Gemini models that can generate text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        reply(200, {
          models: [
            {
              name: 'models/gemini-flash-lite-latest',
              supportedGenerationMethods: ['generateContent'],
            },
            { name: 'models/embedding', supportedGenerationMethods: ['embed'] },
          ],
        }),
      ),
    );
    await expect(
      listModels({ kind: 'gemini', baseUrl: null, apiKey: 'k' }),
    ).resolves.toEqual(['gemini-flash-lite-latest']);
  });

  it('reports a rejected key as an auth failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reply(401, {})),
    );
    await expect(
      listModels({ kind: 'anthropic', baseUrl: null, apiKey: 'k' }),
    ).rejects.toMatchObject({ failure: 'auth' });
  });
});
