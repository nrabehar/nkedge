import { findFunction, findValue, isNamespace } from '../stdlib/registry';
import type {
  Block,
  Expression,
  HistoryExpression,
  IfExpression,
  MemberExpression,
  OnExpression,
} from '../syntax/ast';
import { isEffectFree } from '../syntax/purity';
import type { Span } from '../syntax/source';
import { parseTimeframe } from '../runtime/timeframe';
import type { ExprInfo, VariableSymbol } from './symbols';
import {
  ANY,
  BOOL,
  COLOR,
  INT,
  NONE,
  NUMBER,
  TEXT,
  VOID,
  compareQualifiers,
  isNumeric,
  isPrimitive,
  listOf,
  maxQualifier,
  recordOf,
  tupleOf,
  typeToString,
  unify,
  type Type,
} from './types';
import { info, union, strongest, dottedName } from './check-support';
import { CheckerBase } from './checker-base';

export abstract class ExpressionChecker extends CheckerBase {
  protected check(node: Expression): ExprInfo {
    const result = this.checkNode(node);
    this.infos.set(node.id, result);
    return result;
  }

  protected checkNode(node: Expression): ExprInfo {
    switch (node.kind) {
      case 'number':
        return info(node.isInt ? INT : NUMBER, 'const');
      case 'string':
        return info(TEXT, 'const');
      case 'bool':
        return info(BOOL, 'const');
      case 'color':
        return info(COLOR, 'const');
      case 'none':
        return info(NONE, 'const');
      case 'identifier':
        return this.checkIdentifier(node.id, node.name, node.span);
      case 'member':
        return this.checkMember(node);
      case 'unary':
        return this.checkUnary(node.operator, node.operand);
      case 'binary':
        return this.checkBinary(node);
      case 'call':
        return this.checkCall(node);
      case 'index':
        return this.checkIndex(node);
      case 'history':
        return this.checkHistory(node);
      case 'if':
        return this.checkIf(node);
      case 'on':
        return this.checkOn(node);
      case 'array':
        return this.checkList(node.elements, node.span);
      default: {
        const elements = node.elements.map((element) => this.check(element));
        return info(
          tupleOf(elements.map((element) => element.type)),
          strongest(elements),
          union(elements.map((element) => element.params)),
        );
      }
    }
  }

  protected checkIdentifier(
    id: number,
    name: string,
    span: Span,
    past = false,
  ): ExprInfo {
    const variable = this.lookup(name);
    if (variable) {
      this.resolutions.set(id, { kind: 'variable', symbol: variable });
      if (this.onScope > 0 && !this.visibleInOn(variable)) {
        this.error(
          'S061',
          `'${name}' changes from bar to bar outside the on block, so it is not visible inside. Only params and constants are shared; compute it again inside the block`,
          span,
        );
      }
      if (variable.defining && !past) {
        this.error(
          'S021',
          `Inside its own definition, '${name}' can only be read as ${name}.prev`,
          span,
        );
      }
      return info(
        variable.type,
        variable.polymorphic ? 'const' : variable.qualifier,
        variable.polymorphic ? [variable] : [],
      );
    }
    if (this.userFunctions.has(name) || findFunction(name)) {
      this.error(
        'S022',
        `'${name}' is a function; call it with parentheses`,
        span,
      );
      return info(ANY, 'const');
    }
    const value = findValue(name);
    if (value) {
      this.resolutions.set(id, { kind: 'value', spec: value });
      return info(value.type, value.qualifier);
    }
    if (isNamespace(name)) {
      this.error(
        'S023',
        `'${name}' is a group; pick one of its members, like ${name}.something`,
        span,
      );
      return info(ANY, 'const');
    }
    this.error('S001', `Unknown name '${name}'`, span);
    return info(ANY, 'const');
  }

