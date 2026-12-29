//! A line without a terminator can exceed the working set. Carry the regex
//! automaton state across buffers; the reverse automaton recovers the leftmost
//! start once the forward automaton has resolved a potentially greedy end.
use crate::{
    EncodingKind, MatchRange, SearchOptions, TextMatch,
    analyse::CancellationToken,
    fs::{DirectorySearchReport, FileHit, MAX_DIRECTORY_MATCHES},
    parallel::read_at,
};
use regex_automata::{
    Anchored, Input,
    dfa::{Automaton, dense, regex::Regex},
    util::syntax,
};
use std::{fs::File, io, path::Path};

const WINDOW: usize = 256 * 1024;

struct Window<'a> {
    file: &'a File,
    cancel: &'a CancellationToken,
    size: usize,
    offset: usize,
    bytes: Vec<u8>,
}
impl<'a> Window<'a> {
    fn new(file: &'a File, size: usize, cancel: &'a CancellationToken) -> Self {
        Self {
            file,
            cancel,
            size,
            offset: 0,
            bytes: Vec::new(),
        }
    }
    fn at(&mut self, pos: usize) -> io::Result<&[u8]> {
        if pos >= self.size {
            return Ok(&[]);
        }
        if pos < self.offset || pos - self.offset >= self.bytes.len() {
            if self.cancel.is_cancelled() {
                return Err(io::Error::new(io::ErrorKind::Interrupted, "任务已取消"));
            }
            self.offset = pos / WINDOW * WINDOW;
            self.bytes.resize(WINDOW.min(self.size - self.offset), 0);
            read_at(self.file, self.offset as u64, &mut self.bytes)?;
        }
        Ok(&self.bytes[pos - self.offset..])
    }
    fn byte(&mut self, pos: usize) -> io::Result<u8> {
        Ok(self.at(pos)?[0])
    }
    fn copy(&mut self, mut pos: usize, len: usize) -> io::Result<Vec<u8>> {
        let mut out = Vec::with_capacity(len);
        while out.len() < len {
            let slice = self.at(pos)?;
            if slice.is_empty() {
                break;
            }
            let n = slice.len().min(len - out.len());
            out.extend_from_slice(&slice[..n]);
            pos += n;
        }
        Ok(out)
    }

    // The header was validated by the caller. Verify the rest of the source
    // before the first emission, even when the result cap occurs near its start.
    fn valid_utf8(&mut self, mut pos: usize) -> io::Result<bool> {
        let mut carry = Vec::with_capacity(WINDOW + 4);
        while pos < self.size {
            let bytes = self.at(pos)?;
            pos += bytes.len();
            if memchr::memchr(0, bytes).is_some() {
                return Err(io::Error::other(
                    "不支持将二进制文件作为文本打开；原文件未修改",
                ));
            }
            carry.extend_from_slice(bytes);
            match std::str::from_utf8(&carry) {
                Ok(_) => carry.clear(),
                Err(e) if e.error_len().is_none() => {
                    let start = e.valid_up_to();
                    carry.copy_within(start.., 0);
                    carry.truncate(carry.len() - start);
                }
                Err(_) => return Ok(false),
            }
        }
        Ok(carry.is_empty())
    }
}

fn next_range(
    regex: &Regex,
    window: &mut Window<'_>,
    from: usize,
) -> io::Result<Option<(usize, usize)>> {
    let forward = regex.forward();
    let mut state = forward
        .start_state_forward(&Input::new(b""))
        .map_err(io::Error::other)?;
    let mut pos = from;
    let mut end = None;
    'scan: while pos < window.size {
        for &byte in window.at(pos)? {
            state = forward.next_state(state, byte);
            if forward.is_match_state(state) {
                end = Some(pos);
            }
            if forward.is_dead_state(state) {
                break 'scan;
            }
            pos += 1;
        }
    }
    if pos == window.size && forward.is_match_state(forward.next_eoi_state(state)) {
        end = Some(pos);
    }
    let Some(end) = end else { return Ok(None) };
    let reverse = regex.reverse();
    let mut state = reverse
        .start_state_reverse(&Input::new(b"").anchored(Anchored::Yes))
        .map_err(io::Error::other)?;
    let mut start = None;
    pos = end;
    'scan: while pos > from {
        window.at(pos - 1)?;
        let lower = from.max(window.offset);
        for &byte in window.bytes[lower - window.offset..pos - window.offset]
            .iter()
            .rev()
        {
            state = reverse.next_state(state, byte);
            if reverse.is_match_state(state) {
                start = Some(pos);
            }
            if reverse.is_dead_state(state) {
                break 'scan;
            }
            pos -= 1;
        }
    }
    if pos == from && reverse.is_match_state(reverse.next_eoi_state(state)) {
        start = Some(pos);
    }
    start
        .map(|s| Some((s, end)))
        .ok_or_else(|| io::Error::other("文件内容已变化"))
}

// Validated UTF-8 has one UTF-16 unit per leading byte, plus one extra
// unit for a four-byte scalar. This also works across raw window boundaries.
fn units(bytes: &[u8]) -> usize {
    if bytes.is_ascii() {
        bytes.len()
    } else {
        bytes
            .iter()
            .map(|&b| usize::from(b & 0xc0 != 0x80) + usize::from(b >= 0xf0))
            .sum()
    }
}

