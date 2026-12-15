import type { Span } from './source';

export type Severity = 'error' | 'warning' | 'info';

export interface Diagnostic {
  severity: Severity;
  code: string;
  message: string;
  span: Span;
}

export class DiagnosticBag {
  private readonly items: Diagnostic[] = [];

  report(severity: Severity, code: string, message: string, span: Span): void {
    this.items.push({ severity, code, message, span });
  }

  error(code: string, message: string, span: Span): void {
    this.report('error', code, message, span);
  }

  warning(code: string, message: string, span: Span): void {
    this.report('warning', code, message, span);
  }

  get hasErrors(): boolean {
    return this.items.some((item) => item.severity === 'error');
  }

  toArray(): Diagnostic[] {
    return this.items.toSorted((a, b) => a.span.start - b.span.start);
  }
}
