import type { Block, Expression, Statement } from './ast';

const statementIsEffectFree = (statement: Statement): boolean => {
  switch (statement.kind) {
    case 'declaration':
      return (
        isEffectFree(statement.initializer) &&
        (!statement.recurrence || isEffectFree(statement.recurrence))
      );
    case 'expressionStatement':
      return isEffectFree(statement.expression);
    default:
      return false;
  }
};

const blockIsEffectFree = (block: Block): boolean =>
  block.statements.every(statementIsEffectFree);

export const isEffectFree = (expression: Expression): boolean => {
  switch (expression.kind) {
    case 'unary':
      return isEffectFree(expression.operand);
    case 'binary':
      return isEffectFree(expression.left) && isEffectFree(expression.right);
    case 'call':
      return (
        isEffectFree(expression.callee) &&
        expression.args.every((argument) => isEffectFree(argument.value))
      );
    case 'member':
      return isEffectFree(expression.object);
    case 'index':
      return isEffectFree(expression.object) && isEffectFree(expression.index);
    case 'history':
      return (
        isEffectFree(expression.object) &&
        (!expression.offset || isEffectFree(expression.offset))
      );
    case 'if':
      return (
        isEffectFree(expression.condition) &&
        blockIsEffectFree(expression.consequent) &&
        (!expression.otherwise ||
          (expression.otherwise.kind === 'block'
            ? blockIsEffectFree(expression.otherwise)
            : isEffectFree(expression.otherwise)))
      );
    case 'on':
      return (
        isEffectFree(expression.timeframe) && blockIsEffectFree(expression.body)
      );
    case 'array':
    case 'tuple':
      return expression.elements.every(isEffectFree);
    default:
      return true;
  }
};
