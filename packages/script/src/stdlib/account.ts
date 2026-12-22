import type { AccountView, CallContext } from '../runtime/context';
import { MISSING } from '../runtime/value';
import { INT, NUMBER, TEXT } from '../semantic/types';
import type { ValueSpec } from './spec';

const value = (
  name: string,
  summary: string,
  type: ValueSpec['type'],
  pick: (view: AccountView) => number | string,
): ValueSpec => ({
  name,
  category: 'account',
  summary,
  type,
  qualifier: 'bar',
  read: (context: CallContext) => {
    const view = context.runtime.account?.view(context.bar);
    return view ? pick(view) : MISSING;
  },
});

export const accountValues: ValueSpec[] = [
  value(
    'position.size',
    'Open quantity, positive when long and negative when short',
    NUMBER,
    (view) => view.size,
  ),
  value(
    'position.side',
    'Direction of the open position: long, short or flat',
    TEXT,
    (view) => view.side,
  ),
  value(
    'position.price',
    'Average entry price of the open position',
    NUMBER,
    (view) => view.price,
  ),
  value(
    'position.profit',
    'Unrealized profit of the open position',
    NUMBER,
    (view) => view.profit,
  ),
  value(
    'position.bars',
    'Bars since the oldest open entry',
    INT,
    (view) => view.bars,
  ),
  value(
    'position.count',
    'Number of open entries stacked in the position',
    INT,
    (view) => view.count,
  ),
  value(
    'account.equity',
    'Cash plus the unrealized profit',
    NUMBER,
    (view) => view.equity,
  ),
  value(
    'account.cash',
    'Capital after closed trades, without open profit',
    NUMBER,
    (view) => view.cash,
  ),
  value(
    'account.netProfit',
    'Profit of the closed trades',
    NUMBER,
    (view) => view.netProfit,
  ),
  value(
    'account.drawdown',
    'Current fall from the equity peak, as a fraction',
    NUMBER,
    (view) => view.drawdown,
  ),
  value(
    'account.trades',
    'Number of closed trades',
    INT,
    (view) => view.trades,
  ),
  value(
    'account.wins',
    'Number of closed trades with a profit',
    INT,
    (view) => view.wins,
  ),
  value(
    'account.losses',
    'Number of closed trades with a loss',
    INT,
    (view) => view.losses,
  ),
  value(
    'account.lastProfit',
    'Profit of the latest closed trade',
    NUMBER,
    (view) => view.lastProfit,
  ),
];
