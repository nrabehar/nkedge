import type { Block, Identifier, Property, Statement } from './ast';
import { DiagnosticBag } from './diagnostics';
import type { Span } from './source';
import type { Token } from './tokens';
import { ParseAbort } from './parser-support';

export abstract class ParserBase {
  protected index = 0;

  protected nextId = 1;

  protected readonly tokens: Token[];

  protected readonly diagnostics: DiagnosticBag;

  constructor(tokens: Token[], diagnostics: DiagnosticBag) {
    this.tokens = tokens;
    this.diagnostics = diagnostics;
  }

  protected id(): number {
    return this.nextId++;
  }

  protected get current(): Token {
    return this.tokens[this.index] ?? this.tokens[this.tokens.length - 1]!;
  }

  protected peekToken(offset: number): Token {
    return (
      this.tokens[this.index + offset] ?? this.tokens[this.tokens.length - 1]!
    );
  }

  protected previousSpan(fallback: Span): Span {
    return this.tokens[this.index - 1]?.span ?? fallback;
  }

  protected atEnd(): boolean {
    return this.current.kind === 'eof';
  }

  protected isOperator(text: string, token: Token = this.current): boolean {
    return token.kind === 'operator' && token.text === text;
  }

  protected isKeyword(text: string, token: Token = this.current): boolean {
    return token.kind === 'keyword' && token.text === text;
  }

  protected advance(): Token {
    const token = this.current;
    if (token.kind !== 'eof') this.index++;
    return token;
  }

  protected matchOperator(text: string): Token | undefined {
    return this.isOperator(text) ? this.advance() : undefined;
  }

  protected matchKeyword(text: string): Token | undefined {
    return this.isKeyword(text) ? this.advance() : undefined;
  }

  protected fail(
    code: string,
    message: string,
    span: Span = this.current.span,
  ): never {
    this.diagnostics.error(code, message, span);
    throw new ParseAbort();
  }

  protected expectOperator(text: string): Token {
    const token = this.matchOperator(text);
    if (!token) this.fail('P001', `Expected '${text}'`);
    return token;
  }

  protected expectKeyword(text: string): Token {
    const token = this.matchKeyword(text);
    if (!token) this.fail('P001', `Expected '${text}'`);
    return token;
  }

  protected expectIdentifier(what = 'identifier'): Identifier {
    const token = this.current;
    if (token.kind !== 'identifier') this.fail('P002', `Expected ${what}`);
    this.advance();
    return {
      id: this.id(),
      span: token.span,
      kind: 'identifier',
      name: token.text,
    };
  }

  protected skipNewlines(): void {
    while (this.current.kind === 'newline') this.advance();
  }

  protected abstract parseProperties(): Property[];

  protected abstract parseBlock(): Block;

  protected abstract parseParam(): Statement;

  protected abstract parseOutput(): Statement;

  protected abstract parseAnchor(): Statement;
}
