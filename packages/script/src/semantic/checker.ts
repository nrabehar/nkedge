import type { Program, ScriptKind, Statement } from '../syntax/ast';
import { DiagnosticBag } from '../syntax/diagnostics';
import type { SourceFile } from '../syntax/source';
import { HEADER_SCHEMAS } from './schemas';
import type { Analysis, FunctionSymbol } from './symbols';
import { ANY, isPrimitive } from './types';
import { strategySettings } from './check-support';
import { OutputChecker } from './output-checker';

class Checker extends OutputChecker {
  run(): Analysis {
    this.checkHeader();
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
      params: this.paramDefinitions,
      outputs: this.outputPlans,
      anchors: this.anchorNames,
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

  protected predeclareFunctions(): void {
    for (const statement of this.program.body) {
      if (statement.kind !== 'function') continue;
      if (statement.receiver) {
        this.error(
          'S900',
          'Methods on record types are not available yet',
          statement.span,
        );
        continue;
      }
      if (this.userFunctions.has(statement.name)) {
        this.error(
          'S003',
          `The function '${statement.name}' is already defined`,
          statement.span,
        );
        continue;
      }
      const symbol: FunctionSymbol = {
        kind: 'function',
        id: this.nextSymbol++,
        name: statement.name,
        declaration: statement,
        params: [],
        returnType: ANY,
        resultQualifier: 'const',
        resultParams: [],
        stateful: false,
        state: 'pending',
      };
      this.userFunctions.set(statement.name, symbol);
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
        this.error(
          'S900',
          'Record types are not available yet',
          statement.span,
        );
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
