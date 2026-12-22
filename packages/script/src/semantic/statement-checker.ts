import type {
  Assignment,
  Qualifier,
  Statement,
  VariableDeclaration,
} from '../syntax/ast';
import type { ExprInfo, VariableOrigin, VariableSymbol } from './symbols';
import {
  ANY,
  BOOL,
  INT,
  NUMBER,
  VOID,
  isNumeric,
  isPrimitive,
  resolveTypeNode,
  typeToString,
  type Type,
} from './types';
import { info } from './check-support';
import { CallChecker } from './call-checker';

export abstract class StatementChecker extends CallChecker {
  protected checkLocalStatement(statement: Statement): ExprInfo | undefined {
    switch (statement.kind) {
      case 'declaration':
        this.checkLocalDeclaration(statement);
        return undefined;
      case 'assignment':
        this.checkAssignment(statement);
        return undefined;
      case 'expressionStatement':
        return this.check(statement.expression);
      case 'for':
      case 'forIn':
      case 'while':
        this.checkLoop(statement);
        return undefined;
      case 'break':
      case 'continue':
        if (this.loops === 0) {
          this.error(
            'S032',
            `'${statement.kind}' is only valid inside a loop`,
            statement.span,
          );
        }
        return undefined;
      case 'return': {
        const frame = this.frames[this.frames.length - 1];
        if (!frame) {
          this.error(
            'S033',
            "'return' is only valid inside a function",
            statement.span,
          );
          return undefined;
        }
        frame.returns.push(
          statement.value ? this.check(statement.value) : info(VOID, 'const'),
        );
        return undefined;
      }
      default:
        this.error(
          'S011',
          'This statement is only allowed at the top level of a script',
          statement.span,
        );
        return undefined;
    }
  }

  protected checkLoop(
    statement: Statement & { kind: 'for' | 'forIn' | 'while' },
  ): void {
    this.conditional += 1;
    this.loops += 1;
    this.pushScope();
    if (statement.kind === 'for') {
      this.checkForHead(statement);
    } else if (statement.kind === 'forIn') {
      this.checkForInHead(statement);
    } else {
      const condition = this.check(statement.condition);
      this.expect(
        BOOL,
        condition.type,
        statement.condition.span,
        'The condition',
      );
    }
    for (const inner of statement.body.statements)
      this.checkLocalStatement(inner);
    this.popScope();
    this.loops -= 1;
    this.conditional -= 1;
  }

  protected checkForHead(statement: Statement & { kind: 'for' }): void {
    const from = this.check(statement.from);
    const to = this.check(statement.to);
    this.expect(NUMBER, from.type, statement.from.span, 'A loop bound');
    this.expect(NUMBER, to.type, statement.to.span, 'A loop bound');
    if (statement.step) {
      const step = this.check(statement.step);
      this.expect(NUMBER, step.type, statement.step.span, 'A loop step');
    }
    const integral =
      isPrimitive(from.type, 'int') && isPrimitive(to.type, 'int');
    const variable = this.declare(
      statement.variable.name,
      'loop',
      integral ? INT : NUMBER,
      'bar',
      statement.variable.span,
    );
    this.declarations.set(statement.id, [variable]);
  }

  protected checkForInHead(statement: Statement & { kind: 'forIn' }): void {
    const iterable = this.check(statement.iterable);
    const element = iterable.type.kind === 'list' ? iterable.type.element : ANY;
    if (iterable.type.kind !== 'list' && iterable.type.kind !== 'any') {
      this.error(
        'S020',
        `Only lists can be looped over, this is ${typeToString(iterable.type)}`,
        statement.iterable.span,
      );
    }
    const symbols: VariableSymbol[] = [];
    if (statement.indexVariable) {
      symbols.push(
        this.declare(
          statement.indexVariable.name,
          'loop',
          INT,
          'bar',
          statement.indexVariable.span,
        ),
      );
    }
    symbols.push(
      this.declare(
        statement.variable.name,
        'loop',
        element,
        'bar',
        statement.variable.span,
      ),
    );
    this.declarations.set(statement.id, symbols);
  }

  protected checkLocalDeclaration(statement: VariableDeclaration): void {
    if (statement.persistent) {
      this.error(
        'S016',
        "'varip' is only allowed at the top level",
        statement.span,
      );
    }
    if (statement.recurrence) {
      this.error(
        'S012',
        "'then' defines a series over time and is only allowed at the top level",
        statement.recurrence.span,
      );
    }
    this.bindDeclaration(statement, statement.mutable ? 'mut' : 'let');
  }

