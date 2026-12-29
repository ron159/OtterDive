use regex::{Regex, RegexBuilder};
use std::borrow::Cow;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SearchMode {
    Literal,
    Extended,
    Regex,
}

impl SearchMode {
    pub fn label(self) -> &'static str {
        match self {
            Self::Literal => "普通",
            Self::Extended => "扩展",
            Self::Regex => "正则",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SearchOptions {
    pub mode: SearchMode,
    pub match_case: bool,
    pub whole_word: bool,
    pub wrap: bool,
    pub include_hidden: bool,
    pub recursive: bool,
    pub file_glob: String,
    pub skip_dirs: String,
    pub max_file_size: u64,
}

impl Default for SearchOptions {
    fn default() -> Self {
        Self {
            mode: SearchMode::Literal,
            match_case: false,
            whole_word: false,
            wrap: true,
            include_hidden: false,
            recursive: true,
            file_glob: "*.*".to_owned(),
            skip_dirs: ".git;target;node_modules;.reference".to_owned(),
            max_file_size: 20 * 1024 * 1024,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MatchRange {
    pub start: usize,
    pub end: usize,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextMatch {
    pub range: MatchRange,
    pub line: usize,
    pub column: usize,
    pub matched_text: String,
    pub line_text: String,
    pub line_text_start_column: usize,
    /// Full UTF-16 endpoint when the matched-text preview was clipped.
    pub end_position: Option<(usize, usize)>,
}

#[derive(Debug, Clone)]
pub struct ReplaceOutcome {
    pub replacements: Vec<String>,
    pub has_ambiguous_group: bool,
    pub text: String,
    pub count: usize,
    pub matches: Vec<TextMatch>,
}

pub struct SearchMatcher {
    pattern: Regex,
    literal: Option<memchr::memmem::Finder<'static>>,
    ascii_anchor: Option<usize>,
    whole_word: bool,
    logical_newlines: bool,
}

impl SearchMatcher {
    pub fn new(query: &str, options: &SearchOptions) -> Result<Self, SearchError> {
        let pattern = compile_pattern(query, options)?;
        let needle = match options.mode {
            SearchMode::Literal => Some(query.to_owned()),
            SearchMode::Extended => Some(translate_extended(query)),
            SearchMode::Regex => None,
        };
        let logical_newlines = match &needle {
            Some(s) => s.contains('\n') && !s.contains('\r'),
            None => {
                let mut lf = query.contains('\n');
                let mut cr = query.contains('\r');
                let mut chars = query.chars();
                while let Some(c) = chars.next() {
                    if c == '\\' {
                        match chars.next() {
                            Some('n') => lf = true,
                            Some('r') => cr = true,
                            _ => {}
                        }
                    }
                }
                lf && !cr
            }
        };
        let literal = needle
            .as_ref()
            .filter(|s| options.match_case || s.is_ascii())
            .map(|s| memchr::memmem::Finder::new(s).into_owned());
        let ascii_anchor = literal
            .as_ref()
            .filter(|_| !options.match_case)
            .map(|finder| {
                finder
                    .needle()
                    .iter()
                    .enumerate()
                    .max_by_key(|(_, byte)| !b" etaoinshr".contains(&byte.to_ascii_lowercase()))
                    .unwrap()
                    .0
            });
        Ok(Self {
            pattern,
            literal,
            ascii_anchor,
            whole_word: options.whole_word,
            logical_newlines,
        })
    }

    fn raw_ranges<'a>(&'a self, text: &'a str) -> impl Iterator<Item = (usize, usize)> + 'a {
        let mut regex = None;
        let mut sensitive = None;
        let mut folded = None;
        let mut next = 0;
        let mut needle = &[][..];
        let anchor = self.ascii_anchor.unwrap_or(0);
        if let Some(finder) = &self.literal {
            needle = finder.needle();
            if self.ascii_anchor.is_none() {
                sensitive = Some(finder.find_iter(text.as_bytes()));
            } else if !needle
                .iter()
                .any(|b| matches!(b.to_ascii_lowercase(), b'k' | b's'))
                || text.is_ascii()
            {
                // Unicode simple folding also matches Kelvin sign and long s.
                let byte = needle[anchor];
                folded = Some(memchr::memchr2_iter(
                    byte.to_ascii_lowercase(),
                    byte.to_ascii_uppercase(),
                    text.as_bytes(),
                ));
            }
        }
        if sensitive.is_none() && folded.is_none() {
            regex = Some(self.pattern.find_iter(text));
        }
        std::iter::from_fn(move || {
            if let Some(iter) = &mut sensitive {
                return iter.next().map(|start| (start, start + needle.len()));
            }
            if let Some(iter) = &mut folded {
                for at in iter {
                    if at < next + anchor {
                        continue;
                    }
                    let start = at - anchor;
                    let end = start + needle.len();
                    if text
                        .as_bytes()
                        .get(start..end)
                        .is_some_and(|s| s.eq_ignore_ascii_case(needle))
                    {
                        next = end;
                        return Some((start, end));
                    }
                }
                return None;
            }
            regex.as_mut()?.next().map(|m| (m.start(), m.end()))
        })
    }

    pub(crate) fn ranges<'a>(&'a self, text: &'a str) -> impl Iterator<Item = (usize, usize)> + 'a {
        self.raw_ranges(text).filter(|&(start, end)| {
            start != end && (!self.whole_word || is_whole_word(text, start, end))
        })
    }

    pub(crate) fn visit_literal_window(
        &self,
        text: &str,
        start: usize,
        stop: usize,
        visit: impl FnMut(TextMatch) -> bool,
    ) -> usize {
        let mut consumed = start;
        let input = &text[start..];
        let normalized = self.search_text(input);
        let mut offset = source_offsets(input, normalized.len());
        let ranges = self
            .raw_ranges(&normalized)
            .map(|(s, e)| (start + offset(s), start + offset(e)))
            .take_while(|&(s, _)| s < stop)
            .filter(|&(s, e)| {
                consumed = e;
                s != e && (!self.whole_word || is_whole_word(text, s, e))
            });
        Self::bounded_ranges(text, ranges, visit);
        consumed
    }

    /// An ASCII literal in UTF-8 or GBK has the same raw bytes. UTF-16 and
    /// Unicode case folding require the selected decoder to establish a miss.
    pub(crate) fn definite_miss(&self, bytes: &[u8]) -> bool {
        if self.logical_newlines && memchr::memchr(b'\r', bytes).is_some() {
            return false;
        }
        let Some(finder) = &self.literal else {
            return false;
        };
        if bytes.starts_with(&[255, 254]) || bytes.starts_with(&[254, 255]) {
            return false;
        }
        let needle = finder.needle();
        let bom = bytes.starts_with(&[0xef, 0xbb, 0xbf]);
        if !needle.is_ascii() {
            // Lossy decoding can introduce U+FFFD even when its raw UTF-8
            // encoding does not occur. Unmarked non-UTF-8 text can be GBK.
            if !bom || memchr::memmem::find(needle, "�".as_bytes()).is_some() {
                return false;
            }
        }
        let Some(anchor) = self.ascii_anchor else {
            return finder.find(bytes).is_none();
        };
        // Kelvin sign and long s also fold to ASCII k and s, including after
        // legacy decoding. Only rule these needles out directly on ASCII input.
        if needle
            .iter()
            .any(|b| matches!(b.to_ascii_lowercase(), b'k' | b's'))
            && !bytes.is_ascii()
        {
            return false;
        }
        let byte = needle[anchor];
        !memchr::memchr2_iter(byte.to_ascii_lowercase(), byte.to_ascii_uppercase(), bytes).any(
            |i| {
                i.checked_sub(anchor)
                    .and_then(|s| bytes.get(s..s + needle.len()))
                    .is_some_and(|s| s.eq_ignore_ascii_case(needle))
            },
        )
    }

    pub(crate) fn find_all(&self, text: &str) -> Vec<TextMatch> {
        let mut cursor = IncrementalLineCursor::default();
        let normalized = self.search_text(text);
        let mut offset = source_offsets(text, normalized.len());
        self.ranges(&normalized)
            .map(|(start, end)| cursor.match_from_range(text, offset(start), offset(end)))
            .collect()
    }

    // Only materialize an LF view for queries using logical line breaks. Raw
    // CR or CRLF expressions must still match the physical file contents.
    fn search_text<'a>(&self, source: &'a str) -> Cow<'a, str> {
        if !self.logical_newlines || !source.contains('\r') {
            return Cow::Borrowed(source);
        }
        let mut value = String::with_capacity(source.len());
        let mut last = 0;
        for offset in memchr::memchr_iter(b'\r', source.as_bytes()) {
            value.push_str(&source[last..offset]);
            if source.as_bytes().get(offset + 1) != Some(&b'\n') {
                value.push('\n');
            }
            last = offset + 1;
        }
        value.push_str(&source[last..]);
        Cow::Owned(value)
    }

    pub(crate) fn visit_bounded_matches(&self, source: &str, visit: impl FnMut(TextMatch) -> bool) {
        let text = self.search_text(source);
        let mut source_offset = source_offsets(source, text.len());
        Self::bounded_ranges(
            source,
            self.ranges(&text)
                .map(|(s, e)| (source_offset(s), source_offset(e))),
            visit,
        );
    }
    fn bounded_ranges(
        source: &str,
        ranges: impl Iterator<Item = (usize, usize)>,
        mut visit: impl FnMut(TextMatch) -> bool,
    ) {
        let mut cursor = IncrementalLineCursor::default();
        let (mut counted_offset, mut counted_units) = (0, 0);
        for (start, end) in ranges {
            let (line_idx, line_start, line_end) = cursor.locate(source, start);
            let mut preview_start = start.saturating_sub(1024).clamp(line_start, line_end);
            while !source.is_char_boundary(preview_start) {
                preview_start += 1;
            }
            let mut preview_end = (preview_start + 4096).min(line_end);
            while !source.is_char_boundary(preview_end) {
                preview_end -= 1;
            }
            let mut matched_end = end.min(start + 2048);
            while !source.is_char_boundary(matched_end) {
                matched_end -= 1;
            }
            // Preview starts advance monotonically even on a single very long line.
            if counted_offset < line_start {
                counted_offset = line_start;
                counted_units = 0;
            }
            counted_units += utf16_len(&source[counted_offset..preview_start]);
            counted_offset = preview_start;
            let column = counted_units + utf16_len(&source[preview_start..start]) + 1;
            let end_position = (matched_end < end).then(|| {
                let (end_idx, end_start, _) = cursor.locate(source, end);
                let end_column = if end_idx == line_idx {
                    column + utf16_len(&source[start..end])
                } else {
                    utf16_len(&source[end_start..end]) + 1
                };
                (end_idx + 1, end_column)
            });
            let hit = TextMatch {
                range: MatchRange { start, end },
                line: line_idx + 1,
                column,
                line_text_start_column: counted_units + 1,
                line_text: source[preview_start..preview_end].to_owned(),
                matched_text: source[start..matched_end].to_owned(),
                end_position,
            };
            if !visit(hit) {
                break;
            }
        }
    }
}

// Match spans arrive in order, so each removed CR is counted at most once.
fn source_offsets(source: &str, normalized_len: usize) -> impl FnMut(usize) -> usize + '_ {
    let mut crlf = source.match_indices("\r\n").peekable();
    let mut removed = 0;
    move |offset| {
        if normalized_len != source.len() {
            while crlf.peek().is_some_and(|(raw, _)| *raw < offset + removed) {
                crlf.next();
                removed += 1;
            }
        }
        offset + removed
    }
}

#[derive(Debug, Clone)]
pub enum SearchError {
    EmptyQuery,
    InvalidRegex(String),
    ReadFile(String),
    ReadOnlyDocument(String),
}

impl std::fmt::Display for SearchError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::EmptyQuery => write!(f, "查询内容不能为空"),
            Self::ReadFile(err) => write!(f, "读取搜索源失败：{err}"),
            Self::InvalidRegex(err) => write!(f, "正则表达式错误：{err}"),
            Self::ReadOnlyDocument(reason) => write!(f, "文档只读：{reason}"),
        }
    }
}