struct Position {
    offset: usize,
    line: usize,
    column: usize,
    line_start: usize,
    after_cr: bool,
}
impl Position {
    fn advance(&mut self, window: &mut Window<'_>, to: usize) -> io::Result<()> {
        while self.offset < to {
            let slice = window.at(self.offset)?;
            let bytes = &slice[..slice.len().min(to - self.offset)];
            if let Some(last) = memchr::memrchr2(b'\n', b'\r', bytes) {
                self.line += crate::search::count_line_breaks(bytes)
                    - usize::from(self.after_cr && bytes[0] == b'\n');
                self.line_start = self.offset + last + 1;
                self.column = 1 + units(&bytes[last + 1..]);
            } else {
                self.column += units(bytes);
            }
            self.after_cr = bytes.last() == Some(&b'\r');
            self.offset += bytes.len();
        }
        Ok(())
    }
}

fn prefix(mut bytes: Vec<u8>) -> io::Result<String> {
    if let Err(error) = std::str::from_utf8(&bytes) {
        if error.error_len().is_some() {
            return Err(io::Error::other("文件内容已变化"));
        }
        bytes.truncate(error.valid_up_to());
    }
    String::from_utf8(bytes).map_err(io::Error::other)
}

fn word_at(window: &mut Window<'_>, pos: usize) -> io::Result<bool> {
    Ok(prefix(window.copy(pos, 4)?)?
        .chars()
        .next()
        .is_some_and(|ch| ch == '_' || ch.is_alphanumeric()))
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn search(
    file: &File,
    path: &Path,
    bom: u64,
    size: u64,
    encoding: EncodingKind,
    query: &str,
    options: &SearchOptions,
    cancel: &CancellationToken,
    emit: &mut impl FnMut(DirectorySearchReport) -> bool,
) -> io::Result<Option<bool>> {
    let Ok(regex) = Regex::builder()
        .syntax(
            syntax::Config::new()
                .case_insensitive(!options.match_case)
                .crlf(true)
                .multi_line(true),
        )
        .dense(
            dense::Config::new()
                .dfa_size_limit(Some(4 * 1024 * 1024))
                .determinize_size_limit(Some(4 * 1024 * 1024)),
        )
        .build(query)
    else {
        // Very complex expressions may require the regex crate's NFA engine.
        return Ok(None);
    };
    let bom = bom as usize;
    let size = size as usize;
    let mut scan = Window::new(file, size, cancel);
    if !scan.valid_utf8(bom)? {
        return Ok(None);
    }
    let mut data = Window::new(file, size, cancel);
    let mut position = Position {
        offset: bom,
        line: 1,
        column: 1,
        line_start: bom,
        after_cr: false,
    };
    let mut from = bom;
    let mut total = 0;
    let mut batch = Vec::new();
    let mut truncated = false;
    let mut send = |matches| {
        emit(DirectorySearchReport {
            hits: vec![FileHit {
                path: path.into(),
                encoding,
                matches,
            }],
            ..Default::default()
        })
    };
    while from < size && !cancel.is_cancelled() {
        let Some((start, end)) = next_range(&regex, &mut scan, from)? else {
            break;
        };
        from = end;
        if start == end {
            from += 1;
            while from < size && data.byte(from)? & 0xc0 == 0x80 {
                from += 1;
            }
            continue;
        }
        if options.whole_word {
            if start > bom {
                let mut prev = start - 1;
                while prev > bom && data.byte(prev)? & 0xc0 == 0x80 {
                    prev -= 1;
                }
                if word_at(&mut data, prev)? {
                    continue;
                }
            }
            if end < size && word_at(&mut data, end)? {
                continue;
            }
        }
        if total == MAX_DIRECTORY_MATCHES {
            truncated = true;
            break;
        }
        position.advance(&mut data, start)?;
        let (line, column) = (position.line, position.column);
        let mut preview = start.saturating_sub(1024).max(position.line_start);
        while preview < start && data.byte(preview)? & 0xc0 == 0x80 {
            preview += 1;
        }
        let mut bytes = data.copy(preview, 4096)?;
        if let Some(end) = memchr::memchr2(b'\n', b'\r', &bytes) {
            bytes.truncate(end);
        }
        let prefix_bytes = bytes
            .get(..start - preview)
            .ok_or_else(|| io::Error::other("文件内容已变化"))?;
        let line_text_start_column = column
            .checked_sub(units(prefix_bytes))
            .ok_or_else(|| io::Error::other("文件内容已变化"))?;
        let line_text = prefix(bytes)?;
        let matched_text = prefix(data.copy(start, (end - start).min(2048))?)?;
        position.advance(&mut data, end)?;
        let end_position =
            (matched_text.len() < end - start).then_some((position.line, position.column));
        batch.push(TextMatch {
            range: MatchRange {
                start: start - bom,
                end: end - bom,
            },
            line,
            column,
            matched_text,
            line_text,
            line_text_start_column,
            end_position,
        });
        total += 1;
        if batch.len() == 128 && !send(std::mem::take(&mut batch)) {
            return Ok(Some(false));
        }
    }
    if !batch.is_empty() {
        send(batch);
    }
    Ok(Some(truncated))
}