  protected checkTopLevelDeclaration(statement: VariableDeclaration): void {
    if (statement.persistent && !statement.recurrence) {
      this.error(
        'S016',
        "'varip' keeps a value between ticks, so it needs 'then', like let varip n = 0 then n + 1",
        statement.span,
      );
    }
    if (statement.mutable) {
      this.error(
        'S013',
        'Mutable variables are only allowed inside functions. At the top level, use let ... then ...',
        statement.span,
      );
    }
    this.bindDeclaration(statement, 'let');
  }

  protected bindDeclaration(
    statement: VariableDeclaration,
    origin: VariableOrigin,
  ): void {
    const initializer = this.check(statement.initializer);
    const annotated = statement.typeAnnotation
      ? resolveTypeNode(statement.typeAnnotation, this.recordNames)
      : undefined;
    if (statement.typeAnnotation && !annotated) {
      this.error(
        'S004',
        `Unknown type '${statement.typeAnnotation.name}'`,
        statement.typeAnnotation.span,
      );
    }
    const type = annotated ?? initializer.type;
    if (annotated)
      this.expect(
        annotated,
        initializer.type,
        statement.initializer.span,
        'The initial value',
      );
    if (type.kind === 'none') {
      this.error(
        'S005',
        'A variable that starts as none needs a type, for example let x: number = none',
        statement.span,
      );
    }
    const qualifier: Qualifier = statement.recurrence
      ? 'bar'
      : initializer.qualifier;
    const symbols = this.declarePattern(statement, origin, type, qualifier);
    this.declarations.set(statement.id, symbols);
    if (!statement.recurrence) return;
    for (const symbol of symbols) symbol.defining = !statement.persistent;
    const recurrence = this.check(statement.recurrence);
    for (const symbol of symbols) symbol.defining = false;
    this.expect(
      type,
      recurrence.type,
      statement.recurrence.span,
      'The recurrence',
    );
  }

  protected declarePattern(
    statement: VariableDeclaration,
    origin: VariableOrigin,
    type: Type,
    qualifier: Qualifier,
  ): VariableSymbol[] {
    const pattern = statement.pattern;
    if (pattern.kind === 'identifier') {
      return [
        this.declare(pattern.name, origin, type, qualifier, pattern.span),
      ];
    }
    if (type.kind !== 'tuple' && type.kind !== 'any') {
      this.error(
        'S020',
        `Cannot unpack ${typeToString(type)} into ${pattern.elements.length} names`,
        pattern.span,
      );
    } else if (
      type.kind === 'tuple' &&
      type.elements.length !== pattern.elements.length
    ) {
      this.error(
        'S020',
        `Expected ${type.elements.length} names but found ${pattern.elements.length}`,
        pattern.span,
      );
    }
    if (statement.recurrence) {
      this.error(
        'S014',
        'A recurrence defines a single series, not a tuple',
        pattern.span,
      );
    }
    return pattern.elements.map((element, index) =>
      this.declare(
        element.name,
        origin,
        type.kind === 'tuple' ? (type.elements[index] ?? ANY) : ANY,
        qualifier,
        element.span,
      ),
    );
  }

  protected checkAssignment(statement: Assignment): void {
    const target = statement.target;
    const value = this.check(statement.value);
    if (target.kind === 'identifier') {
      const symbol = this.lookup(target.name);
      if (!symbol) {
        this.error('S001', `Unknown name '${target.name}'`, target.span);
        return;
      }
      this.resolutions.set(target.id, { kind: 'variable', symbol });
      this.infos.set(target.id, info(symbol.type, 'bar'));
      if (symbol.origin !== 'mut') {
        this.error(
          'S015',
          `'${target.name}' cannot be reassigned. Declare it with let mut inside a function`,
          target.span,
        );
        return;
      }
      this.expectAssignable(statement, symbol.type, value.type);
      return;
    }
    if (target.kind === 'member') {
      this.expectAssignable(statement, this.check(target).type, value.type);
      return;
    }
    if (target.kind === 'index') {
      this.expectAssignable(statement, this.check(target).type, value.type);
      return;
    }
    this.error(
      'S015',
      'Only mutable variables, list elements and record fields can be assigned',
      target.span,
    );
  }

  protected expectAssignable(
    statement: Assignment,
    target: Type,
    value: Type,
  ): void {
    if (statement.operator === '=') {
      this.expect(target, value, statement.value.span, 'The assigned value');
    } else if (!isNumeric(target) || !isNumeric(value)) {
      this.error(
        'S020',
        `'${statement.operator}' needs numbers`,
        statement.span,
      );
    }
  }
}
