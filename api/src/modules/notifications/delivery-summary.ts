import type { OutgoingMessage } from './message';

const LISTED = 8;

export interface SummaryItem {
  id: string;
  title: string;
  createdAt: Date;
}

export const summaryOf = (
  items: readonly SummaryItem[],
  link: string,
): OutgoingMessage => {
  const newest = items.toSorted(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
  const rest = newest.length - LISTED;
  return {
    id: newest[0]?.id ?? '',
    type: 'system',
    title: `${newest.length} notifications during your quiet hours`,
    body: [
      ...newest.slice(0, LISTED).map((item) => `• ${item.title}`),
      ...(rest > 0 ? [`and ${rest} more`] : []),
    ].join('\n'),
    link,
    urgent: false,
    at: newest[0]?.createdAt ?? new Date(),
  };
};
