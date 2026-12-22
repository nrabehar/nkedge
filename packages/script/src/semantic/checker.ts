import type { Program, ScriptKind, Statement } from '../syntax/ast';
import { DiagnosticBag } from '../syntax/diagnostics';
import type { SourceFile } from '../syntax/source';
import { HEADER_SCHEMAS } from './schemas';
import type { Analysis, FunctionSymbol } from './symbols';
import { ANY, isPrimitive, resolveTypeNode } from './types';
import { strategySettings } from './check-support';
import { OutputChecker } from './output-checker';

class Checker extends OutputChecker {
  run(): Analysis {
    this.checkHeader();
    this.predeclareRecords();
    this.predeclareFunctions();
    for (const statement of this.program.body) this.checkTopLevel(statement);
    return {
      source: this.source,
      program: this.program,
      script: this.script,
      info: this.infos,
      resolutions: this.resolutions,
      calls: this.calls,
      declarations: this.declarations,
      functions: this.functions,
      fields: this.fieldIndices,
      enums: this.enumMembers,
      params: this.paramDefinitions,
      outputs: this.outputPlans,
      anchors: this.anchorNames,
      locks: this.anchorLocks,
      diagnostics: this.diagnostics.toArray(),
    };
  }

  protected checkHeader(): void {
    const header = this.program.header;
    if (!header) return;
    const kind: ScriptKind = header.scriptKind;
    const titleInfo = this.check(header.title);
    const title = this.constant(header.title);
    if (!isPrimitive(titleInfo.type, 'text') || typeof title !== 'string') {
      this.error(
        'S002',
        'The script title must be a text literal',
        header.title.span,
      );
    }
    const { props } = this.checkProperties(
      header.properties,
      HEADER_SCHEMAS[kind],
      'the script',
      true,
    );
    const short = props['short'];
    const overlay = props['overlay'];
    const precision = props['precision'];
    this.script = {
      kind,
      title: typeof title === 'string' ? title : 'Untitled',
      short: typeof short === 'string' ? short : '',
      overlay: typeof overlay === 'boolean' ? overlay : kind !== 'indicator',
      precision: typeof precision === 'number' ? precision : undefined,
      strategy: kind === 'strategy' ? strategySettings(props) : undefined,
    };
  }

  protected predeclareRecords(): void {
    const declared = this.program.body.flatMap((statement) =>
      statement.kind === 'typeDeclaration' ? [statement] : [],
    );
    for (const statement of declared) {
      if (this.records.has(statement.name)) {
        this.error(
          'S003',
          `The type '${statement.name}' is already defined`,
          statement.span,
        );
        continue;
      }
      this.records.set(statement.name, {
        kind: 'record',
        name: statement.name,
        fields: [],
      });
      this.recordNames.add(statement.name);
      if (statement.members) this.enums.set(statement.name, statement.members);
    }
    for (const statement of declared) {
      const symbol = this.records.get(statement.name);
      if (!symbol || symbol.fields.length > 0) continue;
      symbol.fields = statement.fields.map((field) => {
        const resolved = resolveTypeNode(
          field.typeAnnotation,
          this.recordNames,
        );
        if (!resolved) {
          this.error(
            'S004',
            `Unknown type '${field.typeAnnotation.name}'`,
            field.typeAnnotation.span,
          );
        }
        const type = resolved ?? ANY;
        if (field.defaultValue) {
          this.expect(
            type,
            this.check(field.defaultValue).type,
            field.defaultValue.span,
            `The default of '${field.name}'`,
          );
        }
        return { name: field.name, type, defaultValue: field.defaultValue };
      });
    }
  }

  protected predeclareFunctions(): void {
    for (const statement of this.program.body) {
      if (statement.kind !== 'function') continue;
      const key = statement.receiver
        ? `${statement.receiver}.${statement.name}`
        : statement.name;
      if (statement.receiver && !this.records.has(statement.receiver)) {
        this.error(
          'S004',
          `Unknown type '${statement.receiver}'`,
          statement.span,
        );
        continue;
      }
      if (this.userFunctions.has(key)) {
        this.error(
          'S003',
          `The function '${key}' is already defined`,
          statement.span,
        );
        continue;
      }
      const symbol: FunctionSymbol = {
        kind: 'function',
        id: this.nextSymbol++,
        name: key,
        declaration: statement,
        params: [],
        returnType: ANY,
        resultQualifier: 'const',
        resultParams: [],
        stateful: false,
        state: 'pending',
      };
      this.userFunctions.set(key, symbol);
      this.functions.set(statement.id, symbol);
    }
  }

  protected checkTopLevel(statement: Statement): void {
    switch (statement.kind) {
      case 'param':
        this.checkParam(statement);
        break;
      case 'declaration':
        this.checkTopLevelDeclaration(statement);
        break;
      case 'function': {
        const symbol = this.functions.get(statement.id);
        if (symbol) this.ensureChecked(symbol);
        break;
      }
      case 'anchor':
        this.checkAnchor(statement);
        break;
      case 'output':
        this.checkOutput(statement);
        break;
      case 'typeDeclaration':
        break;
      case 'import':
        this.error(
          'S017',
          'Libraries are not available here, so this import cannot be resolved',
          statement.span,
        );
        break;
      case 'assignment':
      case 'expressionStatement':
        this.checkLocalStatement(statement);
        break;
      default:
        this.error(
          'S010',
          'Only param, anchor, let, fn and output statements are allowed at the top level',
          statement.span,
        );
    }
  }
}

export const checkProgram = (
  source: SourceFile,
  program: Program,
  diagnostics: DiagnosticBag,
): Analysis => new Checker(source, program, diagnostics).run();
