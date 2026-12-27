import { callProvider } from './ai-adapters';
import { AiCallError, type AiRequest, type AiTarget } from './ai-types';

export const PROBE_REQUEST: AiRequest = {
  system: 'Reply with the JSON object {"ok": true}.',
  prompt: 'ping',
  maxTokens: 512,
  json: true,
};

const readsAsJson = (text: string): boolean => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return false;
  try {
    return typeof JSON.parse(text.slice(start, end + 1)) === 'object';
  } catch {
    return false;
  }
};

export const probeModel = async (target: AiTarget): Promise<void> => {
  const reply = await callProvider(target, PROBE_REQUEST);
  if (!readsAsJson(reply.text))
    throw new AiCallError('invalid', 'unreadable answer');
};