  protected checkMember(node: MemberExpression): ExprInfo {
    const name = dottedName(node);
    const root = dottedName(node.object)?.split('.')[0];
    if (name && root && !this.lookup(root) && isNamespace(root)) {
      const value = findValue(name);
      if (value) {
        this.resolutions.set(node.id, { kind: 'value', spec: value });
        return info(value.type, value.qualifier);
      }
      this.error('S001', `Unknown name '${name}'`, node.span);
      return info(ANY, 'const');
    }
    const enumName =
      node.object.kind === 'identifier' && !this.lookup(node.object.name)
        ? node.object.name
        : undefined;
    const members = enumName ? this.enums.get(enumName) : undefined;
    if (enumName && members) {
      if (!members.includes(node.property)) {
        this.error(
          'S024',
          `The enum ${enumName} has no member '${node.property}'`,
          node.propertySpan,
        );
      }
      this.enumMembers.set(node.id, node.property);
      return info(recordOf(enumName), 'const');
    }
    const object = this.check(node.object);
    if (object.type.kind === 'record') {
      const record = this.records.get(object.type.name);
      const index =
        record?.fields.findIndex((field) => field.name === node.property) ?? -1;
      const field = record?.fields[index];
      if (field) {
        this.fieldIndices.set(node.id, index);
        return info(field.type, 'bar', object.params);
      }
    }
    this.error(
      'S024',
      `A value of type ${typeToString(object.type)} has no member '${node.property}'`,
      node.propertySpan,
    );
    return info(ANY, object.qualifier, object.params);
  }

  protected checkUnary(operator: string, operandNode: Expression): ExprInfo {
    const operand = this.check(operandNode);
    if (operator === '!') {
      this.expect(BOOL, operand.type, operandNode.span, "The operand of '!'");
      return info(BOOL, operand.qualifier, operand.params);
    }
    if (!isNumeric(operand.type) && operand.type.kind !== 'any') {
      this.error(
        'S020',
        `'${operator}' needs a number, but this is ${typeToString(operand.type)}`,
        operandNode.span,
      );
    }
    return info(operand.type, operand.qualifier, operand.params);
  }

  protected checkBinary(node: Expression & { kind: 'binary' }): ExprInfo {
    const left = this.check(node.left);
    const lazy =
      node.operator === '&&' ||
      node.operator === '||' ||
      node.operator === '??';
    const skipped = lazy && !isEffectFree(node.right);
    if (skipped) this.conditional += 1;
    const right = this.check(node.right);
    if (skipped) this.conditional -= 1;
    return info(
      this.binaryType(node, left.type, right.type),
      maxQualifier(left.qualifier, right.qualifier),
      union([left.params, right.params]),
    );
  }

  protected binaryType(
    node: Expression & { kind: 'binary' },
    left: Type,
    right: Type,
  ): Type {
    const { operator } = node;
    const comparison = ['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(
      operator,
    );
    if (left.kind === 'any' || right.kind === 'any')
      return comparison ? BOOL : ANY;
    switch (operator) {
      case '&&':
      case '||':
        this.expect(
          BOOL,
          left,
          node.left.span,
          `The left side of '${operator}'`,
        );
        this.expect(
          BOOL,
          right,
          node.right.span,
          `The right side of '${operator}'`,
        );
        return BOOL;
      case '??': {
        if (isPrimitive(left, 'bool')) {
          this.error(
            'S025',
            'A bool is never none, so ?? has no effect here',
            node.left.span,
          );
          return left;
        }
        const merged = unify(left, right);
        if (!merged) {
          this.error(
            'S020',
            `'??' mixes ${typeToString(left)} and ${typeToString(right)}`,
            node.span,
          );
          return left;
        }
        return merged;
      }
      case '==':
      case '!=':
        if (!unify(left, right)) {
          this.error(
            'S020',
            `Cannot compare ${typeToString(left)} with ${typeToString(right)}`,
            node.span,
          );
        }
        return BOOL;
      case '<':
      case '<=':
      case '>':
      case '>=':
        this.expectNumeric(left, node.left.span, operator);
        this.expectNumeric(right, node.right.span, operator);
        return BOOL;
      case '+':
        if (isPrimitive(left, 'text') || isPrimitive(right, 'text'))
          return TEXT;
        return this.arithmetic(node, left, right);
      default:
        return this.arithmetic(node, left, right);
    }
  }

