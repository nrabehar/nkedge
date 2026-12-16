import type { VariableSymbol } from '../semantic/symbols';
import type { IfExpression, Statement } from '../syntax/ast';
import { atom, type Emitted } from './emit';
import { Mql5ExpressionEmitter } from './mql5-expression';

export abstract class Mql5StatementEmitter extends Mql5ExpressionEmitter {
  protected emitStatements(statements: readonly Statement[]): void {
    for (const statement of statements) this.emitStatement(statement);
  }

  protected emitStatement(statement: Statement): void {
    switch (statement.kind) {
      case 'declaration':
        this.emitLocalDeclaration(statement);
        break;
      case 'assignment':
        this.emitAssignment(statement);
        break;
      case 'expressionStatement':
        if (statement.expression.kind === 'if') {
          this.emitIf(statement.expression, undefined);
        } else {
          this.expression(statement.expression);
        }
        break;
      case 'for':
        this.emitFor(statement);
        break;
      case 'forIn':
        this.fail(
          'E100',
          'Lists cannot be exported to MQL5',
          statement.iterable.span,
        );
        break;
      case 'while':
        this.emitWhile(statement);
        break;
      case 'break':
        this.line('break;');
        break;
      case 'continue':
        this.line('continue;');
        break;
      case 'return':
        this.fail(
          'E300',
          'An early return cannot be exported; end the function with its result',
          statement.span,
        );
        break;
      default:
        break;
    }
    this.flush();
  }

  protected localName(symbol: VariableSymbol): string {
    const name = `${this.prefix}${symbol.name}`;
    this.localNames.set(symbol.id, name);
    this.localArrays.delete(symbol.id);
    return name;
  }

  protected emitLocalDeclaration(
    statement: Statement & { kind: 'declaration' },
  ): void {
    const symbols = this.analysis.declarations.get(statement.id) ?? [];
    const value = this.expression(statement.initializer);
    symbols.forEach((symbol, index) => {
      const part = symbols.length === 1 ? value : value.parts?.[index];
      if (!part) {
        this.fail('E100', 'This tuple cannot be exported', statement.span);
        return;
      }
      const name = this.localName(symbol);
      this.line(`${this.typeOf(symbol.type)} ${name} = ${part.text};`);
    });
  }

  protected emitAssignment(
    statement: Statement & { kind: 'assignment' },
  ): void {
    const target = statement.target;
    if (target.kind !== 'identifier') {
      this.fail('E100', 'Lists cannot be exported to MQL5', statement.span);
      return;
    }
    const name = this.reference(target).text;
    const value = this.expression(statement.value);
    switch (statement.operator) {
      case '/=':
        this.use('nk_div');
        this.line(`${name} = nk_div(${name}, ${value.text});`);
        return;
      case '%=':
        this.use('nk_mod');
        this.line(`${name} = nk_mod(${name}, ${value.text});`);
        return;
      default:
        this.line(`${name} ${statement.operator} ${value.text};`);
    }
  }

  protected block(
    statements: readonly Statement[],
    assignTo: string | undefined,
  ): void {
    this.line('{');
    this.scope.indent += 1;
    const last = statements[statements.length - 1];
    const head = assignTo && last ? statements.slice(0, -1) : statements;
    this.emitStatements(head);
    if (assignTo && last) {
      const value = this.lastValue(last);
      this.line(`${assignTo} = ${value.text};`);
    }
    this.scope.indent -= 1;
    this.line('}');
  }

  protected lastValue(statement: Statement): Emitted {
    if (statement.kind === 'expressionStatement') {
      return this.expression(statement.expression);
    }
    if (statement.kind === 'return' && statement.value) {
      return this.expression(statement.value);
    }
    this.emitStatement(statement);
    return atom('NK_NA');
  }

  protected emitIf(node: IfExpression, assignTo: string | undefined): void {
    const condition = this.expression(node.condition);
    this.line(`if(${condition.text})`);
    this.block(node.consequent.statements, assignTo);
    if (!node.otherwise) return;
    this.line('else');
    if (node.otherwise.kind === 'if') {
      this.line('{');
      this.scope.indent += 1;
      this.emitIf(node.otherwise, assignTo);
      this.scope.indent -= 1;
      this.line('}');
      return;
    }
    this.block(node.otherwise.statements, assignTo);
  }

  protected emitFor(statement: Statement & { kind: 'for' }): void {
    const variable = this.analysis.declarations.get(statement.id)?.[0];
    if (!variable) return;
    this.use('nk_in');
    const id = String(this.count('_loop'));
    const from = this.expression(statement.from);
    const to = this.expression(statement.to);
    const step = statement.step ? this.expression(statement.step) : undefined;
    this.line(`const double _lo${id} = ${from.text};`);
    this.line(`const double _hi${id} = ${to.text};`);
    this.line(
      `const double _by${id} = ${step ? step.text : `(_lo${id} <= _hi${id} ? 1.0 : -1.0)`};`,
    );
    const name = this.localName(variable);
    this.line(
      `for(double ${name} = _lo${id}; nk_in(${name}, _hi${id}, _by${id}); ${name} += _by${id})`,
    );
    this.loops += 1;
    this.block(statement.body.statements, undefined);
    this.loops -= 1;
  }

  protected emitWhile(statement: Statement & { kind: 'while' }): void {
    this.line('while(true)');
    this.line('{');
    this.scope.indent += 1;
    const condition = this.expression(statement.condition);
    this.line(`if(!(${condition.text})) break;`);
    this.loops += 1;
    this.emitStatements(statement.body.statements);
    this.loops -= 1;
    this.scope.indent -= 1;
    this.line('}');
  }
}