impl std::error::Error for SearchError {}

pub fn find_all(
    text: &str,
    query: &str,
    options: &SearchOptions,
) -> Result<Vec<TextMatch>, SearchError> {
    Ok(SearchMatcher::new(query, options)?.find_all(text))
}

pub fn preview_replace(
    text: &str,
    query: &str,
    replacement: &str,
    options: &SearchOptions,
) -> Result<ReplaceOutcome, SearchError> {
    apply_replace_all(text, query, replacement, options)
}

pub fn apply_replace_all(
    text: &str,
    query: &str,
    replacement: &str,
    options: &SearchOptions,
) -> Result<ReplaceOutcome, SearchError> {
    let matcher = SearchMatcher::new(query, options)?;
    Ok(apply_replace_all_with_matcher(
        text,
        replacement,
        options,
        &matcher,
    ))
}

pub(crate) fn apply_replace_all_with_matcher(
    text: &str,
    replacement: &str,
    options: &SearchOptions,
    matcher: &SearchMatcher,
) -> ReplaceOutcome {
    bounded_replace_with_matcher(text, replacement, options, matcher, usize::MAX, usize::MAX)
        .expect("unbounded replacement")
}

// Use the editor's substitution syntax. Rust's native expansion would parse
// "$1_ms" as a single, missing group and silently remove the matched text.
enum ReplacementPart<'a> {
    Literal(&'a str),
    Group(usize),
    Before,
    After,
}

