import type { Statement } from '../syntax/ast';
import type { Analysis } from '../semantic/symbols';
import { typeToString } from '../semantic/types';
import { pathAt } from './locate';

export interface MemberHint {
  name: string;
  detail: string;
}

export const membersBefore = (
  analysis: Analysis,
  offset: number,
): MemberHint[] | undefined => {
  const body: readonly Statement[] = analysis.program.body;
  const path = pathAt(analysis.program, offset);
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const node = path[index];
    if (!node) continue;
    const named = Reflect.get(node, 'name');
    if (node.kind === 'identifier' && typeof named === 'string') {
      const enumeration = body.find(
        (statement) =>
          statement.kind === 'typeDeclaration' &&
          statement.name === named &&
          statement.members,
      );
      if (enumeration?.kind === 'typeDeclaration' && enumeration.members) {
        return enumeration.members.map((name) => ({ name, detail: 'enum' }));
      }
    }
    const type = analysis.info.get(node.id)?.type;
    if (!type) continue;
    if (type.kind === 'record') {
      const declaration = body.find(
        (statement) =>
          statement.kind === 'typeDeclaration' && statement.name === type.name,
      );
      const fields =
        declaration?.kind === 'typeDeclaration'
          ? declaration.fields.map((field) => ({
              name: field.name,
              detail: field.typeAnnotation.name,
            }))
          : [];
      const methods = [...analysis.functions.values()]
        .filter((symbol) => symbol.name.startsWith(`${type.name}.`))
        .map((symbol) => ({
          name: symbol.name.slice(type.name.length + 1),
          detail: `-> ${typeToString(symbol.returnType)}`,
        }));
      return [...fields, ...methods];
    }
    if (type.kind === 'primitive' || type.kind === 'list') {
      return [{ name: 'prev', detail: 'previous value' }];
    }
    return undefined;
  }
  return undefined;
};
