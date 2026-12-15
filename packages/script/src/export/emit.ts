import type { Span } from '../syntax/source';

export interface ExportDiagnostic {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  span: Span;
}

export interface ExportResult {
  code: string;
  diagnostics: ExportDiagnostic[];
}

export interface Emitted {
  text: string;
  precedence: number;
  series?: string;
  whole?: string;
  parts?: readonly Emitted[];
}

export const TERNARY = 1;
export const OR = 2;
export const AND = 3;
export const EQUALITY = 4;
export const COMPARISON = 5;
export const ADDITIVE = 6;
export const MULTIPLICATIVE = 7;
export const UNARY = 8;
const ATOM = 10;

export const atom = (text: string): Emitted => ({ text, precedence: ATOM });

export const wrap = (item: Emitted, minimum: number): string =>
  item.precedence < minimum ? `(${item.text})` : item.text;

export const hex = (value: number): string =>
  value.toString(16).padStart(2, '0');

export const quote = (value: string): string => JSON.stringify(value);

export const failedExport = (span: Span): ExportResult => ({
  code: '',
  diagnostics: [
    {
      code: 'E000',
      severity: 'error',
      message: 'Fix the errors of the script before exporting it',
      span,
    },
  ],
});
