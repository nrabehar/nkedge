import { lookup } from 'node:dns/promises';

import { Injectable } from '@nestjs/common';

import { badRequest, forbidden } from '@common/errors/api.errors';
import { ConfigService } from '$config/config.service';
import {
  isAllowedHost,
  isPrivateAddress,
  rowsOf,
  type FeedRow,
} from './feed.logic';

interface Cached {
  until: number;
  rows: FeedRow[];
}

@Injectable()
export class FeedService {
  private readonly cache = new Map<string, Cached>();

  constructor(private readonly config: ConfigService) {}

  async rows(address: string): Promise<FeedRow[]> {
    const { allowedHosts, cacheSeconds } = this.config.feed;
    const url = new URL(address);
    if (!isAllowedHost(url.hostname, allowedHosts)) {
      throw forbidden('feed_host_not_allowed', `host '${url.hostname}'`);
    }
    const hit = this.cache.get(address);
    if (hit && hit.until > Date.now()) return hit.rows;
    await this.assertPublic(url.hostname);
    const rows = rowsOf(await this.download(url));
    this.cache.set(address, { rows, until: Date.now() + cacheSeconds * 1000 });
    return rows;
  }

  private async assertPublic(hostname: string): Promise<void> {
    const found = await lookup(hostname, { all: true }).catch(() => []);
    if (
      found.length === 0 ||
      found.some((item) => isPrivateAddress(item.address))
    ) {
      throw badRequest('feed_address_refused', `host '${hostname}'`);
    }
  }

  private async download(url: URL): Promise<unknown> {
    const { maxBytes, timeoutMs } = this.config.feed;
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json' },
    }).catch(() => undefined);
    if (!response?.ok || !response.body) {
      throw badRequest('feed_unreachable', `host '${url.hostname}'`);
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > maxBytes) throw badRequest('feed_too_large');
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
    } catch {
      throw badRequest('feed_not_json');
    }
  }
}
