import { findFunction } from '../stdlib/registry';
import type { FunctionSpec, ParamSpec } from '../stdlib/spec';
import type { CallExpression, Expression } from '../syntax/ast';
import type { Span } from '../syntax/source';
import { bindArguments, type FormalParameter } from './binder';
import type { ExprInfo, FunctionSymbol, VariableSymbol } from './symbols';
import {
  ANY,
  NUMBER,
  VOID,
  isPrimitive,
  maxQualifier,
  recordOf,
  resolveTypeNode,
  unify,
  type Type,
} from './types';
import type { FunctionFrame } from './check-support';
import { info, union, strongest } from './check-support';
import { ExpressionChecker } from './expression-checker';

export abstract class CallChecker extends ExpressionChecker {
  protected checkCall(node: CallExpression): ExprInfo {
    const callee = node.callee;
    let receiver: Expression | undefined;
    let name: string | undefined;
    let nameSpan = callee.span;
    if (callee.kind === 'identifier') {
      name = callee.name;
    } else if (callee.kind === 'member') {
      receiver = callee.object;
      name = callee.property;
      nameSpan = callee.propertySpan;
    }
    const checkArguments = (): void => {
      for (const argument of node.args) this.check(argument.value);
    };
    if (name === undefined) {
      this.error('S029', 'Only named functions can be called', callee.span);
      checkArguments();
      return info(ANY, 'bar');
    }
    if (callee.kind === 'identifier' && this.lookup(name)) {
      this.error('S029', `'${name}' is a value, not a function`, nameSpan);
      checkArguments();
      return info(ANY, 'bar');
    }
    if (callee.kind === 'identifier' && !receiver && this.records.has(name)) {
      return this.finishRecordCall(node, name);
    }
    const receiverType =
      receiver && (receiver.kind !== 'identifier' || this.lookup(receiver.name))
        ? this.check(receiver).type
        : undefined;
    const method =
      receiverType?.kind === 'record'
        ? this.userFunctions.get(`${receiverType.name}.${name}`)
        : undefined;
    const user = method ?? this.userFunctions.get(name);
    const builtin = user ? undefined : findFunction(name);
    if (!user && !builtin) {
      this.error('S001', `Unknown function '${name}'`, nameSpan);
      if (receiver) this.check(receiver);
      checkArguments();
      return info(ANY, 'bar');
    }
    const argumentInfos = new Map<Expression, ExprInfo>();
    if (receiver) argumentInfos.set(receiver, this.check(receiver));
    for (const argument of node.args)
      argumentInfos.set(argument.value, this.check(argument.value));
    if (user) return this.finishUserCall(node, user, receiver, argumentInfos);
    return builtin
      ? this.finishBuiltinCall(node, builtin, receiver, argumentInfos)
      : info(ANY, 'bar');
  }

  protected finishRecordCall(node: CallExpression, name: string): ExprInfo {
    const symbol = this.records.get(name);
    if (!symbol) return info(ANY, 'bar');
    for (const argument of node.args) this.check(argument.value);
    const bound = bindArguments(
      name,
      symbol.fields.map((field) => ({
        name: field.name,
        optional: field.defaultValue !== undefined,
      })),
      undefined,
      undefined,
      node.args,
      node.span,
      this.diagnostics,
    );
    const type = recordOf(name);
    if (!bound) return info(type, 'bar');
    this.calls.set(node.id, {
      callee: { kind: 'record', symbol },
      args: bound.ordered,
      rest: [],
    });
    symbol.fields.forEach((field, index) => {
      const expression = bound.ordered[index];
      if (!expression) return;
      this.expect(
        field.type,
        this.check(expression).type,
        expression.span,
        `The field '${field.name}'`,
      );
    });
    return info(type, 'bar');
  }

  protected finishBuiltinCall(
    node: CallExpression,
    spec: FunctionSpec,
    receiver: Expression | undefined,
    argumentInfos: ReadonlyMap<Expression, ExprInfo>,
  ): ExprInfo {
    const bound = bindArguments(
      spec.name,
      spec.params,
      spec.rest,
      receiver,
      node.args,
      node.span,
      this.diagnostics,
    );
    if (!bound) return info(ANY, 'bar');
    this.calls.set(node.id, {
      callee: { kind: 'builtin', spec },
      args: bound.ordered,
      rest: bound.rest,
    });
    const provided: ExprInfo[] = [];
    const types: Type[] = [];
    let lastProvided = -1;
    spec.params.forEach((param, index) => {
      const expression = bound.ordered[index];
      const argument = expression ? argumentInfos.get(expression) : undefined;
      if (expression && argument) {
        this.checkArgument(param, expression, argument);
        provided.push(argument);
        types[index] = argument.type;
        lastProvided = index;
      } else {
        types[index] = ANY;
      }
    });
    for (const expression of bound.rest) {
      const argument = argumentInfos.get(expression);
      if (argument && spec.rest) {
        this.checkArgument(spec.rest, expression, argument);
        provided.push(argument);
      }
    }
    if (spec.stateful) this.noteStateful(spec.name, node.span);
    const returns =
      typeof spec.returns === 'function'
        ? spec.returns(types.slice(0, lastProvided + 1))
        : spec.returns;
    if (spec.result === 'args') {
      return info(
        returns,
        strongest(provided),
        union(provided.map((argument) => argument.params)),
      );
    }
    return info(returns, spec.result);
  }

