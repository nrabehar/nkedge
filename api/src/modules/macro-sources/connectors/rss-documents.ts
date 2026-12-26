import { createHash } from 'node:crypto';
import { z } from 'zod';

import type {
  ConnectorDescriptor,
  DocumentKind,
  DocumentsConnector,
  SourceDocument,
} from '../connector-types';
import { asList } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const rssDescriptor: ConnectorDescriptor = {
  type: 'rss',
  label: 'RSS or Atom feed',
  kind: 'documents',
  site: 'https://www.rssboard.org/rss-specification',
  fields: [
    { key: 'url', label: 'Feed URL', secret: false, required: true },
    {
      key: 'subject',
      label: 'Currency or asset the feed is about (e.g. USD)',
      secret: false,
      required: true,
    },
  ],
  pollSeconds: 60,
  minIntervalMs: 2000,
  publicationLagHours: 0,
};

export const rssConfigSchema = z.object({
  url: z.url({ protocol: /^https$/ }),
  subject: z.string().regex(/^[A-Z0-9]{3}$/),
});
type RssConfig = z.infer<typeof rssConfigSchema>;

const textOf = z
  .union([z.string(), z.object({ '#text': z.string() })])
  .transform((value) => (typeof value === 'string' ? value : value['#text']));

const linkOf = z.union([
  z.string(),
  z.object({ '@href': z.string() }).transform((value) => value['@href']),
  z
    .array(z.object({ '@href': z.string(), '@rel': z.string().optional() }))
    .transform(
      (links) =>
        (
          links.find((link) => (link['@rel'] ?? 'alternate') === 'alternate') ??
          links[0]
        )?.['@href'] ?? '',
    ),
]);

const itemSchema = z.object({
  title: textOf,
  link: linkOf,
  pubDate: z.string().optional(),
  published: z.string().optional(),
  updated: z.string().optional(),
  'dc:date': z.string().optional(),
  description: textOf.optional(),
  summary: textOf.optional(),
});

const feedSchema = z.object({
  rss: z
    .object({ channel: z.object({ item: z.unknown().optional() }) })
    .optional(),
  feed: z.object({ entry: z.unknown().optional() }).optional(),
  'rdf:RDF': z.object({ item: z.unknown().optional() }).optional(),
});

const KIND_RULES: readonly (readonly [RegExp, DocumentKind])[] = [
  [/minutes|account of the monetary policy/i, 'minutes'],
  [/speech|remarks|testimony|interview|lecture|panel/i, 'speech'],
  [
    /decision|monetary policy statement|fomc statement|policy rate|interest rate/i,
    'decision',
  ],
  [/statement/i, 'statement'],
];

export const documentKind = (title: string): DocumentKind =>
  KIND_RULES.find(([rule]) => rule.test(title))?.[1] ?? 'press';

const stripTags = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export class RssDocuments implements DocumentsConnector {
  readonly kind = 'documents';

  constructor(
    private readonly config: RssConfig,
    private readonly http: SourceHttp,
  ) {}

  async documents(): Promise<SourceDocument[]> {
    const feed = await this.http.xml({ url: this.config.url }, feedSchema);
    const raw = asList(
      feed.rss?.channel.item ?? feed.feed?.entry ?? feed['rdf:RDF']?.item,
    );
    return raw.flatMap((entry) => {
      const item = itemSchema.safeParse(entry);
      if (!item.success) return [];
      const published = new Date(
        item.data.pubDate ??
          item.data.published ??
          item.data.updated ??
          item.data['dc:date'] ??
          '',
      );
      const url = item.data.link.trim();
      if (Number.isNaN(published.getTime()) || !url) return [];
      const title = stripTags(item.data.title);
      const summary = item.data.description ?? item.data.summary;
      return [
        {
          externalId: createHash('sha256').update(url).digest('hex'),
          title,
          url,
          kind: documentKind(title),
          publishedAt: published,
          summary: summary ? stripTags(summary).slice(0, 2000) : null,
        },
      ];
    });
  }
}
