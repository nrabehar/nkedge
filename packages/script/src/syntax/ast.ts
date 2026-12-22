import type { Span } from './source';

export interface NodeBase {
  id: number;
  span: Span;
}

export interface TypeNode extends NodeBase {
  name: string;
  typeArgs: TypeNode[];
  arrayDepth: number;
}

export type Qualifier = 'const' | 'param' | 'run' | 'bar';

export interface Argument extends NodeBase {
  name?: string;
  value: Expression;
}

export interface NumberLiteral extends NodeBase {
  kind: 'number';
  value: number;
  isInt: boolean;
}

export interface StringLiteral extends NodeBase {
  kind: 'string';
  value: string;
}

export interface BoolLiteral extends NodeBase {
  kind: 'bool';
  value: boolean;
}

export interface NoneLiteral extends NodeBase {
  kind: 'none';
}

export interface ColorLiteral extends NodeBase {
  kind: 'color';
  rgba: number;
}

export interface Identifier extends NodeBase {
  kind: 'identifier';
  name: string;
}

export type UnaryOperator = '-' | '+' | '!';

export interface UnaryExpression extends NodeBase {
  kind: 'unary';
  operator: UnaryOperator;
  operand: Expression;
}

export type BinaryOperator =
  | '+'
  | '-'
  | '*'
  | '/'
  | '%'
  | '=='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  | '&&'
  | '||'
  | '??';

export interface BinaryExpression extends NodeBase {
  kind: 'binary';
  operator: BinaryOperator;
  left: Expression;
  right: Expression;
}

export interface CallExpression extends NodeBase {
  kind: 'call';
  callee: Expression;
  args: Argument[];
}

export interface MemberExpression extends NodeBase {
  kind: 'member';
  object: Expression;
  property: string;
  propertySpan: Span;
}

export interface IndexExpression extends NodeBase {
  kind: 'index';
  object: Expression;
  index: Expression;
}

export interface HistoryExpression extends NodeBase {
  kind: 'history';
  object: Expression;
  offset?: Expression;
}

export interface IfExpression extends NodeBase {
  kind: 'if';
  condition: Expression;
  consequent: Block;
  otherwise?: Block | IfExpression;
}

export interface OnExpression extends NodeBase {
  kind: 'on';
  timeframe: Expression;
  live: boolean;
  body: Block;
}

export interface ArrayLiteral extends NodeBase {
  kind: 'array';
  elements: Expression[];
}

export interface TupleExpression extends NodeBase {
  kind: 'tuple';
  elements: Expression[];
}

export type Expression =
  | NumberLiteral
  | StringLiteral
  | BoolLiteral
  | NoneLiteral
  | ColorLiteral
  | Identifier
  | UnaryExpression
  | BinaryExpression
  | CallExpression
  | MemberExpression
  | IndexExpression
  | HistoryExpression
  | IfExpression
  | OnExpression
  | ArrayLiteral
  | TupleExpression;

export interface Block extends NodeBase {
  kind: 'block';
  statements: Statement[];
}

export type Pattern = Identifier | TuplePattern;

export interface TuplePattern extends NodeBase {
  kind: 'tuplePattern';
  elements: Identifier[];
}

export interface VariableDeclaration extends NodeBase {
  kind: 'declaration';
  mutable: boolean;
  exported?: boolean;
  persistent?: boolean;
  pattern: Pattern;
  typeAnnotation?: TypeNode;
  initializer: Expression;
  recurrence?: Expression;
}

export interface Property extends NodeBase {
  key: string;
  keySpan: Span;
  value: Expression;
}

export interface ParamDeclaration extends NodeBase {
  kind: 'param';
  name: Identifier;
  typeAnnotation?: TypeNode;
  defaultValue: Expression;
  properties: Property[];
}

export type OutputKind =
  | 'show'
  | 'level'
  | 'fill'
  | 'shade'
  | 'candle'
  | 'paintbar'
  | 'mark'
  | 'alert'
  | 'trace'
  | 'draw'
  | 'enter'
  | 'exit'
  | 'cancel';

export type OrderSide = 'long' | 'short';

export type DrawShape = 'line' | 'box' | 'ellipse' | 'note' | 'path' | 'cell';

export interface AnchorDeclaration extends NodeBase {
  kind: 'anchor';
  name: Identifier;
  properties: Property[];
}

export interface OutputStatement extends NodeBase {
  kind: 'output';
  output: OutputKind;
  shape?: DrawShape;
  side?: OrderSide;
  subject?: Expression;
  target?: Expression;
  condition?: Expression;
  title?: Expression;
  properties: Property[];
}

export type AssignmentOperator = '=' | '+=' | '-=' | '*=' | '/=' | '%=';

export interface Assignment extends NodeBase {
  kind: 'assignment';
  operator: AssignmentOperator;
  target: Expression;
  value: Expression;
}

export interface ExpressionStatement extends NodeBase {
  kind: 'expressionStatement';
  expression: Expression;
}

export interface ForStatement extends NodeBase {
  kind: 'for';
  variable: Identifier;
  from: Expression;
  to: Expression;
  step?: Expression;
  body: Block;
}

export interface ForInStatement extends NodeBase {
  kind: 'forIn';
  variable: Identifier;
  indexVariable?: Identifier;
  iterable: Expression;
  body: Block;
}

export interface WhileStatement extends NodeBase {
  kind: 'while';
  condition: Expression;
  body: Block;
}

export interface BreakStatement extends NodeBase {
  kind: 'break';
}

export interface ContinueStatement extends NodeBase {
  kind: 'continue';
}

export interface ReturnStatement extends NodeBase {
  kind: 'return';
  value?: Expression;
}

export interface Parameter extends NodeBase {
  name: string;
  typeAnnotation?: TypeNode;
  defaultValue?: Expression;
}

export interface FunctionDeclaration extends NodeBase {
  kind: 'function';
  name: string;
  receiver?: string;
  params: Parameter[];
  returnType?: TypeNode;
  body: Block;
  exported: boolean;
}

export interface FieldDeclaration extends NodeBase {
  name: string;
  typeAnnotation: TypeNode;
  defaultValue?: Expression;
}

export interface TypeDeclaration extends NodeBase {
  kind: 'typeDeclaration';
  name: string;
  fields: FieldDeclaration[];
  members?: string[];
  exported: boolean;
}

export interface ImportDeclaration extends NodeBase {
  kind: 'import';
  library: string;
  alias: Identifier;
}

export type Statement =
  | ImportDeclaration
  | VariableDeclaration
  | ParamDeclaration
  | AnchorDeclaration
  | OutputStatement
  | Assignment
  | ExpressionStatement
  | ForStatement
  | ForInStatement
  | WhileStatement
  | BreakStatement
  | ContinueStatement
  | ReturnStatement
  | FunctionDeclaration
  | TypeDeclaration;

export type ScriptKind = 'indicator' | 'strategy' | 'library' | 'tool';

export interface ScriptHeader extends NodeBase {
  scriptKind: ScriptKind;
  title: Expression;
  properties: Property[];
}

export interface Program extends NodeBase {
  header: ScriptHeader | undefined;
  body: Statement[];
}
