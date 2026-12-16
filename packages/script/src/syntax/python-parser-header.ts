import type { BinaryOperator, Property, ScriptHeader } from './ast';
import { findIn, joinSpans, ParseAbort, SCRIPT_KINDS } from './parser-support';
import type { Token } from './tokens';
import { PythonParserBase } from './python-parser-base';

export abstract class PythonHeaderParser extends PythonParserBase {
  protected override binaryOperator(token: Token): BinaryOperator | undefined {
    if (token.kind === 'keyword') {
      if (token.text === 'and') return '&&';
      if (token.text === 'or') return '||';
    }
    return super.binaryOperator(token);
  }

  protected override parseHeader(): ScriptHeader | undefined {
    const token = this.current;
    const scriptKind =
      token.kind === 'identifier'
        ? findIn(SCRIPT_KINDS, token.text)
        : undefined;
    if (!scriptKind || !this.isOperator('(', this.peekToken(1))) {
      this.diagnostics.error(
        'P010',
        'A script must start with indicator("Name"), strategy("Name"), library("Name") or tool("Name")',
        token.span,
      );
      return undefined;
    }
    try {
      this.advance();
      this.expectOperator('(');
      const title = this.parseExpression();
      const properties = this.parseKeywordProperties(true);
      const close = this.expectOperator(')');
      this.expectStatementEnd();
      return {
        id: this.id(),
        span: joinSpans(token.span, close.span),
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

  protected parseKeywordProperties(inParentheses: boolean): Property[] {
    const properties: Property[] = [];
    while (this.matchOperator(',')) {
      if (inParentheses && this.isOperator(')')) break;
      properties.push(this.parseKeywordProperty());
    }
    return properties;
  }

  protected parseKeywordProperty(): Property {
    const key = this.current;
    if (key.kind !== 'identifier' && key.kind !== 'keyword') {
      this.fail('P002', 'Expected property name');
    }
    this.advance();
    this.expectOperator('=');
    const value = this.parseExpression();
    return {
      id: this.id(),
      span: joinSpans(key.span, value.span),
      key: key.text,
      keySpan: key.span,
      value,
    };
  }

  protected override parseOutputProperties(): Property[] {
    return this.parseKeywordProperties(false);
  }
}