fn replacement_parts<'a>(pattern: &Regex, template: &'a str) -> (Vec<ReplacementPart<'a>>, bool) {
    use ReplacementPart::*;
    static TOKENS: std::sync::LazyLock<Regex> = std::sync::LazyLock::new(|| {
        Regex::new(r"\$(\$|&|`|'|<([^>]*)>|([0-9]{1,2})|[a-zA-Z_]\w*|\{\w+\})").unwrap()
    });
    let mut parts = Vec::new();
    let mut ambiguous = false;
    let mut last = 0;
    for token in TOKENS.captures_iter(template) {
        let range = token.get(0).unwrap();
        if last < range.start() {
            parts.push(Literal(&template[last..range.start()]));
        }
        last = range.end();
        let part = match &token[1] {
            "$" => Literal("$"),
            "&" => Group(0),
            "`" => Before,
            "'" => After,
            _ if token.get(2).is_some() => {
                let name = &token[2];
                if let Some(id) = pattern.capture_names().position(|n| n == Some(name)) {
                    Group(id)
                } else {
                    ambiguous = true;
                    if pattern.capture_names().any(|n| n.is_some()) {
                        continue;
                    }
                    Literal(range.as_str())
                }
            }
            digits if token.get(3).is_some() => {
                let index = digits.parse::<usize>().unwrap();
                if (1..pattern.captures_len()).contains(&index) {
                    Group(index)
                } else if digits.len() == 2 && (1..pattern.captures_len()).contains(&(index / 10)) {
                    ambiguous = true;
                    last -= 1;
                    Group(index / 10)
                } else {
                    ambiguous = true;
                    Literal(range.as_str())
                }
            }
            _ => {
                // Legacy $name and ${name} are literal in the editor.
                ambiguous = true;
                Literal(range.as_str())
            }
        };
        parts.push(part);
    }
    if last < template.len() {
        parts.push(Literal(&template[last..]));
    }
    (parts, ambiguous)
}

