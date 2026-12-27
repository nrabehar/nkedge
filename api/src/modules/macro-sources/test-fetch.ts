import { vi } from 'vitest';

export interface FakeReply {
  status?: number;
  body: string | ArrayBuffer;
  headers?: Record<string, string>;
}

export const serveReplies = (
  routes: Readonly<Record<string, FakeReply>>,
): string[] => {
  const seen: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = input instanceof Request ? input.url : String(input);
    seen.push(url);
    const match = Object.entries(routes).find(([part]) => url.includes(part));
    const reply = match?.[1] ?? { status: 404, body: '' };
    return Promise.resolve(
      new Response(reply.body, {
        status: reply.status ?? 200,
        headers: reply.headers,
      }),
    );
  });
  return seen;
};
