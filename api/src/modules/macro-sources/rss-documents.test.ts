import { afterEach, describe, expect, it, vi } from 'vitest';

import { HostPacer } from '@core/http';
import { createConnector } from './connector-registry';
import type { DocumentsConnector } from './connector-types';
import { documentKind } from './connectors/rss-documents';
import { serveReplies } from './test-fetch';

const feed = (url: string): DocumentsConnector => {
  const connector = createConnector(
    'rss',
    { url, subject: 'USD' },
    new HostPacer(),
  );
  if (connector.kind !== 'documents') throw new Error('not documents');
  return connector;
};

afterEach(() => vi.restoreAllMocks());

describe('rss documents', () => {
  it('classifies central bank titles', () => {
    expect(documentKind('Federal Reserve issues FOMC statement')).toBe(
      'decision',
    );
    expect(documentKind('Minutes of the Federal Open Market Committee')).toBe(
      'minutes',
    );
    expect(documentKind('Speech by Governor Waller')).toBe('speech');
    expect(documentKind('Joint statement on climate')).toBe('statement');
    expect(documentKind('Board announces new hires')).toBe('press');
  });

  it('reads RSS 2.0 items', async () => {
    serveReplies({
      'example.org/rss': {
        body: `<?xml version="1.0"?><rss><channel>
          <item><title>Speech by Chair Powell</title><link>https://example.org/a</link>
          <pubDate>Fri, 19 Dec 2026 15:00:00 GMT</pubDate><description><![CDATA[<p>On the economic outlook</p>]]></description></item>
          <item><title>No date</title><link>https://example.org/b</link></item>
        </channel></rss>`,
      },
    });
    const documents = await feed('https://example.org/rss').documents();
    expect(documents).toHaveLength(1);
    expect(documents[0]).toMatchObject({
      title: 'Speech by Chair Powell',
      url: 'https://example.org/a',
      kind: 'speech',
      publishedAt: new Date('2026-12-19T15:00:00.000Z'),
      summary: 'On the economic outlook',
    });
    expect(documents[0]?.externalId).toMatch(/^[0-9a-f]{64}$/);
  });

  it('reads Atom entries with alternate links', async () => {
    serveReplies({
      'example.org/atom': {
        body: `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
          <entry><title type="text">Monetary policy decision</title>
          <link rel="self" href="https://example.org/self"/><link rel="alternate" href="https://example.org/decision"/>
          <updated>2026-12-18T13:15:00Z</updated><summary>Rates unchanged</summary></entry>
        </feed>`,
      },
    });
    const [document] = await feed('https://example.org/atom').documents();
    expect(document).toMatchObject({
      title: 'Monetary policy decision',
      url: 'https://example.org/decision',
      kind: 'decision',
      summary: 'Rates unchanged',
    });
  });

  it('refuses plain http feeds', () => {
    expect(() => feed('http://example.org/rss')).toThrow(
      /invalid configuration/,
    );
  });
});