fn expand_replacement(
    parts: &[ReplacementPart<'_>],
    captures: &regex::Captures<'_>,
    source: &str,
    raw: std::ops::Range<usize>,
    limit: usize,
) -> Option<String> {
    let matched = captures.get(0).unwrap();
    let original = &source[raw.clone()];
    let mut expanded = String::new();
    for part in parts {
        let fragment = match part {
            ReplacementPart::Literal(value) => *value,
            ReplacementPart::Before => &source[..raw.start],
            ReplacementPart::After => &source[raw.end..],
            ReplacementPart::Group(0) => original,
            ReplacementPart::Group(id) => {
                let Some(group) = captures.get(*id) else {
                    continue;
                };
                // Capture references can be reordered. Map each within this match
                // so a captured line break retains its original CRLF/CR bytes.
                let mut offset = source_offsets(original, matched.len());
                &original
                    [offset(group.start() - matched.start())..offset(group.end() - matched.start())]
            }
        };
        if fragment.len() > limit - expanded.len() {
            return None;
        }
        expanded.push_str(fragment);
    }
    Some(expanded)
}

pub(crate) fn bounded_replace_with_matcher(
    text: &str,
    replacement: &str,
    options: &SearchOptions,
    matcher: &SearchMatcher,
    max_bytes: usize,
    max_matches: usize,
) -> Option<ReplaceOutcome> {
    let mut cursor = IncrementalLineCursor::default();
    let mut matches = Vec::new();
    let mut replacements = Vec::new();
    let mut retained = text.len();
    let mut has_ambiguous_group = false;
    let normalized = matcher.search_text(text);
    let mut offset = source_offsets(text, normalized.len());
    let mut add = |start, end, expanded: String, retained: &mut usize| {
        let location = cursor.match_from_range(text, start, end);
        *retained = retained
            .saturating_add(location.line_text.len())
            .saturating_add(location.matched_text.len())
            .saturating_add(expanded.len().saturating_mul(2));
        if *retained > max_bytes || matches.len() >= max_matches {
            return None;
        }
        matches.push(location);
        replacements.push(expanded);
        Some(())
    };
    if options.mode == SearchMode::Regex && replacement.contains('$') {
        let (parts, ambiguous) = replacement_parts(&matcher.pattern, replacement);
        has_ambiguous_group = ambiguous;
        for captures in matcher.pattern.captures_iter(&normalized) {
            let mat = captures.get(0).unwrap();
            if mat.is_empty()
                || (matcher.whole_word && !is_whole_word(&normalized, mat.start(), mat.end()))
            {
                continue;
            }
            let (start, end) = (offset(mat.start()), offset(mat.end()));
            let expanded = expand_replacement(
                &parts,
                &captures,
                text,
                start..end,
                max_bytes.saturating_sub(retained) / 2,
            )?;
            add(start, end, expanded, &mut retained)?;
        }
    } else {
        let replacement = normalized_replacement(replacement, options);
        for (start, end) in matcher.ranges(&normalized) {
            add(
                offset(start),
                offset(end),
                replacement.clone(),
                &mut retained,
            )?;
        }
    }
    let mut out = String::with_capacity(text.len());
    let mut last = 0;
    for (mat, replacement) in matches.iter().zip(&replacements) {
        out.push_str(&text[last..mat.range.start]);
        out.push_str(replacement);
        last = mat.range.end;
    }
    out.push_str(&text[last..]);
    Some(ReplaceOutcome {
        text: out,
        has_ambiguous_group,
        count: matches.len(),
        matches,
        replacements,
    })
}

pub fn replacement_for_match(
    matched_text: &str,
    query: &str,
    replacement: &str,
    options: &SearchOptions,
) -> Result<String, SearchError> {
    if options.mode == SearchMode::Regex {
        let matcher = SearchMatcher::new(query, options)?;
        let text = matcher.search_text(matched_text);
        let Some(captures) = matcher.pattern.captures(&text) else {
            return Ok(matched_text.to_owned());
        };
        let mat = captures.get(0).unwrap();
        let mut offset = source_offsets(matched_text, text.len());
        let raw = offset(mat.start())..offset(mat.end());
        let (parts, _) = replacement_parts(&matcher.pattern, replacement);
        let expanded = expand_replacement(&parts, &captures, matched_text, raw.clone(), usize::MAX)
            .expect("unbounded replacement");
        let mut result = matched_text.to_owned();
        result.replace_range(raw, &expanded);
        Ok(result)
    } else {
        Ok(normalized_replacement(replacement, options))
    }
}

pub fn translate_extended(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut chars = input.chars();
    while let Some(ch) = chars.next() {
        if ch != '\\' {
            out.push(ch);
            continue;
        }
        match chars.next() {
            Some('n') => out.push('\n'),
            Some('r') => out.push('\r'),
            Some('t') => out.push('\t'),
            Some('0') => out.push('\0'),
            Some('\\') => out.push('\\'),
            Some(other) => {
                out.push('\\');
                out.push(other);
            }
            None => out.push('\\'),
        }
    }
    out
}

fn normalized_replacement(replacement: &str, options: &SearchOptions) -> String {
    if options.mode == SearchMode::Extended {
        translate_extended(replacement)
    } else {
        replacement.to_owned()
    }
}

fn compile_pattern(query: &str, options: &SearchOptions) -> Result<Regex, SearchError> {
    if query.is_empty() {
        return Err(SearchError::EmptyQuery);
    }
    let pattern = match options.mode {
        SearchMode::Literal => regex::escape(query),
        SearchMode::Extended => regex::escape(&translate_extended(query)),
        SearchMode::Regex => query.to_owned(),
    };
    RegexBuilder::new(&pattern)
        .case_insensitive(!options.match_case)
        .multi_line(true)
        .crlf(true)
        .build()
        .map_err(|err| SearchError::InvalidRegex(err.to_string()))
}

fn utf16_len(text: &str) -> usize {
    if text.is_ascii() {
        text.len()
    } else {
        text.encode_utf16().count()
    }
}

#[derive(Default)]
struct IncrementalLineCursor {
    line: usize,
    start: usize,
    scanned: usize,
    end: Option<usize>,
}

impl IncrementalLineCursor {
    fn locate(&mut self, text: &str, at: usize) -> (usize, usize, usize) {
        let bytes = text.as_bytes();
        if !self.end.is_some_and(|end| at <= end) {
            for i in memchr::memchr2_iter(b'\n', b'\r', &bytes[self.scanned..at]) {
                let i = self.scanned + i;
                if bytes[i] == b'\n' || bytes.get(i + 1) != Some(&b'\n') {
                    self.line += 1;
                    self.start = i + 1;
                    self.end = None;
                }
            }
        }
        self.scanned = at;
        let end = *self.end.get_or_insert_with(|| {
            self.start
                + memchr::memchr2(b'\r', b'\n', &bytes[self.start..])
                    .unwrap_or(bytes.len() - self.start)
        });
        (self.line, self.start, end)
    }

    fn match_from_range(&mut self, text: &str, start: usize, end: usize) -> TextMatch {
        let (line_idx, line_start, line_end) = self.locate(text, start);
        let column = utf16_len(&text[line_start..start]) + 1;
        TextMatch {
            range: MatchRange { start, end },
            line: line_idx + 1,
            column,
            matched_text: text[start..end].to_owned(),
            line_text: text[line_start..line_end].to_owned(),
            line_text_start_column: 1,
            end_position: None,
        }
    }
}

fn is_whole_word(text: &str, start: usize, end: usize) -> bool {
    let before = text[..start].chars().next_back();
    let after = text[end..].chars().next();
    !before.is_some_and(is_word_char) && !after.is_some_and(is_word_char)
}

fn is_word_char(ch: char) -> bool {
    ch == '_' || ch.is_alphanumeric()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn substitution_matches_editor_tokens_including_suffixes_and_missing_groups() {
        let options = SearchOptions {
            mode: SearchMode::Regex,
            ..Default::default()
        };
        let query = r"(?<word>a)(b)?";
        for template in ["$<missing>", "$3", "$10", "$word", "${word}"] {
            assert!(
                apply_replace_all("a", query, template, &options)
                    .unwrap()
                    .has_ambiguous_group
            );
        }
        for template in ["$1_ms", "$<word>", "$2", "$$word", "$$<missing>", "$&"] {
            assert!(
                !apply_replace_all("a", query, template, &options)
                    .unwrap()
                    .has_ambiguous_group
            );
        }
        for (replacement, expected) in [
            ("$1_ms:$1ms:$<word>:$&:$$", "a_ms:ams:a:a:$"),
            (
                "$0|$00|$01|$10|$12|$99|$100|$$1|$$&|$<missing>|$2|$<>",
                "$0|$00|a|a0|a2|$99|a00|$1|$&|||",
            ),
            ("$1$1$1$2", "aaa"),
        ] {
            let result = apply_replace_all("a", query, replacement, &options).unwrap();
            assert_eq!(result.text, expected);
            assert_eq!(
                replacement_for_match("a", query, replacement, &options).unwrap(),
                expected
            );
        }
        assert_eq!(
            apply_replace_all("a", "(a)", "$<word>-$<>", &options)
                .unwrap()
                .text,
            "$<word>-$<>"
        );
        assert_eq!(
            apply_replace_all("xa!", query, "$`:$&:$'", &options)
                .unwrap()
                .text,
            "xx:a:!!"
        );
        let matcher = SearchMatcher::new(query, &options).unwrap();
        assert!(
            bounded_replace_with_matcher("a long suffix", "$'$'$'", &options, &matcher, 30, 10)
                .is_none()
        );
    }

    #[test]
    fn literal_search_is_case_insensitive_by_default() {
        let options = SearchOptions::default();
        let hits = find_all("Alpha alpha ALPHA", "alpha", &options).unwrap();
        assert_eq!(hits.len(), 3);
        assert_eq!(hits[0].matched_text, "Alpha");
    }

    #[test]
    fn whole_word_filters_embedded_matches() {
        let options = SearchOptions {
            whole_word: true,
            ..Default::default()
        };
        let hits = find_all("cat scatter cat_ cat", "cat", &options).unwrap();
        assert_eq!(hits.len(), 2);
    }

    #[test]
    fn search_reports_line_column_and_line_text() {
        let options = SearchOptions {
            match_case: true,
            ..Default::default()
        };
        let hits = find_all("one\ntwo target\nthree", "target", &options).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].line, 2);
        assert_eq!(hits[0].column, 5);
        assert_eq!(hits[0].line_text, "two target");
    }

    #[test]
    fn search_and_replace_locations_follow_editor_newlines_and_utf16_columns() {
        let text = "first\r甲😀 target\r\nlast target\n";
        let options = SearchOptions::default();
        let hits = find_all(text, "target", &options).unwrap();
        assert_eq!((hits[0].line, hits[0].column), (2, 5));
        assert_eq!(hits[0].line_text, "甲😀 target");
        assert_eq!((hits[1].line, hits[1].column), (3, 6));
        let replacement = apply_replace_all(text, "target", "found", &options).unwrap();
        assert_eq!(replacement.matches, hits);
        assert_eq!(replacement.text, "first\r甲😀 found\r\nlast found\n");
    }

    #[test]
    fn bounded_and_regular_search_report_the_same_utf16_locations() {
        let text = "😀 target\rnext\r\n😀 target";
        let matcher = SearchMatcher::new("target", &SearchOptions::default()).unwrap();
        let expected = matcher.find_all(text);
        let mut bounded = Vec::new();
        matcher.visit_bounded_matches(text, |hit| {
            bounded.push(hit);
            true
        });
        assert_eq!(expected, bounded);
        assert_eq!((expected[0].line, expected[0].column), (1, 4));
        assert_eq!((expected[1].line, expected[1].column), (3, 4));
    }

    #[test]
    fn bounded_search_handles_newline_matches_and_multiline_spans() {
        let text = "first\rtarget\r\nnext\nend";
        for query in ["\r", "\r\n", "\n", "target\r\nnext", "(?s)target.*end"] {
            let matcher = SearchMatcher::new(
                query,
                &SearchOptions {
                    mode: SearchMode::Regex,
                    ..Default::default()
                },
            )
            .unwrap();
            let expected = matcher.find_all(text);
            assert!(!expected.is_empty(), "query {query:?}");
            let mut bounded = Vec::new();
            matcher.visit_bounded_matches(text, |hit| {
                bounded.push(hit);
                true
            });
            assert_eq!(bounded, expected, "query {query:?}");
        }

        // A newline begins just outside the trimmed preview, including the LF in CRLF.
        let long_line = format!("{}\r\nend", "😀".repeat(3000));
        for query in ["\r", "\n", "\r\n"] {
            let matcher = SearchMatcher::new(query, &SearchOptions::default()).unwrap();
            let mut count = 0;
            matcher.visit_bounded_matches(&long_line, |hit| {
                count += 1;
                assert_eq!(hit.line, 1);
                assert!(hit.column >= 6001);
                assert!(hit.line_text.len() <= 4096);
                assert!(!hit.line_text.contains(['\r', '\n']));
                true
            });
            assert_eq!(count, 1);
        }
    }

    #[test]
    fn extended_mode_translates_escape_sequences() {
        let options = SearchOptions {
            mode: SearchMode::Extended,
            ..Default::default()
        };
        let hits = find_all("a\nb\n", "\\n", &options).unwrap();
        assert_eq!(hits.len(), 2);
    }

    #[test]
    fn matcher_can_be_reused_across_multiple_documents() {
        let options = SearchOptions {
            whole_word: true,
            ..Default::default()
        };
        let matcher = SearchMatcher::new("otterdive", &options).unwrap();

        let first = matcher.find_all("OtterDive is open");
        let second_text = "otterdivedamus otterdive";
        let second = matcher.find_all(second_text);
        let empty = matcher.find_all("another editor");

        assert_eq!(first.len(), 1);
        assert_eq!(second.len(), 1);
        assert_eq!(
            second[0].column,
            second_text.rfind("otterdive").unwrap() + 1
        );
        assert!(empty.is_empty());
    }

    #[test]
    fn matcher_rejects_invalid_regex_when_created() {
        let options = SearchOptions {
            mode: SearchMode::Regex,
            ..Default::default()
        };

        assert!(matches!(
            SearchMatcher::new("(", &options),
            Err(SearchError::InvalidRegex(_))
        ));
    }

    #[test]
    fn regex_replacement_supports_captures() {
        let options = SearchOptions {
            mode: SearchMode::Regex,
            match_case: true,
            ..Default::default()
        };
        let out = apply_replace_all("name=otterdive", r"name=(\w+)", "app=$1", &options).unwrap();
        assert_eq!(out.text, "app=otterdive");
        assert_eq!(out.count, 1);
    }

    #[test]
    fn extended_replacement_translates_escape_sequences() {
        let options = SearchOptions {
            mode: SearchMode::Extended,
            match_case: true,
            ..Default::default()
        };
        let out = apply_replace_all("alpha,beta", ",", "\\r\\n", &options).unwrap();
        assert_eq!(out.text, "alpha\r\nbeta");
    }

    #[test]
    fn current_match_replacement_uses_regex_captures() {
        let options = SearchOptions {
            mode: SearchMode::Regex,
            match_case: true,
            ..Default::default()
        };
        let replacement =
            replacement_for_match("name=otterdive", r"name=(\w+)", "app=$1", &options).unwrap();
        assert_eq!(replacement, "app=otterdive");
    }
}

/// Count logical CR, LF and CRLF terminators. Dense CRLF logs otherwise pay
/// for an iterator round trip for every individual byte of every terminator.
pub fn count_line_breaks(bytes: &[u8]) -> usize {
    // Set the high bit of each matching byte. Masking the high bits before
    // addition prevents carries between lanes.
    fn equal_bytes(word: u64, target: u8) -> u64 {
        const LOW: u64 = 0x7f7f_7f7f_7f7f_7f7f;
        let different = word ^ u64::from_le_bytes([target; 8]);
        !(((different & LOW) + LOW) | different | LOW)
    }
    let mut count = 0;
    let mut preceding_cr = 0;
    let mut words = bytes.chunks_exact(8);
    for chunk in &mut words {
        let word = u64::from_le_bytes(chunk.try_into().unwrap());
        let cr = equal_bytes(word, b'\r');
        let lf = equal_bytes(word, b'\n');
        count += (cr | (lf & !((cr << 8) | preceding_cr))).count_ones() as usize;
        preceding_cr = cr >> 56;
    }
    for &byte in words.remainder() {
        count += usize::from(byte == b'\r' || (byte == b'\n' && preceding_cr == 0));
        preceding_cr = u64::from(byte == b'\r');
    }
    count
}
