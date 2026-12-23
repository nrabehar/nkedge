import { PineParser, tokenizePine, type PineExpression } from './pine-syntax';

type Token = ReturnType<typeof tokenizePine>[number];

export const COMPOUND: Readonly<Record<string, string>> = {
  '+=': '+',
  '-=': '-',
  '*=': '*',
  '/=': '/',
  '%=': '%',
};

export const parseTokens = (tokens: Token[], start: number): PineExpression => {
  const parser = new PineParser(tokens.slice(start));
  const expression = parser.parseExpression();
  if (!parser.atEnd()) throw new Error('Unexpected text after the expression');
  return expression;
};

export const assignmentStart = (tokens: Token[]): number => {
  let depth = 0;
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'operator') continue;
    if (token.text === '(' || token.text === '[') depth += 1;
    else if (token.text === ')' || token.text === ']') depth -= 1;
    else if (
      depth === 0 &&
      (token.text === '=' || token.text === ':=' || token.text in COMPOUND)
    ) {
      return index;
    }
  }
  return -1;
};
