export interface SocketOptions {
  signal: AbortSignal;
  onOpen: (send: (text: string) => void) => void;
  keepAlive?: { everyMs: number; message: () => string };
}

export async function* socketMessages(
  url: string,
  options: SocketOptions,
): AsyncGenerator<string> {
  const socket = new WebSocket(url);
  const queue: string[] = [];
  let wake: (() => void) | undefined;
  let failure: Error | undefined;
  let closed = false;
  const notify = (): void => {
    wake?.();
    wake = undefined;
  };
  const send = (text: string): void => socket.send(text);
  socket.addEventListener('open', () => options.onOpen(send));
  socket.addEventListener('message', (event) => {
    if (typeof event.data === 'string') queue.push(event.data);
    notify();
  });
  socket.addEventListener('error', () => {
    failure = new Error(`websocket error on ${url}`);
    notify();
  });
  socket.addEventListener('close', () => {
    closed = true;
    notify();
  });
  const abort = (): void => socket.close();
  options.signal.addEventListener('abort', abort, { once: true });
  const { keepAlive } = options;
  const timer = keepAlive
    ? setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(keepAlive.message());
        }
      }, keepAlive.everyMs)
    : undefined;
  try {
    while (true) {
      const next = queue.shift();
      if (next !== undefined) {
        yield next;
        continue;
      }
      if (failure) throw failure;
      if (closed || options.signal.aborted) return;
      await new Promise<void>((resolve) => {
        wake = resolve;
      });
    }
  } finally {
    clearInterval(timer);
    options.signal.removeEventListener('abort', abort);
    socket.close();
  }
}

export async function* textLines(
  body: AsyncIterable<Uint8Array>,
): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let end = buffer.indexOf('\n');
    while (end >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) yield line;
      end = buffer.indexOf('\n');
    }
  }
}

export const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const streamingUrl = (
  baseUrl: string,
  hostPattern: RegExp,
  replacement: string,
  protocol?: string,
): string => {
  const url = new URL(baseUrl);
  url.hostname = url.hostname.replace(hostPattern, replacement);
  if (protocol) url.protocol = protocol;
  return url.toString().replace(/\/+$/, '');
};
