import type { Searcher } from "monaco-editor/editor/common/model/textModelSearch";

// Keep UTF-16 offsets in the original model text, including both code units of CRLF.
export function singleLineMatches(text: string, searcher: Searcher, accept?: (line: string, start: number, end: number) => boolean) {
  const matches = [];
  let lineStart = 0;
  for (let line = 1; ; line++) {
    const lf = text.indexOf("\n", lineStart);
    const end = lf === -1 ? text.length : text[lf - 1] === "\r" ? lf - 1 : lf;
    const lineText = text.slice(lineStart, end);
    searcher.reset(0);
    for (let match = searcher.next(lineText); match; match = searcher.next(lineText)) {
      const matchedText = match[0];
      if (accept && !accept(lineText, match.index, match.index + matchedText.length)) continue;
      const start = lineStart + match.index;
      matches.push({ start, end: start + matchedText.length, line, column: match.index + 1, lineText, matchedText });
    }
    if (lf === -1) break;
    lineStart = lf + 1;
  }
  return matches;
}

export function firstMatchAtLine(matches: readonly { line: number }[], line: number) {
  let low = 0, high = matches.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (matches[mid].line < line) low = mid + 1;
    else high = mid;
  }
  return low;
}
