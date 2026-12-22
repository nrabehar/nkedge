import { analyze } from '../compile';
import { toPythonStyle } from '../convert';
import { exportMql5 } from '../export/mql5';
import { exportPine } from '../export/pine';
import { backtest } from '../backtest';
import { run } from '../runtime/run';
import { requiredFrames } from '../runtime/requirements';
import type { Output } from '../runtime/outputs';
import { resolveParams } from '../runtime/params';
import type { Analysis } from '../semantic/symbols';
import { optimize } from './optimize';
import { parseRequest, RequestError, type Market } from './wire';

export interface Failure {
  ok: false;
  error: { code: string; message: string };
}

const describe = (analysis: Analysis) =>
  analysis.diagnostics.map((item) => {
    const position = analysis.source.positionAt(item.span.start);
    return {
      severity: item.severity,
      code: item.code,
      message: item.message,
      line: position.line,
      column: position.column,
    };
  });

const seconds = (output: Output): Output =>
  output.kind === 'draw'
    ? {
        ...output,
        items: output.items.map((item) => ({
          ...item,
          x1: item.x1 / 1000,
          x2: item.x2 / 1000,
        })),
      }
    : output;

const prepare = (market: Market) => {
  const analysis = analyze(market.source);
  const failed = analysis.diagnostics.filter(
    (item) => item.severity === 'error',
  );
  if (failed.length > 0) {
    throw new RequestError(
      'invalid-script',
      failed
        .map((item) => {
          const position = analysis.source.positionAt(item.span.start);
          return `${position.line}:${position.column} ${item.code} ${item.message}`;
        })
        .join('\n'),
    );
  }
  return analysis;
};

const check = (source: string, step: number, params: Market['params']) => {
  const analysis = analyze(source);
  const broken = analysis.diagnostics.some((item) => item.severity === 'error');
  const frames = broken
    ? []
    : requiredFrames(analysis, step, params).map((item) => ({
        text: item.text,
        seconds: item.seconds,
        months: item.months,
      }));
  return {
    kind: analysis.script.kind,
    title: analysis.script.title,
    strategy: analysis.script.strategy ?? null,
    params: analysis.params.map((item) => ({
      name: item.name,
      label: item.label,
      kind: item.kind,
      default: item.defaultValue,
      min: item.min ?? null,
      max: item.max ?? null,
      step: item.step ?? null,
      options: item.options ?? null,
    })),
    resolved: resolveParams(analysis.params, params),
    frames,
    diagnostics: describe(analysis),
  };
};

const execute = (request: ReturnType<typeof parseRequest>) => {
  switch (request.command) {
    case 'check':
      return check(request.source, request.step, request.params);
    case 'run': {
      const analysis = prepare(request);
      const result = run(analysis, request.candles, {
        params: request.params,
        symbol: request.symbol,
        frames: request.frames,
        liveLastBar: request.live,
      });
      return {
        outputs: result.outputs.map(seconds),
        alerts: result.alerts,
        traces: result.traces,
        orders: result.orders,
        params: result.params,
        error: result.error ?? null,
      };
    }
    case 'backtest': {
      const analysis = prepare(request);
      const { run: script, backtest: result } = backtest(
        analysis,
        request.candles,
        {
          params: request.params,
          symbol: request.symbol,
          frames: request.frames,
          strategy: request.strategy,
        },
      );
      return {
        ...result,
        trades: result.trades.map((trade) => ({
          ...trade,
          entryTime: trade.entryTime / 1000,
          exitTime: trade.exitTime / 1000,
        })),
        openTrades: result.openTrades.map((trade) => ({
          ...trade,
          entryTime: trade.entryTime / 1000,
        })),
        error: script.error ?? null,
      };
    }
    case 'optimize': {
      const analysis = prepare(request);
      return optimize(
        analysis,
        request,
        request.strategy,
        request.grid,
        request.metric,
        request.top,
        request.validation,
      );
    }
    case 'convert':
      return { source: toPythonStyle(request.source) };
    case 'export': {
      const analysis = analyze(request.source);
      const result =
        request.target === 'pine' ? exportPine(analysis) : exportMql5(analysis);
      return {
        code: result.code,
        diagnostics: result.diagnostics.map((item) => {
          const position = analysis.source.positionAt(item.span.start);
          return {
            severity: item.severity,
            code: item.code,
            message: item.message,
            line: position.line,
            column: position.column,
          };
        }),
      };
    }
    default: {
      const unreachable: never = request;
      return unreachable;
    }
  }
};

export const handle = (raw: unknown): object | Failure => {
  try {
    return { ok: true, ...execute(parseRequest(raw)) };
  } catch (thrown) {
    if (thrown instanceof RequestError) {
      return {
        ok: false,
        error: { code: thrown.code, message: thrown.message },
      };
    }
    if (thrown instanceof Error) {
      return {
        ok: false,
        error: { code: 'failed', message: thrown.message },
      };
    }
    throw thrown;
  }
};
