import type { Property, Statement } from './ast';
import { OUTPUT_KINDS, DRAW_SHAPES, findIn, joinSpans } from './parser-support';
import { StatementParser } from './parser-statement';

export abstract class OutputParser extends StatementParser {
  protected parseParam(): Statement {
    const keyword = this.advance();
    const name = this.expectIdentifier('parameter name');
    const typeAnnotation = this.matchOperator(':')
      ? this.parseType()
      : undefined;
    this.expectOperator('=');
    const defaultValue = this.parseExpression();
    const properties = this.isOperator('{') ? this.parseProperties() : [];
    const declaration: Statement = {
      id: this.id(),
      span: joinSpans(keyword.span, this.previousSpan(keyword.span)),
      kind: 'param',
      name,
      defaultValue,
      properties,
    };
    if (typeAnnotation) declaration.typeAnnotation = typeAnnotation;
    return declaration;
  }

  protected parseOutput(): Statement {
    const keyword = this.advance();
    const output = findIn(OUTPUT_KINDS, keyword.text);
    if (!output)
      return this.fail(
        'P004',
        `Unknown statement '${keyword.text}'`,
        keyword.span,
      );
    const statement: Statement = {
      id: this.id(),
      span: keyword.span,
      kind: 'output',
      output,
      properties: [],
    };
    if (output === 'draw') {
      const shape = this.expectIdentifier(
        'shape: line, box, ellipse, note, path or cell',
      );
      const known = findIn(DRAW_SHAPES, shape.name);
      if (!known) {
        return this.fail(
          'P005',
          'A drawing is a line, a box, an ellipse, a note, a path or a cell',
          shape.span,
        );
      }
      statement.shape = known;
      statement.subject = this.parseExpression();
      if (known !== 'note' && known !== 'path' && known !== 'cell') {
        this.expectKeyword('to');
        statement.target = this.parseExpression();
      }
      if (this.matchKeyword('when'))
        statement.condition = this.parseExpression();
    } else if (output === 'enter' || output === 'exit' || output === 'cancel') {
      if (this.current.kind === 'identifier') {
        const side = this.advance();
        if (side.text !== 'long' && side.text !== 'short') {
          return this.fail(
            'P005',
            "An order side is 'long' or 'short'",
            side.span,
          );
        }
        statement.side = side.text;
      } else if (output === 'enter') {
        return this.fail(
          'P005',
          "'enter' needs a side: enter long when ... or enter short when ...",
          this.current.span,
        );
      }
      this.expectKeyword('when');
      statement.condition = this.parseExpression();
    } else if (
      output === 'show' ||
      output === 'level' ||
      output === 'fill' ||
      output === 'candle'
    ) {
      statement.subject = this.parseExpression();
      if (output === 'fill') {
        this.expectKeyword('to');
        statement.target = this.parseExpression();
      }
    } else {
      this.expectKeyword('when');
      statement.condition = this.parseExpression();
    }
    if (this.matchKeyword('as')) statement.title = this.parseExpression();
    statement.properties = this.parseOutputProperties();
    statement.span = joinSpans(keyword.span, this.previousSpan(keyword.span));
    return statement;
  }

  protected parseOutputProperties(): Property[] {
    return this.isOperator('{') ? this.parseProperties() : [];
  }

  protected parseAnchor(): Statement {
    const keyword = this.expectKeyword('anchor');
    const name = this.expectIdentifier('anchor name');
    const properties = this.parseOutputProperties();
    return {
      id: this.id(),
      span: joinSpans(keyword.span, name.span),
      kind: 'anchor',
      name,
      properties,
    };
  }
}
