import type { Program, Statement } from './ast';
import { DiagnosticBag } from './diagnostics';
import { parseInto } from './parse';
import type { Span } from './source';

export type LibraryResolver = (name: string) => string | undefined;

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null;

const spanOf = (value: unknown): Span =>
  isNode(value) &&
  typeof value['start'] === 'number' &&
  typeof value['end'] === 'number'
    ? { start: value['start'], end: value['end'] }
    : { start: 0, end: 0 };

const maxId = (value: unknown): number => {
  if (Array.isArray(value))
    return value.reduce<number>((top, item) => Math.max(top, maxId(item)), 0);
  if (!isNode(value)) return 0;
  let top = typeof value['id'] === 'number' ? value['id'] : 0;
  for (const child of Object.values(value)) top = Math.max(top, maxId(child));
  return top;
};

const mapKey = (name: string, rename: ReadonlyMap<string, string>): string =>
  rename.get(name) ?? name;

const shift = (
  value: unknown,
  offset: number,
  span: Span,
  rename: ReadonlyMap<string, string>,
): void => {
  if (Array.isArray(value)) {
    for (const item of value) shift(item, offset, span, rename);
    return;
  }
  if (!isNode(value)) return;
  if (typeof value['id'] === 'number') value['id'] += offset;
  if (isNode(value['span'])) value['span'] = span;
  if (isNode(value['keySpan'])) value['keySpan'] = span;
  if (isNode(value['propertySpan'])) value['propertySpan'] = span;
  const kind = value['kind'];
  if (kind === 'identifier' && typeof value['name'] === 'string') {
    value['name'] = mapKey(value['name'], rename);
  } else if (kind === 'function' && typeof value['name'] === 'string') {
    if (typeof value['receiver'] === 'string') {
      value['receiver'] = mapKey(value['receiver'], rename);
    } else {
      value['name'] = mapKey(value['name'], rename);
    }
    const params = value['params'];
    if (Array.isArray(params)) {
      for (const param of params) {
        if (isNode(param) && typeof param['name'] === 'string') {
          param['name'] = mapKey(param['name'], rename);
        }
      }
    }
  } else if (kind === 'typeDeclaration' && typeof value['name'] === 'string') {
    value['name'] = mapKey(value['name'], rename);
  } else if (
    kind === undefined &&
    Array.isArray(value['typeArgs']) &&
    typeof value['name'] === 'string'
  ) {
    value['name'] = mapKey(value['name'], rename);
  }
  for (const [key, child] of Object.entries(value)) {
    if (key !== 'span') shift(child, offset, span, rename);
  }
};

interface Interface {
  alias: string;
  library: string;
  exported: ReadonlySet<string>;
}

const declaredNames = (body: readonly Statement[]): string[] => {
  const names: string[] = [];
  for (const statement of body) {
    if (statement.kind === 'function' && !statement.receiver)
      names.push(statement.name);
    else if (statement.kind === 'typeDeclaration') names.push(statement.name);
    else if (statement.kind === 'declaration') {
      const pattern = statement.pattern;
      if (pattern.kind === 'identifier') names.push(pattern.name);
      else for (const element of pattern.elements) names.push(element.name);
    }
  }
  return names;
};

const exportedNames = (body: readonly Statement[]): Set<string> => {
  const names = new Set<string>();
  for (const statement of body) {
    if (
      (statement.kind === 'function' &&
        statement.exported &&
        !statement.receiver) ||
      (statement.kind === 'typeDeclaration' && statement.exported)
    ) {
      names.add(statement.name);
    }
    if (
      statement.kind === 'declaration' &&
      statement.exported &&
      statement.pattern.kind === 'identifier'
    ) {
      names.add(statement.pattern.name);
    }
  }
  return names;
};

