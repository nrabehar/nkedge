import { DiagnosticBag } from './diagnostics';
import {
  CONTINUING_KEYWORDS,
  KEYWORDS,
  type Token,
  type TokenKind,
} from './tokens';

const THREE_CHAR_OPERATORS = ['...'];
const TWO_CHAR_OPERATORS = [
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '|>',
  '??',
  '->',
];
const ONE_CHAR_OPERATORS = '+-*/%<>=!:,.()[]{}';
const CLOSING_BRACKETS = new Set([')', ']', '}']);
const BRACKET_PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

const isDigit = (char: string): boolean => char >= '0' && char <= '9';
const isHexDigit = (char: string): boolean =>
  isDigit(char) || (char >= 'a' && char <= 'f') || (char >= 'A' && char <= 'F');
const isIdentifierStart = (char: string): boolean =>
  (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z') || char === '_';
const isIdentifierPart = (char: string): boolean =>
  isIdentifierStart(char) || isDigit(char);

const STRING_ESCAPES: Record<string, string> = {
  n: '\n',
  t: '\t',
  r: '\r',
  '0': '\0',
  '\\': '\\',
  '"': '"',
  "'": "'",
};

class Lexer {
  private position = 0;
  private readonly tokens: Token[] = [];
  private readonly brackets: string[] = [];

  private readonly text: string;
  private readonly diagnostics: DiagnosticBag;
  constructor(text: string, diagnostics: DiagnosticBag) {
    this.text = text;
    this.diagnostics = diagnostics;
  }

  run(): Token[] {
    while (this.position < this.text.length) this.scanToken();
    this.push('eof', '', this.position, this.position);
    return this.tokens;
  }

  private cur(): string {
    return this.text[this.position] ?? '';
  }

  private peek(offset: number): string {
    return this.text[this.position + offset] ?? '';
  }

  private push(
    kind: TokenKind,
    text: string,
    start: number,
    end: number,
  ): void {
    this.tokens.push({ kind, text, span: { start, end } });
  }

  private scanToken(): void {
    const char = this.cur();
    if (char === ' ' || char === '\t' || char === '\r') {
      this.position++;
    } else if (char === '\n') {
      this.scanNewline();
    } else if (char === ';') {
      this.pushNewline(this.position, ';');
      this.position++;
    } else if (char === '/' && this.peek(1) === '/') {
      this.skipLineComment();
    } else if (char === '/' && this.peek(1) === '*') {
      this.skipBlockComment();
    } else if (isDigit(char)) {
      this.scanNumber();
    } else if (char === '"' || char === "'") {
      this.scanString(char);
    } else if (char === '#') {
      this.scanColor();
    } else if (isIdentifierStart(char)) {
      this.scanWord();
    } else {
      this.scanOperator();
    }
  }

  private scanNewline(): void {
    this.pushNewline(this.position, '\n');
    this.position++;
  }

  private pushNewline(at: number, text: string): void {
    const top = this.brackets[this.brackets.length - 1];
    if (top === '(' || top === '[') return;
    const last = this.tokens[this.tokens.length - 1];
    if (!last || last.kind === 'newline') return;
    if (this.continuesLine(last) || this.nextLineContinues(at + 1)) return;
    this.push('newline', text, at, at + 1);
  }

  private continuesLine(last: Token): boolean {
    if (last.kind === 'keyword') return CONTINUING_KEYWORDS.has(last.text);
    if (last.kind !== 'operator') return false;
    return !CLOSING_BRACKETS.has(last.text) && last.text !== '{';
  }

  private nextLineContinues(from: number): boolean {
    let index = from;
    while (/\s/.test(this.text[index] ?? 'x')) index++;
    const next = this.text.slice(index, index + 2);
    return next === '|>' || next === '??';
  }

  private skipLineComment(): void {
    while (this.position < this.text.length && this.cur() !== '\n') {
      this.position++;
    }
  }

  private skipBlockComment(): void {
    const start = this.position;
    this.position += 2;
    while (
      this.position < this.text.length &&
      !(this.cur() === '*' && this.peek(1) === '/')
    ) {
      this.position++;
    }
    if (this.position >= this.text.length) {
      this.diagnostics.error('L003', 'Unterminated block comment', {
        start,
        end: this.position,
      });
      return;
    }
    this.position += 2;
  }

  private scanNumber(): void {
    const start = this.position;
    if (this.cur() === '0' && (this.peek(1) === 'x' || this.peek(1) === 'X')) {
      this.position += 2;
      while (isHexDigit(this.cur()) || this.cur() === '_') this.position++;
      this.push('int', this.cleanNumber(start), start, this.position);
      return;
    }
    let isFloat = false;
    this.consumeDigits();
    if (this.cur() === '.' && isDigit(this.peek(1))) {
      isFloat = true;
      this.position++;
      this.consumeDigits();
    }
    if (
      (this.cur() === 'e' || this.cur() === 'E') &&
      (isDigit(this.peek(1)) ||
        ((this.peek(1) === '+' || this.peek(1) === '-') &&
          isDigit(this.peek(2))))
    ) {
      isFloat = true;
      this.position += 2;
      this.consumeDigits();
    }
    this.push(
      isFloat ? 'float' : 'int',
      this.cleanNumber(start),
      start,
      this.position,
    );
  }

  private consumeDigits(): void {
    while (isDigit(this.cur()) || this.cur() === '_') this.position++;
  }

  private cleanNumber(start: number): string {
    return this.text.slice(start, this.position).replaceAll('_', '');
  }

  private scanString(quote: string): void {
    const start = this.position;
    this.position++;
    let value = '';
    while (this.position < this.text.length && this.cur() !== quote) {
      if (this.cur() === '\n') break;
      if (this.cur() === '\\') {
        value += this.scanEscape();
      } else {
        value += this.cur();
        this.position++;
      }
    }
    if (this.cur() !== quote) {
      this.diagnostics.error('L001', 'Unterminated string literal', {
        start,
        end: this.position,
      });
    } else {
      this.position++;
    }
    this.push('string', value, start, this.position);
  }

  private scanEscape(): string {
    const escape = this.peek(1);
    this.position += 2;
    const mapped = STRING_ESCAPES[escape];
    if (mapped !== undefined) return mapped;
    this.diagnostics.error('L002', `Unknown escape sequence \\${escape}`, {
      start: this.position - 2,
      end: this.position,
    });
    return escape;
  }

  private scanColor(): void {
    const start = this.position;
    this.position++;
    while (isHexDigit(this.cur())) this.position++;
    const digits = this.text.slice(start + 1, this.position);
    if (![3, 6, 8].includes(digits.length)) {
      this.diagnostics.error(
        'L004',
        'Color literal must be #RGB, #RRGGBB or #RRGGBBAA',
        { start, end: this.position },
      );
    }
    this.push('color', digits, start, this.position);
  }

  private scanWord(): void {
    const start = this.position;
    while (isIdentifierPart(this.cur())) this.position++;
    const word = this.text.slice(start, this.position);
    this.push(
      KEYWORDS.has(word) ? 'keyword' : 'identifier',
      word,
      start,
      this.position,
    );
  }

  private scanOperator(): void {
    const start = this.position;
    const three = this.text.slice(start, start + 3);
    const two = this.text.slice(start, start + 2);
    let operator: string | undefined;
    if (THREE_CHAR_OPERATORS.includes(three)) operator = three;
    else if (TWO_CHAR_OPERATORS.includes(two)) operator = two;
    else if (ONE_CHAR_OPERATORS.includes(this.cur())) operator = this.cur();
    if (operator === undefined) {
      this.diagnostics.error('L005', `Unexpected character '${this.cur()}'`, {
        start,
        end: start + 1,
      });
      this.position++;
      return;
    }
    this.position += operator.length;
    this.trackBracket(operator);
    this.push('operator', operator, start, this.position);
  }

  private trackBracket(operator: string): void {
    if (operator === '(' || operator === '[' || operator === '{') {
      this.brackets.push(operator);
      return;
    }
    const opener = BRACKET_PAIRS[operator];
    if (
      opener !== undefined &&
      this.brackets[this.brackets.length - 1] === opener
    ) {
      this.brackets.pop();
    }
  }
}

export const lex = (text: string, diagnostics: DiagnosticBag): Token[] =>
  new Lexer(text, diagnostics).run();
