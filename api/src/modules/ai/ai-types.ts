export const AI_KINDS = ['openai', 'anthropic', 'gemini'] as const;
export type AiKind = (typeof AI_KINDS)[number];

export interface AiRequest {
  system: string;
  prompt: string;
  maxTokens: number;
  json: boolean;
}

export interface AiReply {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export interface AiTarget {
  kind: AiKind;
  baseUrl: string | null;
  model: string;
  apiKey: string;
  timeoutMs: number;
}

export type AiFailure =
  | 'rate_limited'
  | 'auth'
  | 'unavailable'
  | 'invalid'
  | 'cancelled';

export class AiCallError extends Error {
  constructor(
    readonly failure: AiFailure,
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}
