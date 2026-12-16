import { DiagnosticBag } from './diagnostics';
import {
  CONTINUING_KEYWORDS,
  KEYWORDS,
  PYTHON_KEYWORDS,
  type SourceStyle,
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

const HEADER_CALL =
  /^(?:[ \t\r]*(?:#[^\n]*)?\n)*[ \t]*(?:indicator|strategy|library|tool)[ \t]*\(/;

export const detectStyle = (text: string): SourceStyle =>
  HEADER_CALL.test(text) ? 'python' : 'classic';

const TAB_WIDTH = 8;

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

  private readonly levels: number[] = [0];

  private readonly text: string;
  private readonly diagnostics: DiagnosticBag;
  private readonly python: boolean;
  constructor(text: string, diagnostics: DiagnosticBag, style: SourceStyle) {
    this.text = text;
    this.diagnostics = diagnostics;
    this.python = style === 'python';
  }

  run(): Token[] {
    if (this.python) this.layout(0);
    while (this.position < this.text.length) this.scanToken();
    if (this.python) this.closeLevels();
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
    } else if (!this.python && char === '/' && this.peek(1) === '/') {
      this.skipLineComment();
    } else if (!this.python && char === '/' && this.peek(1) === '*') {
      this.skipBlockComment();
    } else if (this.python && char === '#' && !this.colorAt(this.position)) {
      this.skipLineComment();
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
    if (this.python) this.layout(this.position);
  }

  private colorAt(at: number): boolean {
    let end = at + 1;
    while (isHexDigit(this.text[end] ?? '')) end++;
    return (
      [3, 6, 8].includes(end - at - 1) &&
      !isIdentifierPart(this.text[end] ?? '')
    );
  }

  private layout(from: number): void {
    if (this.brackets.length > 0) return;
    const last = this.tokens[this.tokens.length - 1];
    if (last && last.kind !== 'newline') return;
    let index = from;
    let width = 0;
    for (;;) {
      width = 0;
      while (this.text[index] === ' ' || this.text[index] === '\t') {
        width +=
          this.text[index] === '\t' ? TAB_WIDTH - (width % TAB_WIDTH) : 1;
        index++;
      }
      const char = this.text[index];
      if (char === undefined) return;
      if (char === '\r' || char === '\n') {
        index++;
        continue;
      }
      if (char === '#' && !this.colorAt(index)) {
        while (index < this.text.length && this.text[index] !== '\n') index++;
        continue;
      }
      break;
    }
    const top = this.levels[this.levels.length - 1] ?? 0;
    if (width > top) {
      const before = this.tokens[this.tokens.length - 2];
      if (before?.kind === 'operator' && before.text === ':') {
        this.tokens.pop();
        this.push('operator', '{', index, index);
        this.levels.push(width);
      } else {
        this.diagnostics.error('L006', 'Unexpected indentation', {
          start: from,
          end: index,
        });
      }
      return;
    }
    if (width === top) return;
    while (width < (this.levels[this.levels.length - 1] ?? 0)) {
      this.levels.pop();
      this.push('operator', '}', index, index);
    }
    if ((this.levels[this.levels.length - 1] ?? 0) !== width) {
      this.diagnostics.error('L006', 'Inconsistent indentation', {
        start: from,
        end: index,
      });
      this.levels.push(width);
    }
    const word = /^[A-Za-z_]+/.exec(this.text.slice(index, index + 5))?.[0];
    if (word !== 'else' && word !== 'elif') {
      this.push('newline', '\n', index, index);
    }
  }

  private closeLevels(): void {
    while (this.levels.length > 1) {
      this.levels.pop();
      this.push('operator', '}', this.position, this.position);
    }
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
    if (this.python && last.text === ':') return false;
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
    const keyword = this.python
      ? PYTHON_KEYWORDS.has(word) || KEYWORDS.has(word)
      : KEYWORDS.has(word);
    this.push(keyword ? 'keyword' : 'identifier', word, start, this.position);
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

export const lex = (
  text: string,
  diagnostics: DiagnosticBag,
  style: SourceStyle = detectStyle(text),
): Token[] => new Lexer(text, diagnostics, style).run();