  protected expectNumeric(type: Type, span: Span, operator: string): void {
    if (!isNumeric(type) && type.kind !== 'none') {
      this.error(
        'S020',
        `'${operator}' needs numbers, but this is ${typeToString(type)}`,
        span,
      );
    }
  }

  protected arithmetic(
    node: Expression & { kind: 'binary' },
    left: Type,
    right: Type,
  ): Type {
    this.expectNumeric(left, node.left.span, node.operator);
    this.expectNumeric(right, node.right.span, node.operator);
    if (node.operator === '/') return NUMBER;
    return isPrimitive(left, 'int') && isPrimitive(right, 'int') ? INT : NUMBER;
  }

  protected checkIndex(node: Expression & { kind: 'index' }): ExprInfo {
    const object = this.check(node.object);
    const index = this.check(node.index);
    this.expect(INT, index.type, node.index.span, 'A list position');
    if (object.type.kind !== 'list' && object.type.kind !== 'any') {
      this.error(
        'S020',
        `Only lists can be indexed with [], this is ${typeToString(object.type)}; use .prev for history`,
        node.span,
      );
      return info(ANY, 'bar');
    }
    return info(
      object.type.kind === 'list' ? object.type.element : ANY,
      maxQualifier(object.qualifier, index.qualifier),
      union([object.params, index.params]),
    );
  }

  protected checkHistory(node: HistoryExpression): ExprInfo {
    const subject = node.object;
    const object =
      subject.kind === 'identifier'
        ? this.remember(
            subject,
            this.checkIdentifier(subject.id, subject.name, subject.span, true),
          )
        : this.check(subject);
    if (node.offset) {
      const offset = this.check(node.offset);
      this.expect(
        INT,
        offset.type,
        node.offset.span,
        'The number of bars back',
      );
    }
    const target =
      node.object.kind === 'identifier'
        ? this.resolutions.get(node.object.id)
        : undefined;
    if (target?.kind === 'variable') {
      this.markHistory(target.symbol, node.span);
    } else if (target?.kind === 'value' && !target.spec.history) {
      if (target.spec.qualifier !== 'bar') {
        this.error(
          'S026',
          `'${target.spec.name}' does not change from bar to bar, so it has no history`,
          node.span,
        );
      } else {
        this.noteAnonymousHistory(node.span);
      }
    } else if (!target) {
      this.noteAnonymousHistory(node.span);
    }
    return info(object.type, 'bar');
  }

  protected remember(node: Expression, result: ExprInfo): ExprInfo {
    this.infos.set(node.id, result);
    return result;
  }

  protected noteAnonymousHistory(span: Span): void {
    if (this.conditional > 0) {
      this.warn(
        'S050',
        'The history of an expression is recorded on every bar; avoid conditions here',
        span,
      );
    }
    this.markStateful();
  }

  protected markHistory(symbol: VariableSymbol, span: Span): void {
    if (!symbol.global) {
      this.error(
        'S027',
        `'${symbol.name}' is local to a function, so it has no history. Only top-level lets keep one`,
        span,
      );
      return;
    }
    symbol.history = true;
  }

  protected markStateful(): void {
    const frame = this.frames[this.frames.length - 1];
    if (frame) frame.symbol.stateful = true;
  }

  protected checkList(nodes: readonly Expression[], span: Span): ExprInfo {
    const elements = nodes.map((element) => this.check(element));
    let element: Type = ANY;
    for (const item of elements) {
      const merged = unify(element, item.type);
      if (!merged) {
        this.error('S020', 'A list holds one kind of value', span);
        break;
      }
      element = merged;
    }
    return info(
      listOf(element),
      strongest(elements),
      union(elements.map((item) => item.params)),
    );
  }

