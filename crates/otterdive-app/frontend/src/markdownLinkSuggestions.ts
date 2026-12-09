export type HeadingLink = { id: string; text: string };

/** Only complete the destination currently being typed, never an arbitrary Markdown word. */
export function markdownLinkCompletionContext(beforeCursor: string) {
  const match = /(?:!?\[[^\]\r\n]*\]\(|^\s{0,3}\[[^\]\r\n]+\]:\s*)(<?)([^)>\r\n]*)$/.exec(beforeCursor);
  if (!match || /\s+["']/.test(match[2])) return null;
  return { value: match[2], start: beforeCursor.length - match[2].length };
}

export function headingLinkSuggestions(value: string, headings: readonly HeadingLink[]) {
  const hash = value.indexOf("#");
  if (hash < 0) return [];
  const prefix = value.slice(0, hash + 1);
  let query = value.slice(hash + 1);
  try { query = decodeURIComponent(query); } catch { /* Keep incomplete percent escapes while typing. */ }
  const needle = query.toLocaleLowerCase();
  return headings.filter(heading => heading.id.toLocaleLowerCase().includes(needle)
    || heading.text.toLocaleLowerCase().includes(needle)).slice(0, 200)
    .map(heading => ({ label: heading.text || heading.id, text: `${prefix}${encodeURIComponent(heading.id)}`, detail: `#${heading.id}` }));
}

export function githubHeadingSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s+/g, "-");
}

// These ATX headings contain only literal text. Defer any Markdown syntax
// that can change heading text, create an ID or introduce a setext heading.
export function plainMarkdownHeadings(text: string) {
  const headings: Array<{ id: string; text: string }> = [];
  const used = new Set<string>();
  const next = new Map<string, number>();
  for (const line of text.split(/\r\n?|\n/)) {
    const heading = /^#{1,6} +([\p{L}\p{N} -]+)$/u.exec(line);
    if (!heading) {
      if (!/^(?:[\p{L}\p{N} ]*|\[[\p{L}\p{N} ]*\]\(#[\p{L}\p{N}_-]*\)?)$/u.test(line)) return;
      continue;
    }
    const label = heading[1].trim();
    // Empty headings, inline syntax, and trailing closing hashes use the renderer.
    if (!label) return;
    const base = githubHeadingSlug(label) || "heading";
    let suffix = next.get(base) ?? 0;
    let id = suffix ? base + "-" + suffix : base;
    while (used.has(id)) id = base + "-" + ++suffix;
    next.set(base, suffix + 1);
    used.add(id);
    headings.push({ id, text: label });
  }
  return headings;
}