const qualify = (
  value: unknown,
  libraries: ReadonlyMap<string, Interface>,
  diagnostics: DiagnosticBag,
): void => {
  if (Array.isArray(value)) {
    for (const item of value) qualify(item, libraries, diagnostics);
    return;
  }
  if (!isNode(value)) return;
  if (
    value['kind'] === 'member' &&
    isNode(value['object']) &&
    value['object']['kind'] === 'identifier' &&
    typeof value['object']['name'] === 'string' &&
    typeof value['property'] === 'string' &&
    libraries.has(value['object']['name'])
  ) {
    const library = libraries.get(value['object']['name']);
    const member = value['property'];
    if (library) {
      if (!library.exported.has(member)) {
        diagnostics.error(
          'L005',
          `The library '${library.library}' does not export '${member}'`,
          spanOf(value['propertySpan']),
        );
      }
      const span = value['span'];
      delete value['object'];
      delete value['property'];
      delete value['propertySpan'];
      value['kind'] = 'identifier';
      value['name'] = `${library.alias}__${member}`;
      value['span'] = span;
      return;
    }
  }
  if (
    value['kind'] === undefined &&
    Array.isArray(value['typeArgs']) &&
    typeof value['name'] === 'string'
  ) {
    const dot = value['name'].indexOf('.');
    const library =
      dot > 0 ? libraries.get(value['name'].slice(0, dot)) : undefined;
    if (library) {
      const member = value['name'].slice(dot + 1);
      if (!library.exported.has(member)) {
        diagnostics.error(
          'L005',
          `The library '${library.library}' does not export '${member}'`,
          spanOf(value['span']),
        );
      }
      value['name'] = `${library.alias}__${member}`;
    }
  }
  for (const [key, child] of Object.entries(value)) {
    if (key !== 'span') qualify(child, libraries, diagnostics);
  }
};

export const libraryName = (text: string): string | undefined => {
  const { program } = parseInto(text, new DiagnosticBag());
  const header = program.header;
  if (header?.scriptKind !== 'library' || header.title.kind !== 'string')
    return undefined;
  return header.title.value;
};

export const linkLibraries = (
  program: Program,
  diagnostics: DiagnosticBag,
  resolve: LibraryResolver,
  stack: readonly string[] = [],
): void => {
  const imports = program.body.filter(
    (statement) => statement.kind === 'import',
  );
  if (imports.length === 0) return;
  const libraries = new Map<string, Interface>();
  let next = maxId(program) + 1;
  const included: Statement[] = [];
  for (const statement of imports) {
    const text = resolve(statement.library);
    if (text === undefined) {
      diagnostics.error(
        'L001',
        `Unknown library '${statement.library}'`,
        statement.span,
      );
      continue;
    }
    if (stack.includes(statement.library)) {
      diagnostics.error(
        'L002',
        `The library '${statement.library}' imports itself`,
        statement.span,
      );
      continue;
    }
    if (libraries.has(statement.alias.name)) {
      diagnostics.error(
        'L006',
        `The alias '${statement.alias.name}' is already used by another import`,
        statement.alias.span,
      );
      continue;
    }
    const inner = new DiagnosticBag();
    const { program: library } = parseInto(text, inner);
    linkLibraries(library, inner, resolve, [...stack, statement.library]);
    const failure = inner.toArray().find((item) => item.severity === 'error');
    if (failure) {
      diagnostics.error(
        'L003',
        `The library '${statement.library}' has an error: ${failure.message}`,
        statement.span,
      );
      continue;
    }
    if (library.header?.scriptKind !== 'library') {
      diagnostics.error(
        'L004',
        `'${statement.library}' is not a library`,
        statement.span,
      );
      continue;
    }
    const alias = statement.alias.name;
    const rename = new Map(
      declaredNames(library.body).map((name) => [name, `${alias}__${name}`]),
    );
    const exported = exportedNames(library.body);
    const size = maxId(library.body);
    shift(library.body, next, statement.span, rename);
    next += size + 1;
    included.push(...library.body.filter((item) => item.kind !== 'import'));
    libraries.set(alias, { alias, library: statement.library, exported });
  }
  const rest = program.body.filter((statement) => statement.kind !== 'import');
  qualify(rest, libraries, diagnostics);
  program.body = [...included, ...rest];
};
