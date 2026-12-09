export interface ResultRow {
  path: string;
  line: number;
  column: number;
  text: string;
  fields?: Record<string, string>;
}
export interface AnalysisStep {
  action: 'include' | 'exclude' | 'extract' | 'dedupe';
  query: string;
  regex: boolean;
  matchCase: boolean;
}

export function analyseResults(rows: ResultRow[], step: AnalysisStep): ResultRow[] {
  if (step.action === 'dedupe') {
    const seen = new Set<string>();
    return rows.filter(row => {
      if (seen.has(row.text)) return false;
      seen.add(row.text);
      return true;
    });
  }
  if (!step.query) throw new Error('请输入筛选内容或正则表达式');
  const exclude = step.action === 'exclude';
  if (!step.regex && step.action !== 'extract') {
    if (step.matchCase) return rows.filter(row => row.text.includes(step.query) !== exclude);
    const query = step.query.toLocaleLowerCase();
    // Turkish, Azeri and Lithuanian have locale-specific lowercase mappings.
    if ("IİI\u0301".toLocaleLowerCase() !== "IİI\u0301".toLowerCase()) {
      return rows.filter(row => row.text.toLocaleLowerCase().includes(query) !== exclude);
    }
    return rows.filter(row => row.text.toLowerCase().includes(query) !== exclude);
  }
  const pattern = new RegExp(step.query, step.matchCase ? 'u' : 'iu');
  if (step.action !== 'extract') return rows.filter(row => pattern.test(row.text) !== exclude);
  const result: ResultRow[] = [];
  for (const row of rows) {
    const match = pattern.exec(row.text);
    if (!match) continue;
    const captures = match.slice(1).map(value => value ?? '');
    const fields = match.groups ? { ...match.groups } : Object.fromEntries(captures.map((value, i) => [String(i + 1), value]));
    result.push({ ...row, text: captures.length ? captures.join('\t') : match[0], fields });
  }
  return result;
}

export function exportResultRows(rows: ResultRow[], format: 'csv' | 'json') {
  if (format === 'json') return JSON.stringify(rows, null, 2);
  const quote = (value: unknown) => {
    let text = String(value);
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return [['文件', '行', '列', '内容', '捕获字段'], ...rows.map(row => [row.path, row.line, row.column, row.text, JSON.stringify(row.fields ?? {})])]
    .map(values => values.map(quote).join(',')).join('\r\n');
}
