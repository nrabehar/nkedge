import type { Program, Property, ScriptHeader } from './ast';
import { SCRIPT_KINDS, findIn, ParseAbort, joinSpans } from './parser-support';
import { OutputParser } from './parser-output';

export class Parser extends OutputParser {
  parseProgram(): Program {
    this.skipNewlines();
    const start = this.current.span;
    const header = this.parseHeader();
    const body = this.parseStatementList(() => this.atEnd());
    const end = this.previousSpan(start);
    return { id: this.id(), span: joinSpans(start, end), header, body };
  }

  protected parseHeader(): ScriptHeader | undefined {
    const token = this.current;
    const scriptKind =
      token.kind === 'identifier'
        ? findIn(SCRIPT_KINDS, token.text)
        : undefined;
    if (!scriptKind) {
      this.diagnostics.error(
        'P010',
        'A script must start with indicator "Name", strategy "Name", library "Name" or tool "Name"',
        token.span,
      );
      return undefined;
    }
    try {
      this.advance();
      const title = this.parseExpression();
      const properties = this.isOperator('{') ? this.parseProperties() : [];
      this.expectStatementEnd();
      return {
        id: this.id(),
        span: joinSpans(token.span, this.previousSpan(token.span)),
        scriptKind,
        title,
        properties,
      };
    } catch (error) {
      if (!(error instanceof ParseAbort)) throw error;
      this.recover();
      return undefined;
    }
  }

  protected parseProperties(): Property[] {
    this.expectOperator('{');
    const properties: Property[] = [];
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      const key = this.current;
      if (key.kind !== 'identifier' && key.kind !== 'keyword') {
        this.fail('P002', 'Expected property name');
      }
      this.advance();
      this.expectOperator(':');
      const value = this.parseExpression();
      properties.push({
        id: this.id(),
        span: joinSpans(key.span, value.span),
        key: key.text,
        keySpan: key.span,
        value,
      });
      if (this.current.kind === 'newline') this.skipNewlines();
      else if (!this.isOperator('}')) this.expectOperator(',');
      this.skipNewlines();
    }
    this.expectOperator('}');
    return properties;
  }
}
