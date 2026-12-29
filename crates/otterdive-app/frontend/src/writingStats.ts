export function markdownProse(source: string, includeCode = false): string {
  let value = source.replace(/^\uFEFF/, "").replace(/^---\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)\s*(?:\r?\n|$)/, "");
  value = value.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*(?:\n|$)/gm, (block) => includeCode ? block.replace(/^.*\n|\n[^\n]*$/g, "") : "");
  value = value.replace(/<!--[^]*?-->/g, "").replace(/^\s*\[[^\]]+\]:\s+.*$/gm, "");
  value = value.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  value = value.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1");
  value = value.replace(/<[^>]*>/g, " ").replace(/^\s*(?:#{1,6}\s+|>\s*|[-+*]\s+(?:\[[ xX]\]\s*)?|\d+[.)]\s+)/gm, "");
  value = value.replace(/^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?\s*$/gm, "");
  return value.replace(/[`*_~|]/g, "").replace(/\\([\p{P}\p{S}])/gu, "$1").replace(/&nbsp;/g, " ").replace(/&(?:amp|lt|gt|quot);/g, " ");
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function summarize(text: string) {
  const chinese = (text.match(/\p{Script=Han}/gu) ?? []).length;
  const words = (text.replace(/\p{Script=Han}/gu, " ").match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;
  return { chinese, words, readingMinutes: Math.max(text.trim() ? 1 : 0, Math.ceil(chinese / 400 + words / 200)) };
}

export function writingSummary(source: string, markdown = false, includeCode = false) {
  return summarize((markdown ? markdownProse(source, includeCode) : source).normalize("NFC"));
}

export function writingStats(source: string, markdown = false, includeCode = false) {
  const text = (markdown ? markdownProse(source, includeCode) : source).normalize("NFC");
  let chars = 0;
  for (const { segment } of graphemes.segment(text)) {
    const code = segment.charCodeAt(0);
    if (segment.length === 1 && code < 128 ? code !== 32 && (code < 9 || code > 13) : !/^\s+$/u.test(segment)) chars++;
  }
  return { ...summarize(text), characters: chars };
}