  protected noteStateful(name: string, span: Span): void {
    if (this.conditional > 0) {
      this.warn(
        'S050',
        `'${name}' keeps a memory of past bars; inside a condition or a loop it can miss bars. Compute it first, then use the result`,
        span,
      );
    }
    this.markStateful();
  }

  protected checkArgument(
    param: ParamSpec,
    expression: Expression,
    argument: ExprInfo,
  ): void {
    this.expect(
      param.type,
      argument.type,
      expression.span,
      `The argument '${param.name}'`,
    );
    if (param.needs !== 'bar') {
      this.requireQualifier(
        argument,
        param.needs,
        expression.span,
        `The argument '${param.name}'`,
      );
    }
  }

  protected finishUserCall(
    node: CallExpression,
    symbol: FunctionSymbol,
    receiver: Expression | undefined,
    argumentInfos: ReadonlyMap<Expression, ExprInfo>,
  ): ExprInfo {
    this.ensureChecked(symbol);
    if (symbol.state === 'checking') {
      this.error(
        'S031',
        `'${symbol.name}' calls itself; recursion is not allowed`,
        node.span,
      );
      return info(ANY, 'bar');
    }
    const formal: FormalParameter[] = symbol.params.map((param, index) => ({
      name: param.name,
      optional: symbol.declaration.params[index]?.defaultValue !== undefined,
    }));
    const bound = bindArguments(
      symbol.name,
      formal,
      undefined,
      receiver,
      node.args,
      node.span,
      this.diagnostics,
    );
    if (!bound) return info(symbol.returnType, 'bar');
    this.calls.set(node.id, {
      callee: { kind: 'function', symbol },
      args: bound.ordered,
      rest: [],
    });
    const dependencies: (readonly VariableSymbol[])[] = [];
    let qualifier = symbol.resultQualifier;
    symbol.params.forEach((param, index) => {
      const expression = bound.ordered[index];
      const argument = expression ? argumentInfos.get(expression) : undefined;
      if (!expression || !argument) return;
      this.expect(
        param.type,
        argument.type,
        expression.span,
        `The argument '${param.name}'`,
      );
      if (param.requirement) {
        this.requireQualifier(
          argument,
          param.requirement,
          expression.span,
          `The argument '${param.name}'`,
        );
      }
      if (symbol.resultParams.includes(param)) {
        qualifier = maxQualifier(qualifier, argument.qualifier);
        dependencies.push(argument.params);
      }
    });
    if (symbol.stateful) this.noteStateful(symbol.name, node.span);
    return info(symbol.returnType, qualifier, union(dependencies));
  }

  protected ensureChecked(symbol: FunctionSymbol): void {
    if (symbol.state !== 'pending') return;
    symbol.state = 'checking';
    const declaration = symbol.declaration;
    const frame: FunctionFrame = { symbol, returns: [] };
    const savedConditional = this.conditional;
    const savedLoops = this.loops;
    this.conditional = 0;
    this.loops = 0;
    this.frames.push(frame);
    this.pushScope();
    symbol.params = declaration.params.map((param) => {
      const receiverType =
        declaration.receiver && declaration.params[0] === param
          ? recordOf(declaration.receiver)
          : undefined;
      const annotated = param.typeAnnotation
        ? resolveTypeNode(param.typeAnnotation, this.recordNames)
        : undefined;
      if (param.typeAnnotation && !annotated) {
        this.error(
          'S004',
          `Unknown type '${param.typeAnnotation.name}'`,
          param.typeAnnotation.span,
        );
      }
      const fromDefault = param.defaultValue
        ? this.check(param.defaultValue).type
        : NUMBER;
      const widened = isPrimitive(fromDefault, 'int') ? NUMBER : fromDefault;
      const type =
        receiverType ??
        annotated ??
        (widened.kind === 'any' ? NUMBER : widened);
      return this.declare(
        param.name,
        'argument',
        type,
        'const',
        param.span,
        true,
      );
    });
    let last: ExprInfo | undefined;
    for (const statement of declaration.body.statements)
      last = this.checkLocalStatement(statement);
    const returned = [...frame.returns, ...(last ? [last] : [])];
    this.settleFunction(symbol, returned);
    this.popScope();
    this.frames.pop();
    this.conditional = savedConditional;
    this.loops = savedLoops;
    symbol.state = 'done';
  }

  protected settleFunction(
    symbol: FunctionSymbol,
    returned: readonly ExprInfo[],
  ): void {
    const declaration = symbol.declaration;
    const declared = declaration.returnType
      ? resolveTypeNode(declaration.returnType, this.recordNames)
      : undefined;
    let type: Type = declared ?? ANY;
    for (const item of returned) {
      if (declared) {
        this.expect(
          declared,
          item.type,
          declaration.span,
          'The returned value',
        );
        continue;
      }
      const merged = unify(type, item.type);
      if (!merged) {
        this.error(
          'S020',
          'A function must always return the same kind of value',
          declaration.span,
        );
        break;
      }
      type = merged;
    }
    symbol.returnType =
      type.kind === 'any' && returned.length === 0 ? VOID : type;
    symbol.resultQualifier = strongest(returned);
    symbol.resultParams = union(returned.map((item) => item.params)).filter(
      (param) => symbol.params.includes(param),
    );
  }
}