  protected checkIf(node: IfExpression): ExprInfo {
    const condition = this.check(node.condition);
    this.expect(BOOL, condition.type, node.condition.span, 'The condition');
    const skipped = !isEffectFree(node);
    if (skipped) this.conditional += 1;
    const branches: ExprInfo[] = [this.checkBlockValue(node.consequent)];
    if (node.otherwise) {
      branches.push(
        node.otherwise.kind === 'block'
          ? this.checkBlockValue(node.otherwise)
          : this.check(node.otherwise),
      );
    }
    if (skipped) this.conditional -= 1;
    let type: Type = ANY;
    for (const branch of branches) {
      const merged = unify(type, branch.type);
      if (!merged) {
        this.error(
          'S020',
          'Both branches of an if must give the same kind of value',
          node.span,
        );
        break;
      }
      type = merged;
    }
    if (!node.otherwise && isPrimitive(type, 'bool')) {
      this.error(
        'S028',
        'An if without else cannot give a bool, because a bool is never none',
        node.span,
      );
    }
    return info(
      type,
      strongest(branches, condition.qualifier),
      union([condition.params, ...branches.map((branch) => branch.params)]),
    );
  }

  protected visibleInOn(symbol: VariableSymbol): boolean {
    if (symbol.id >= this.onOrigin) return true;
    return (
      symbol.origin === 'parameter' ||
      compareQualifiers(symbol.qualifier, 'param') <= 0
    );
  }

  protected checkOn(node: OnExpression): ExprInfo {
    const timeframe = this.check(node.timeframe);
    this.expect(TEXT, timeframe.type, node.timeframe.span, 'The timeframe');
    this.requireQualifier(
      timeframe,
      'param',
      node.timeframe.span,
      'The timeframe of an on block',
    );
    const named = this.constant(node.timeframe);
    if (typeof named === 'string' && !parseTimeframe(named)) {
      this.error(
        'S064',
        `'${named}' is not a timeframe. Use forms like 5m, 1H, 4H, 1D, 1W or 1M`,
        node.timeframe.span,
      );
    }
    if (this.frames.length > 0 || this.onScope > 0) {
      this.error(
        'S062',
        this.onScope > 0
          ? 'An on block cannot contain another on block'
          : 'An on block is only allowed outside functions',
        node.span,
      );
      return info(ANY, 'bar', timeframe.params);
    }
    const saved = { scope: this.onScope, origin: this.onOrigin };
    this.pushScope();
    this.onScope = this.scopes.length;
    this.onOrigin = this.nextSymbol;
    const value = this.checkOnBody(node);
    this.popScope();
    this.onScope = saved.scope;
    this.onOrigin = saved.origin;
    return info(value.type, 'bar', timeframe.params);
  }

  protected checkOnBody(node: OnExpression): ExprInfo {
    const statements = node.body.statements;
    let value = info(ANY, 'bar');
    statements.forEach((statement, index) => {
      const last = index === statements.length - 1;
      if (statement.kind === 'declaration') {
        this.checkTopLevelDeclaration(statement);
        if (last) {
          this.error(
            'S060',
            'An on block must end with the value it gives back',
            statement.span,
          );
        }
        return;
      }
      if (statement.kind === 'expressionStatement' && last) {
        value = this.check(statement.expression);
        return;
      }
      this.error(
        'S060',
        'An on block only holds let declarations and a final value',
        statement.span,
      );
    });
    if (statements.length === 0) {
      this.error('S060', 'An on block must give back a value', node.span);
    }
    return value;
  }

  protected checkBlockValue(block: Block): ExprInfo {
    this.pushScope();
    let value = info(VOID, 'const');
    for (const statement of block.statements) {
      value = this.checkLocalStatement(statement) ?? info(VOID, 'const');
    }
    this.popScope();
    return value;
  }
}
