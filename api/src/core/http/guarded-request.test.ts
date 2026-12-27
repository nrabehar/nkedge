import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  AddressRefused,
  GuardedRequestFailed,
  sendGuarded,
} from './guarded-request';
import { isPublicAddress } from './public-address';

describe('public addresses', () => {
  it('refuses every private, local or reserved address', () => {
    for (const address of [
      '127.0.0.1',
      '10.1.2.3',
      '172.20.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      '64:ff9b::7f00:1',
      'fd00::1',
      'fe80::1',
      '2002:7f00:1::',
      'nonsense',
    ]) {
      expect(isPublicAddress(address), address).toBe(false);
    }
  });

  it('accepts ordinary internet addresses', () => {
    expect(isPublicAddress('1.1.1.1')).toBe(true);
    expect(isPublicAddress('2606:4700:4700::1111')).toBe(true);
  });
});

describe('guarded requests', () => {
  let server: Server;
  let port = 0;

  beforeAll(async () => {
    server = createServer((request, response) => {
      if (request.url === '/slow') return;
      if (request.url === '/moved') {
        response.writeHead(302, { location: 'http://169.254.169.254/' }).end();
        return;
      }
      response.writeHead(429, { 'retry-after': '7' });
      request.pipe(response);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    port = (server.address() as AddressInfo).port;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  const reasonOf = async (url: string): Promise<string> => {
    const error: unknown = await sendGuarded({ url }).catch(
      (failure: unknown) => failure,
    );
    return error instanceof AddressRefused ? error.reason : 'accepted';
  };

  it('refuses local, plain and malformed addresses', async () => {
    expect(await reasonOf(`https://127.0.0.1:${port}/`)).toBe(
      'private_address',
    );
    expect(await reasonOf(`https://localhost:${port}/`)).toBe(
      'private_address',
    );
    expect(await reasonOf('https://[::1]/')).toBe('private_address');
    expect(await reasonOf('https://0x7f000001/')).toBe('private_address');
    expect(await reasonOf('http://example.com/')).toBe('insecure_address');
    expect(await reasonOf('file:///etc/passwd')).toBe('invalid_address');
    expect(await reasonOf('https://user:pass@example.com/')).toBe(
      'invalid_address',
    );
  });

  it('reaches a private host only when it is listed', async () => {
    const reply = await sendGuarded({
      url: `http://127.0.0.1:${port}/`,
      body: 'hello',
      internalHosts: ['127.0.0.1'],
    });
    expect(reply).toEqual({ status: 429, retryAfterMs: 7000, text: 'hello' });
  });

  it('never follows a redirect', async () => {
    const reply = await sendGuarded({
      url: `http://127.0.0.1:${port}/moved`,
      internalHosts: ['127.0.0.1'],
    });
    expect(reply.status).toBe(302);
  });

  it('gives up on a server that does not answer', async () => {
    const error: unknown = await sendGuarded({
      url: `http://127.0.0.1:${port}/slow`,
      internalHosts: ['127.0.0.1'],
      timeoutMs: 100,
    }).catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(GuardedRequestFailed);
    expect(error).toMatchObject({ timedOut: true });
  });
});
