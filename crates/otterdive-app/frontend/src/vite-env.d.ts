/// <reference types="vite/client" />
/// <reference path="../vendor/marktext-muya/src/types/global.d.ts" />
/// <reference path="../vendor/marktext-muya/src/types/index.d.ts" />

declare module "*?worker" {
  const WorkerFactory: {
    new (): Worker;
  };
  export default WorkerFactory;
}

declare module "monaco-editor/languages/definitions/markdown/markdown" {
  export const conf: import("monaco-editor/editor").languages.LanguageConfiguration;
  export const language: import("monaco-editor/editor").languages.IMonarchLanguage;
}

// Imported only to await the bundled language providers after switching modes.
declare module "monaco-editor/languages/features/html/htmlMode" {}
declare module "monaco-editor/languages/features/css/cssMode" {}

declare module "monaco-editor/editor/common/model/textModel" {
  export function createTextBuffer(value: string, defaultEOL: number): {
    textBuffer: {
      getLineCount(): number; getLineLength(line: number): number; getLineContent(line: number): string;
      getEOL(): string; getOffsetAt(line: number, column: number): number;
      getPositionAt(offset: number): import("monaco-editor/editor").IPosition;
      getValueInRange(range: import("monaco-editor/editor").IRange, eol?: number): string;
    }; disposable: { dispose(): void };
  };
}
declare module "monaco-editor/editor/common/model/textModelSearch" {
  export class Searcher {
    constructor(wordSeparators: null, regex: RegExp);
    reset(lastIndex: number): void;
    next(text: string): RegExpExecArray | null;
  }
  export class SearchParams {
    constructor(query: string, regex: boolean, matchCase: boolean, wordSeparators: null);
    parseSearchRequest(): { regex: RegExp } | null;
  }
  export class TextModelSearch {
    static findMatches(
      model: Pick<import("monaco-editor/editor").editor.ITextModel, "getEOL" | "getLineContent" | "getOffsetAt" | "getValueInRange"> & { getPositionAt(offset: number): import("monaco-editor/editor").IPosition },
      params: SearchParams, range: import("monaco-editor/editor").Range, captures: boolean, limit: number
    ): import("monaco-editor/editor").editor.FindMatch[];
  }
}
