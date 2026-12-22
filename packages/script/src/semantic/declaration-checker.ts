import type { Value } from '../runtime/value';
import type {
  AnchorDeclaration,
  Expression,
  ParamDeclaration,
  Property,
} from '../syntax/ast';
import { PARAM_SCHEMAS, type Schema } from './schemas';
import type {
  AnchorLock,
  ExprInfo,
  ParamDefinition,
  ParamKind,
} from './symbols';
import {
  NUMBER,
  TEXT,
  isNumeric,
  recordOf,
  resolveTypeNode,
  tupleOf,
  typeToString,
  type Type,
} from './types';
import {
  PROPERTY_TYPES,
  PARAM_TYPES,
  SOURCE_SET,
  kindOfType,
} from './check-support';
import { StatementChecker } from './statement-checker';

export abstract class DeclarationChecker extends StatementChecker {
  protected checkEnumParam(
    statement: ParamDeclaration,
    enumName: string,
    members: readonly string[],
  ): void {
    const name = statement.name.name;
    this.check(statement.defaultValue);
    const chosen =
      statement.defaultValue.kind === 'member'
        ? this.enumMembers.get(statement.defaultValue.id)
        : undefined;
    if (chosen === undefined) {
      this.error(
        'S041',
        `The default value of this param must be a member of ${enumName}, like ${enumName}.${members[0] ?? 'a'}`,
        statement.defaultValue.span,
      );
    }
    const { props } = this.checkProperties(
      statement.properties,
      PARAM_SCHEMAS['text'] ?? {},
      'a param',
      true,
    );
    const label = props['label'];
    const definition: ParamDefinition = {
      name,
      label: typeof label === 'string' && label !== '' ? label : name,
      kind: 'choice',
      defaultValue: chosen ?? members[0] ?? '',
      options: [...members],
    };
    for (const key of ['group', 'inline', 'tab', 'tooltip'] as const) {
      const value = props[key];
      if (typeof value === 'string' && value !== '') definition[key] = value;
    }
    if (this.paramDefinitions.some((existing) => existing.name === name)) {
      this.error(
        'S003',
        `The param '${name}' is already defined`,
        statement.name.span,
      );
    }
    this.paramDefinitions.push(definition);
    const symbol = this.declare(
      name,
      'parameter',
      recordOf(enumName),
      'param',
      statement.name.span,
    );
    this.declarations.set(statement.id, [symbol]);
  }

  protected checkParam(statement: ParamDeclaration): void {
    const name = statement.name.name;
    const annotated = statement.typeAnnotation?.name;
    const members = annotated ? this.enums.get(annotated) : undefined;
    if (annotated && members) {
      this.checkEnumParam(statement, annotated, members);
      return;
    }
    const defaultInfo = this.check(statement.defaultValue);
    const constant = this.constant(statement.defaultValue);
    const kind = this.paramKind(statement, defaultInfo.type);
    if (constant === undefined && kind !== 'source') {
      this.error(
        'S041',
        'The default value of a param must be a constant',
        statement.defaultValue.span,
      );
    }
    const schema = PARAM_SCHEMAS[kind === 'choice' ? 'text' : kind] ?? {};
    const { props } = this.checkProperties(
      statement.properties,
      schema,
      'a param',
      true,
    );
    let defaultValue: Value = constant;
    if (kind === 'source') {
      const word =
        statement.defaultValue.kind === 'identifier'
          ? statement.defaultValue.name
          : '';
      if (!SOURCE_SET.has(word)) {
        this.error(
          'S042',
          `A source param defaults to one of: ${[...SOURCE_SET].join(', ')}`,
          statement.defaultValue.span,
        );
      }
      defaultValue = word;
    }
    const label = props['label'];
    const definition: ParamDefinition = {
      name,
      label: typeof label === 'string' && label !== '' ? label : name,
      kind,
      defaultValue,
    };
    this.applyParamProps(definition, props, statement);
    if (this.paramDefinitions.some((existing) => existing.name === name)) {
      this.error(
        'S003',
        `The param '${name}' is already defined`,
        statement.name.span,
      );
    }
    this.paramDefinitions.push(definition);
    const symbol = this.declare(
      name,
      'parameter',
      PARAM_TYPES[kind],
      kind === 'source' ? 'bar' : 'param',
      statement.name.span,
    );
    this.declarations.set(statement.id, [symbol]);
  }

