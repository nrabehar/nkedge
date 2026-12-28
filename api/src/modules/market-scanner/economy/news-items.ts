interface Item {
  subject: string;
  title: string;
  publishedAt: Date;
}

const keyOf = ({ subject, title, publishedAt }: Item): string =>
  [
    subject,
    publishedAt.toISOString().slice(0, 10),
    title
      .toLowerCase()
      .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
      .trim(),
  ].join('|');

export const withoutRepeats = <T extends Item>(items: readonly T[]): T[] =>
  [
    ...new Map(
      items.toReversed().map((item) => [keyOf(item), item] as const),
    ).values(),
  ].toReversed();
