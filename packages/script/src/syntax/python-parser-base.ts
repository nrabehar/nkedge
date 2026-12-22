import type {
  FunctionDeclaration,
  TypeDeclaration,
  VariableDeclaration,
} from './ast';
import { Parser } from './parser';
import type { Scope } from './python-parser-support';

export abstract class PythonParserBase extends Parser {
  protected scopes: Scope[] = [{ barrier: true, names: new Map() }];

  protected lookup(name: string): Scope | undefined {
    for (let index = this.scopes.length - 1; index >= 0; index--) {
      const scope = this.scopes[index];
      if (scope?.names.has(name)) return scope;
      if (scope?.barrier) return undefined;
    }
    return undefined;
  }

  protected declare(name: string, declaration?: VariableDeclaration): void {
    this.scopes[this.scopes.length - 1]?.names.set(name, declaration);
  }

  protected within<T>(barrier: boolean, names: string[], run: () => T): T {
    const scope: Scope = { barrier, names: new Map() };
    for (const name of names) scope.names.set(name, undefined);
    this.scopes.push(scope);
    try {
      return run();
    } finally {
      this.scopes.pop();
    }
  }

  protected abstract parseDef(exported: boolean): FunctionDeclaration;

  protected abstract parseClass(exported: boolean): TypeDeclaration;

  protected abstract parseEnum(exported: boolean): TypeDeclaration;
}