  protected paramKind(statement: ParamDeclaration, inferred: Type): ParamKind {
    const hasOptions = statement.properties.some(
      (property) => property.key === 'options',
    );
    const annotation = statement.typeAnnotation;
    if (annotation?.name === 'source') return 'source';
    if (annotation?.name === 'percent' || annotation?.name === 'session') {
      this.expect(
        annotation.name === 'percent' ? NUMBER : TEXT,
        inferred,
        statement.defaultValue.span,
        'The default value',
      );
      return annotation.name;
    }
    if (annotation) {
      const resolved = resolveTypeNode(annotation);
      const kind = resolved ? kindOfType(resolved) : undefined;
      if (!resolved || !kind) {
        this.error(
          'S004',
          `A param cannot have the type '${annotation.name}'`,
          annotation.span,
        );
        return 'number';
      }
      this.expect(
        resolved,
        inferred,
        statement.defaultValue.span,
        'The default value',
      );
      return kind === 'text' && hasOptions ? 'choice' : kind;
    }
    if (
      statement.defaultValue.kind === 'identifier' &&
      SOURCE_SET.has(statement.defaultValue.name)
    ) {
      return 'source';
    }
    const kind = kindOfType(inferred);
    if (kind) return kind === 'text' && hasOptions ? 'choice' : kind;
    this.error(
      'S004',
      'Cannot infer the type of this param; add one, for example param x: number = 1',
      statement.span,
    );
    return 'number';
  }

  protected applyParamProps(
    definition: ParamDefinition,
    props: Record<string, Value>,
    statement: ParamDeclaration,
  ): void {
    for (const key of ['min', 'max', 'step'] as const) {
      const value = props[key];
      if (typeof value === 'number') definition[key] = value;
    }
    for (const key of ['group', 'inline', 'tab', 'tooltip'] as const) {
      const value = props[key];
      if (typeof value === 'string' && value !== '') definition[key] = value;
    }
    const options = props['options'];
    if (Array.isArray(options)) {
      definition.options = options.filter(
        (option): option is string => typeof option === 'string',
      );
      if (
        typeof definition.defaultValue === 'string' &&
        !definition.options.includes(definition.defaultValue)
      ) {
        this.error(
          'S043',
          `The default '${definition.defaultValue}' is not one of the options`,
          statement.defaultValue.span,
        );
      }
    }
    if (
      definition.min !== undefined &&
      definition.max !== undefined &&
      definition.min > definition.max
    ) {
      this.error('S044', 'min cannot be greater than max', statement.span);
    }
    const value = definition.defaultValue;
    if (
      typeof value === 'number' &&
      ((definition.min !== undefined && value < definition.min) ||
        (definition.max !== undefined && value > definition.max))
    ) {
      this.error(
        'S045',
        'The default value is outside of min and max',
        statement.defaultValue.span,
      );
    }
  }

  protected checkProperties(
    properties: readonly Property[],
    schema: Schema,
    owner: string,
    constantOnly: boolean,
    dynamicChoices = false,
  ): { props: Record<string, Value>; dynamic: Record<string, Expression> } {
    const props: Record<string, Value> = {};
    const dynamic: Record<string, Expression> = {};
    const seen = new Set<string>();
    for (const property of properties) {
      const definition = schema[property.key];
      if (!definition) {
        const valid = Object.keys(schema).join(', ');
        this.error(
          'S046',
          `Unknown property '${property.key}' for ${owner}${valid ? `. Available: ${valid}` : ''}`,
          property.keySpan,
        );
        continue;
      }
      if (seen.has(property.key)) {
        this.error(
          'S003',
          `Property '${property.key}' is given twice`,
          property.keySpan,
        );
      }
      seen.add(property.key);
      if (definition.type === 'enum') {
        this.checkEnumProperty(
          property,
          definition.values ?? [],
          props,
          dynamicChoices && !constantOnly ? dynamic : undefined,
        );
        continue;
      }
      const expected = PROPERTY_TYPES[definition.type];
      const value = this.check(property.value);
      if (expected)
        this.expect(
          expected,
          value.type,
          property.value.span,
          `The property '${property.key}'`,
        );
      const needs = constantOnly ? 'const' : definition.needs;
      this.requireQualifier(
        value,
        needs,
        property.value.span,
        `The property '${property.key}'`,
      );
      const evaluated = this.constant(property.value);
      if (evaluated !== undefined) props[property.key] = evaluated;
      else dynamic[property.key] = property.value;
    }
    return { props, dynamic };
  }

