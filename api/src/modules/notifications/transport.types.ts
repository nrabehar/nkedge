export interface SendContext {
  config: Record<string, unknown>;
  secret: Record<string, string>;
  timeoutMs: number;
  usefulSeconds: number;
  internalHosts: readonly string[];
}
