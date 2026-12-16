import type { Analysis } from '../semantic/symbols';
import type { Runtime } from './context';
import { NORMAL } from './compiler-support';
import type {
  CompiledScript,
  CompileOptions,
  InnerProgram,
} from './compiler-support';
import { TopLevelCompiler } from './compiler-top-level';

class Compiler extends TopLevelCompiler {
  compile(): CompiledScript {
    const steps = this.compileTopLevel();
    const result = this.inner
      ? this.expression(this.inner.result, this.globalUnit)
      : undefined;
    this.globals.slots = Array.from(
      { length: this.globalUnit.count },
      () => undefined,
    );
    const step = (bar: number): void => {
      this.context.bar = bar;
      this.globals.flow = NORMAL;
      for (const item of steps) item(this.globals);
      if (result) this.result = result(this.globals);
      for (const { symbol, slot } of this.historySymbols) {
        this.recordHistory(symbol.id, bar, this.globals.slots[slot]);
      }
    };
    return {
      outputs: this.outputs,
      value: () => this.result,
      step,
      restep: (bar) => {
        this.rewind(bar);
        step(bar);
      },
    };
  }

  protected spawn(runtime: Runtime, program: InnerProgram): CompiledScript {
    return new Compiler(
      this.analysis,
      runtime,
      this.options,
      program,
    ).compile();
  }
}

export const compileScript = (
  analysis: Analysis,
  runtime: Runtime,
  options: CompileOptions,
): CompiledScript => new Compiler(analysis, runtime, options).compile();