  protected checkEnumProperty(
    property: Property,
    values: readonly string[],
    props: Record<string, Value>,
    dynamic: Record<string, Expression> | undefined,
  ): void {
    const node = property.value;
    const variable =
      node.kind === 'identifier' ? this.lookup(node.name) : undefined;
    const word =
      node.kind === 'identifier'
        ? node.name
        : node.kind === 'string'
          ? node.value
          : undefined;
    if (
      dynamic &&
      (variable || (node.kind !== 'identifier' && node.kind !== 'string'))
    ) {
      const found = this.check(node);
      this.expect(
        TEXT,
        found.type,
        node.span,
        `The property '${property.key}'`,
      );
      this.requireQualifier(
        found,
        'param',
        node.span,
        `The property '${property.key}'`,
      );
      dynamic[property.key] = node;
      return;
    }
    if (word === undefined || !values.includes(word)) {
      this.error(
        'S047',
        `'${property.key}' must be one of: ${values.join(', ')}`,
        node.span,
      );
      return;
    }
    props[property.key] = word;
  }

  private anchorLock(statement: AnchorDeclaration): AnchorLock | undefined {
    const word = (key: string): string | undefined => {
      const property = statement.properties.find((item) => item.key === key);
      const node = property?.value;
      return node?.kind === 'string' ? node.value : undefined;
    };
    for (const property of statement.properties) {
      if (property.key !== 'axis' && property.key !== 'along') {
        this.error(
          'S053',
          `Unknown anchor property '${property.key}'; use axis and along`,
          property.keySpan,
        );
      }
    }
    const axis = word('axis');
    const along = word('along');
    if (axis === undefined && along === undefined) return undefined;
    if (axis !== 'price' && axis !== 'time') {
      this.error('S047', "'axis' must be one of: price, time", statement.span);
      return undefined;
    }
    if (along === undefined || !this.anchorNames.includes(along)) {
      this.error(
        'S054',
        "'along' must name an anchor declared before this one",
        statement.span,
      );
      return undefined;
    }
    return { axis, along };
  }

  protected checkAnchor(statement: AnchorDeclaration): void {
    const name = statement.name.name;
    if (this.script.kind !== 'tool') {
      this.error(
        'S051',
        "An anchor is a point placed by the user; only 'tool' scripts have anchors",
        statement.span,
      );
    }
    if (this.anchorNames.includes(name)) {
      this.error(
        'S003',
        `The anchor '${name}' is already defined`,
        statement.name.span,
      );
    }
    const lock = this.anchorLock(statement);
    if (lock) this.anchorLocks[name] = lock;
    this.anchorNames.push(name);
    const symbol = this.declare(
      name,
      'parameter',
      tupleOf([NUMBER, NUMBER]),
      'param',
      statement.name.span,
    );
    this.declarations.set(statement.id, [symbol]);
  }

  protected expectPoint(node: Expression, found: ExprInfo, what: string): void {
    const type = found.type;
    const valid =
      type.kind === 'any' ||
      (type.kind === 'tuple' &&
        type.elements.length === 2 &&
        type.elements.every((item) => item.kind === 'any' || isNumeric(item)));
    if (!valid) {
      this.error(
        'S052',
        `${what} must be a point (time, price), found ${typeToString(type)}`,
        node.span,
      );
    }
  }
}
