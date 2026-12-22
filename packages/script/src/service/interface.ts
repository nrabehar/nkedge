import type { Statement, TypeNode } from '../syntax/ast';
import { DiagnosticBag } from '../syntax/diagnostics';
import { parseInto } from '../syntax/parse';

export interface LibraryMember {
  name: string;
  kind: 'fn' | 'type' | 'enum' | 'let';
  signature: string;
}

const typeText = (node: TypeNode | undefined): string => {
  if (!node) return 'any';
  const args =
    node.typeArgs.length > 0
      ? `<${node.typeArgs.map((item) => typeText(item)).join(', ')}>`
      : '';
  return `${node.name}${args}${'[]'.repeat(node.arrayDepth)}`;
};

const memberOf = (statement: Statement): LibraryMember | undefined => {
  if (
    statement.kind === 'function' &&
    statement.exported &&
    !statement.receiver
  ) {
    const params = statement.params
      .map((param) => `${param.name}: ${typeText(param.typeAnnotation)}`)
      .join(', ');
    const returns = statement.returnType
      ? ` -> ${typeText(statement.returnType)}`
      : '';
    return {
      name: statement.name,
      kind: 'fn',
      signature: `${statement.name}(${params})${returns}`,
    };
  }
  if (statement.kind === 'typeDeclaration' && statement.exported) {
    return statement.members
      ? {
          name: statement.name,
          kind: 'enum',
          signature: `enum ${statement.name} { ${statement.members.join(', ')} }`,
        }
      : {
          name: statement.name,
          kind: 'type',
          signature: `type ${statement.name} { ${statement.fields
            .map((field) => `${field.name}: ${typeText(field.typeAnnotation)}`)
            .join(', ')} }`,
        };
  }
  if (
    statement.kind === 'declaration' &&
    statement.exported &&
    statement.pattern.kind === 'identifier'
  ) {
    return {
      name: statement.pattern.name,
      kind: 'let',
      signature: `let ${statement.pattern.name}`,
    };
  }
  return undefined;
};

export const libraryMembers = (text: string): LibraryMember[] =>
  parseInto(text, new DiagnosticBag()).program.body.flatMap((statement) => {
    const member = memberOf(statement);
    return member ? [member] : [];
  });
