const SECRET_REFERENCE = /^\{\{secret:[A-Za-z0-9_.-]+\}\}$/;
const SECRET_PLACEHOLDER = /\{\{secret:([A-Za-z0-9_.-]+)\}\}/g;

interface FieldRule {
  key: string;
  secret: boolean;
  required: boolean;
}

interface FieldRules {
  fields: readonly FieldRule[];
}

type Config = Readonly<Record<string, unknown>>;

export const plainSecretFields = (
  rules: FieldRules,
  config: Config,
): string[] =>
  rules.fields
    .filter((field) => field.secret)
    .map((field) => field.key)
    .filter((key) => {
      const value = config[key];
      return (
        value !== undefined &&
        (typeof value !== 'string' || !SECRET_REFERENCE.test(value))
      );
    });

export const missingFields = (rules: FieldRules, config: Config): string[] =>
  rules.fields
    .filter((field) => field.required && config[field.key] === undefined)
    .map((field) => field.key);

export const unknownFields = (rules: FieldRules, config: Config): string[] => {
  const known = new Set(rules.fields.map((field) => field.key));
  return Object.keys(config).filter((key) => !known.has(key));
};

export interface FieldProblem {
  code: 'unknown_fields' | 'missing_credentials' | 'credentials_must_use_vault';
  fields: string[];
}

export const fieldProblem = (
  rules: FieldRules,
  config: Config,
): FieldProblem | undefined => {
  const checks: readonly [FieldProblem['code'], string[]][] = [
    ['unknown_fields', unknownFields(rules, config)],
    ['missing_credentials', missingFields(rules, config)],
    ['credentials_must_use_vault', plainSecretFields(rules, config)],
  ];
  const found = checks.find(([, fields]) => fields.length > 0);
  return found ? { code: found[0], fields: found[1] } : undefined;
};

export const secretNames = (value: unknown): string[] => {
  const names = new Set<string>();
  const visit = (item: unknown): void => {
    if (typeof item === 'string') {
      for (const match of item.matchAll(SECRET_PLACEHOLDER)) {
        names.add(match[1] ?? '');
      }
    } else if (Array.isArray(item)) {
      item.forEach(visit);
    } else if (typeof item === 'object' && item !== null) {
      Object.values(item).forEach(visit);
    }
  };
  visit(value);
  return [...names];
};
