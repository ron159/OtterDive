use crate::document::EncodingKind;
use crate::search::{
    ReplaceOutcome, SearchError, SearchMatcher, SearchOptions, TextMatch,
    bounded_replace_with_matcher,
};
use encoding_rs::{BIG5, GBK, SHIFT_JIS, UTF_8, WINDOWS_1252};
use std::fs;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::time::Instant;
use walkdir::{DirEntry, WalkDir};

#[derive(Debug, Clone)]
pub struct DecodedText {
    pub had_errors: bool,
    pub text: String,
    pub encoding: EncodingKind,
}

#[derive(Debug, Clone)]
pub struct FileHit {
    pub path: PathBuf,
    pub matches: Vec<TextMatch>,
    pub encoding: EncodingKind,
}

#[derive(Debug, Clone)]
pub struct FileReplacePreview {
    pub original_bytes: Vec<u8>,
    pub original_text: String,
    pub path: PathBuf,
    pub outcome: ReplaceOutcome,
    pub encoding: EncodingKind,
}

#[derive(Debug, Default, Clone)]
pub struct DirectorySearchReport {
    pub truncated: bool,
    pub hits: Vec<FileHit>,
    pub skipped: Vec<String>,
    pub files_scanned: usize,
    pub elapsed_ms: u64,
}

/// Upper bound shared by full-file search and Analyse input loading.
pub const MAX_FULL_TEXT_BYTES: u64 = 2 * 1024 * 1024 * 1024;

/// Reuse the file buffer for ordinary UTF-8 instead of copying the entire file.
/// BOMs and legacy encodings keep the same decoding behavior as `decode_bytes`.
pub fn decode_owned_bytes(bytes: Vec<u8>) -> DecodedText {
    if bytes.starts_with(&[0xEF, 0xBB, 0xBF])
        || bytes.starts_with(&[0xFF, 0xFE])
        || bytes.starts_with(&[0xFE, 0xFF])
    {
        return decode_bytes(&bytes);
    }
    match String::from_utf8(bytes) {
        Ok(text) => DecodedText {
            text,
            encoding: EncodingKind::Utf8,
            had_errors: false,
        },
        Err(error) => decode_bytes(error.as_bytes()),
    }
}

pub fn decode_owned_bytes_with_encoding(bytes: Vec<u8>, encoding: EncodingKind) -> DecodedText {
    if matches!(encoding, EncodingKind::Utf8 | EncodingKind::Utf8Bom)
        && !bytes.starts_with(&[0xEF, 0xBB, 0xBF])
    {
        match String::from_utf8(bytes) {
            Ok(text) => DecodedText {
                text,
                encoding,
                had_errors: false,
            },
            Err(error) => decode_bytes_with_encoding(error.as_bytes(), encoding),
        }
    } else {
        decode_bytes_with_encoding(&bytes, encoding)
    }
}

pub fn decode_bytes(bytes: &[u8]) -> DecodedText {
    let encoding = if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        EncodingKind::Utf8Bom
    } else if bytes.starts_with(&[0xFF, 0xFE]) {
        EncodingKind::Utf16Le
    } else if bytes.starts_with(&[0xFE, 0xFF]) {
        EncodingKind::Utf16Be
    } else if std::str::from_utf8(bytes).is_ok() {
        EncodingKind::Utf8
    } else {
        EncodingKind::Gbk
    };
    decode_bytes_with_encoding(bytes, encoding)
}

pub fn decode_bytes_with_encoding(bytes: &[u8], encoding: EncodingKind) -> DecodedText {
    let (text, had_errors) = match encoding {
        EncodingKind::Utf16Le | EncodingKind::Utf16Be => {
            let little_endian = encoding == EncodingKind::Utf16Le;
            let bom: &[u8] = if little_endian {
                &[0xFF, 0xFE]
            } else {
                &[0xFE, 0xFF]
            };
            decode_utf16(bytes.strip_prefix(bom).unwrap_or(bytes), little_endian)
        }
        _ => {
            let bytes = if matches!(encoding, EncodingKind::Utf8 | EncodingKind::Utf8Bom) {
                bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(bytes)
            } else {
                bytes
            };
            // Explicit selection must not be silently overridden by another BOM.
            let (text, errors) = codec(encoding).decode_without_bom_handling(bytes);
            (text.into_owned(), errors)
        }
    };
    DecodedText {
        text,
        encoding,
        had_errors,
    }
}

fn codec(encoding: EncodingKind) -> &'static encoding_rs::Encoding {
    match encoding {
        EncodingKind::Gbk => GBK,
        EncodingKind::Big5 => BIG5,
        EncodingKind::ShiftJis => SHIFT_JIS,
        EncodingKind::Windows1252 => WINDOWS_1252,
        _ => UTF_8,
    }
}

/// Refuse legacy-encoding substitutions rather than silently writing HTML entities.
pub fn encode_text(text: &str, encoding: EncodingKind) -> io::Result<Vec<u8>> {
    let bytes = match encoding {
        EncodingKind::Utf8 => text.as_bytes().to_vec(),
        EncodingKind::Utf8Bom => {
            let mut out = vec![0xEF, 0xBB, 0xBF];
            out.extend_from_slice(text.as_bytes());
            out
        }
        EncodingKind::Utf16Le | EncodingKind::Utf16Be => {
            let little_endian = encoding == EncodingKind::Utf16Le;
            let mut out = if little_endian {
                vec![0xFF, 0xFE]
            } else {
                vec![0xFE, 0xFF]
            };
            for unit in text.encode_utf16() {
                out.extend_from_slice(&if little_endian {
                    unit.to_le_bytes()
                } else {
                    unit.to_be_bytes()
                });
            }
            out
        }
        _ => {
            let (bytes, _, had_errors) = codec(encoding).encode(text);
            if had_errors {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    format!(
                        "内容包含 {} 无法表示的字符；请选择 UTF-8 后保存，原文件未修改",
                        encoding.label()
                    ),
                ));
            }
            bytes.into_owned()
        }
    };
    Ok(bytes)
}

pub fn search_directory(
    root: impl AsRef<Path>,
    query: &str,
    options: &SearchOptions,
) -> Result<DirectorySearchReport, SearchError> {
    let mut report = DirectorySearchReport::default();
    let summary = search_directory_stream(
        root,
        query,
        options,
        &crate::analyse::CancellationToken::new(),
        MAX_DIRECTORY_MATCHES,
        |batch| {
            report.skipped.extend(batch.skipped);
            for hit in batch.hits {
                if let Some(last) = report.hits.last_mut().filter(|last| last.path == hit.path) {
                    last.matches.extend(hit.matches);
                } else {
                    report.hits.push(hit);
                }
            }
            true
        },
    )?;
    report.files_scanned = summary.files_scanned;
    report.elapsed_ms = summary.elapsed_ms;
    report.truncated = summary.truncated;
    Ok(report)
}

pub const MAX_DIRECTORY_MATCHES: usize = 100_000;
const MAX_DIRECTORY_PREVIEW_BYTES: usize = 32 * 1024 * 1024;

/// Batches contain only new hits/skips; counters are cumulative. Returning false stops delivery.
#[derive(Debug, Default)]
pub struct StreamSearchSummary {
    pub cancelled: bool,
    pub truncated: bool,
    pub files_scanned: usize,
    pub elapsed_ms: u64,
}

pub fn search_directory_stream(
    root: impl AsRef<Path>,
    query: &str,
    options: &SearchOptions,
    cancel: &crate::analyse::CancellationToken,
    max_results: usize,
    mut emit: impl FnMut(DirectorySearchReport) -> bool,
) -> Result<StreamSearchSummary, SearchError> {
    let started = Instant::now();
    let matcher = SearchMatcher::new(query, options)?;
    let file_glob = FileGlobMatcher::new(&options.file_glob);
    let includes = workspace_entry_filter(options.include_hidden, &options.skip_dirs);
    let mut walker = WalkDir::new(root);
    if !options.recursive {
        walker = walker.max_depth(1);
    }
    let mut summary = StreamSearchSummary::default();
    let max_results = max_results.min(MAX_DIRECTORY_MATCHES);
    let mut total = 0;
    let mut preview_bytes = 0;
    let entries = walker
        .into_iter()
        .filter_entry(|entry| {
            entry.depth() == 0
                || includes(
                    &entry.file_name().to_string_lossy(),
                    entry.file_type().is_dir(),
                )
        })
        .filter(|entry| {
            entry.as_ref().map_or(true, |e| {
                e.file_type().is_file() && file_glob.matches(e.path())
            })
        });
    // Small files can be read concurrently. Large files go through the ordered
    // consumer one at a time, using its block workers rather than nesting a pool
    // per file or allocating a full document on every directory worker.
    enum Output {
        Batch(DirectorySearchReport),
        Large(PathBuf),
    }
    let window = search_window(query, options);
    let mut consume = |mut batch: DirectorySearchReport| {
        if cancel.is_cancelled() {
            return false;
        }
        summary.files_scanned += batch.files_scanned;
        summary.truncated |= batch.truncated;
        for file in &mut batch.hits {
            let count = file
                .matches
                .iter()
                .take_while(|hit| {
                    let bytes = hit.line_text.len() + hit.matched_text.len();
                    if total >= max_results || bytes > MAX_DIRECTORY_PREVIEW_BYTES - preview_bytes {
                        summary.truncated = true;
                        return false;
                    }
                    total += 1;
                    preview_bytes += bytes;
                    true
                })
                .count();
            file.matches.truncate(count);
        }
        batch.hits.retain(|f| !f.matches.is_empty());
        batch.files_scanned = summary.files_scanned;
        batch.elapsed_ms = started.elapsed().as_millis() as u64;
        if !emit(batch) {
            cancel.cancel();
        }
        !cancel.is_cancelled() && !summary.truncated
    };
    if !cancel.is_cancelled() {
        crate::parallel::ordered(
            entries,
            crate::parallel::worker_count(),
            |entry, buffer, send| {
                if cancel.is_cancelled() {
                    return;
                }
                let entry = match entry {
                    Ok(entry) => entry,
                    Err(error) => {
                        send(Output::Batch(DirectorySearchReport {
                            skipped: vec![error.to_string()],
                            ..Default::default()
                        }));
                        return;
                    }
                };
                let path = entry.path();
                match entry.metadata() {
                    Ok(meta) if meta.len() > options.max_file_size => {
                        send(Output::Batch(skipped_file(path, "文件超过搜索大小限制")));
                    }
                    Ok(meta) if meta.len() >= STREAM_BLOCK as u64 => {
                        send(Output::Large(entry.into_path()));
                    }
                    Ok(_) => {
                        scan_directory_text(
                            path,
                            options.max_file_size.min(STREAM_BLOCK as u64),
                            cancel,
                            buffer,
                            &matcher,
                            |batch| send(Output::Batch(batch)),
                        );
                    }
                    Err(error) => {
                        send(Output::Batch(skipped_file(path, error)));
                    }
                }
            },
            |result| {
                let path = match result {
                    Output::Batch(batch) => return consume(batch),
                    Output::Large(path) => path,
                };
                if cancel.is_cancelled() {
                    return false;
                }
                if let Some(window) = window {
                    let mut first = true;
                    let mut keep = true;
                    let result = search_utf8_blocks(
                        &path,
                        None,
                        cancel,
                        &matcher,
                        window,
                        query,
                        options,
                        options.max_file_size,
                        &mut |mut batch| {
                            batch.files_scanned = usize::from(std::mem::take(&mut first));
                            keep = consume(batch);
                            keep
                        },
                    );
                    if !keep {
                        return false;
                    }
                    match result {
                        Ok(Some(truncated)) => {
                            return (!first && !truncated)
                                || consume(DirectorySearchReport {
                                    files_scanned: usize::from(first),
                                    truncated,
                                    ..Default::default()
                                });
                        }
                        Err(error) => {
                            let mut batch = skipped_file(&path, error);
                            batch.files_scanned = usize::from(first);
                            return consume(batch);
                        }
                        Ok(None) => {} // Legacy encoding or a pattern requiring a complete view.
                    }
                }
                scan_directory_text(
                    &path,
                    options.max_file_size,
                    cancel,
                    &mut Vec::new(),
                    &matcher,
                    &mut consume,
                )
            },
        );
    }
    summary.cancelled = cancel.is_cancelled();
    summary.elapsed_ms = started.elapsed().as_millis() as u64;
    Ok(summary)
}

fn skipped_file(path: &Path, error: impl std::fmt::Display) -> DirectorySearchReport {
    DirectorySearchReport {
        files_scanned: 1,
        skipped: vec![format!("{}: {error}", path.display())],
        ..Default::default()
    }
}

fn scan_directory_text(
    path: &Path,
    limit: u64,
    cancel: &crate::analyse::CancellationToken,
    buffer: &mut Vec<u8>,
    matcher: &SearchMatcher,
    mut send: impl FnMut(DirectorySearchReport) -> bool,
) -> bool {
    let mut batch = DirectorySearchReport {
        files_scanned: 1,
        ..Default::default()
    };
    match read_search_text(path, limit, cancel, buffer, matcher) {
        Err(error) => return !cancel.is_cancelled() && send(skipped_file(path, error)),
        Ok(Some(decoded)) => {
            let mut matches = Vec::new();
            let mut keep = true;
            matcher.visit_bounded_matches(&decoded.text, |hit| {
                if cancel.is_cancelled() {
                    return false;
                }
                matches.push(hit);
                if matches.len() < 128 {
                    return true;
                }
                batch.hits.push(FileHit {
                    path: path.into(),
                    encoding: decoded.encoding,
                    matches: std::mem::take(&mut matches),
                });
                keep = send(std::mem::take(&mut batch));
                keep
            });
            if !keep {
                return false;
            }
            if !matches.is_empty() {
                batch.hits.push(FileHit {
                    path: path.into(),
                    encoding: decoded.encoding,
                    matches,
                });
            }
        }
        Ok(None) => {}
    }
    !cancel.is_cancelled() && send(batch)
}

fn read_search_text(
    path: &Path,
    limit: u64,
    cancel: &crate::analyse::CancellationToken,
    bytes: &mut Vec<u8>,
    matcher: &SearchMatcher,
) -> io::Result<Option<DecodedText>> {
    let mut file = fs::File::open(path)?.take(limit.saturating_add(1));
    bytes.clear();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        if cancel.is_cancelled() {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "搜索已取消"));
        }
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        bytes.extend_from_slice(&buffer[..read]);
        if bytes.len() as u64 > limit {
            return Err(io::Error::other("文件超过搜索大小限制"));
        }
    }
    if is_probably_binary(bytes) {
        return Err(io::Error::other("跳过二进制文件"));
    }
    if matcher.definite_miss(bytes) {
        return Ok(None);
    }
    Ok(Some(decode_owned_bytes(std::mem::take(bytes))))
}

pub fn preview_directory_replace(
    root: impl AsRef<Path>,
    query: &str,
    replacement: &str,
    options: &SearchOptions,
) -> Result<(Vec<FileReplacePreview>, Vec<String>), SearchError> {
    let matcher = SearchMatcher::new(query, options)?;
    let file_glob = FileGlobMatcher::new(&options.file_glob);
    let includes = workspace_entry_filter(options.include_hidden, &options.skip_dirs);
    let mut walker = WalkDir::new(root);
    if !options.recursive {
        walker = walker.max_depth(1);
    }
    let mut previews = Vec::new();
    let mut skipped = Vec::new();
    let mut retained_bytes = 0usize;
    let mut retained_matches = 0usize;
    const LIMIT: usize = 64 * 1024 * 1024;
    enum Preview {
        File(FileReplacePreview, usize),
        Skip(String),
        Full(PathBuf),
        Empty,
    }
    let entries = walker
        .into_iter()
        .filter_entry(|entry| {
            entry.depth() == 0
                || includes(
                    &entry.file_name().to_string_lossy(),
                    entry.file_type().is_dir(),
                )
        })
        .filter(|entry| {
            entry.as_ref().map_or(true, |e| {
                e.file_type().is_file() && file_glob.matches(e.path())
            })
        });
    let limit = options.max_file_size.min(20 * 1024 * 1024);
    let prepare = |entry: Result<DirEntry, walkdir::Error>| -> Result<Preview, String> {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let error = |e: io::Error| format!("{}: {e}", path.display());
        let meta = entry.metadata().map_err(|e| error(e.into()))?;
        if meta.permissions().readonly() {
            return Err(format!("{}: read-only file", path.display()));
        }
        if meta.len() > limit {
            let size = if limit == 20 * 1024 * 1024 {
                "20 MiB".to_owned()
            } else {
                format!("{limit} 字节")
            };
            return Err(format!(
                "{}: 超过替换文件大小限制（{size}）",
                path.display()
            ));
        }
        let mut original_bytes = Vec::with_capacity(meta.len() as usize);
        fs::File::open(path)
            .and_then(|f| f.take(limit + 1).read_to_end(&mut original_bytes))
            .map_err(error)?;
        if original_bytes.len() as u64 > limit || is_probably_binary(&original_bytes) {
            return Err(format!(
                "{}: 文件大小或类型已变化，请重新预览",
                path.display()
            ));
        }
        if original_bytes.is_ascii() && matcher.definite_miss(&original_bytes) {
            return Ok(Preview::Empty);
        }
        let decoded = decode_bytes(&original_bytes);
        if decoded.had_errors {
            return Err(format!(
                "{}: 解码含有无效字符，请先选择正确编码",
                path.display()
            ));
        }
        if !matches!(decoded.encoding, EncodingKind::Utf8 | EncodingKind::Utf8Bom)
            && encode_text(&decoded.text, decoded.encoding).ok().as_deref()
                != Some(original_bytes.as_slice())
        {
            return Err(format!(
                "{}: 编码不能无损往返，请先转换为 UTF-8",
                path.display()
            ));
        }
        let available = LIMIT.saturating_sub(original_bytes.len() + decoded.text.len());
        let Some(outcome) = bounded_replace_with_matcher(
            &decoded.text,
            replacement,
            options,
            &matcher,
            available,
            100_000,
        ) else {
            return Ok(Preview::Full(path.into()));
        };
        if outcome.count == 0 {
            return Ok(Preview::Empty);
        }
        let size = original_bytes.len()
            + decoded.text.len()
            + outcome.text.len()
            + outcome.replacements.iter().map(String::len).sum::<usize>()
            + outcome
                .matches
                .iter()
                .map(|m| m.line_text.len() + m.matched_text.len())
                .sum::<usize>();
        Ok(Preview::File(
            FileReplacePreview {
                path: path.into(),
                original_bytes,
                original_text: decoded.text,
                encoding: decoded.encoding,
                outcome,
            },
            size,
        ))
    };
    crate::parallel::ordered(
        entries,
        crate::parallel::worker_count(),
        |entry, _, send| {
            send(prepare(entry).unwrap_or_else(Preview::Skip));
        },
        |result| {
            let path = match result {
                Preview::Empty => return true,
                Preview::Skip(message) => {
                    skipped.push(message);
                    return true;
                }
                Preview::File(file, size) => {
                    // The bounded replacement path charges both the replacement strings
                    // and their output copies before allocating the final output.
                    let working = file.original_bytes.len()
                        + file.original_text.len() * 2
                        + file
                            .outcome
                            .matches
                            .iter()
                            .map(|m| m.line_text.len() + m.matched_text.len())
                            .sum::<usize>()
                        + 2 * file
                            .outcome
                            .replacements
                            .iter()
                            .map(String::len)
                            .sum::<usize>();
                    if retained_bytes + working <= LIMIT
                        && retained_bytes + size <= LIMIT
                        && retained_matches + file.outcome.count <= 100_000
                    {
                        retained_bytes += size;
                        retained_matches += file.outcome.count;
                        previews.push(file);
                        return true;
                    }
                    file.path
                }
                Preview::Full(path) => path,
            };
            skipped.push(format!(
                "替换预览达到 64 MB 或 100000 项限制，从 {} 起未继续扫描，请缩小范围后重试",
                path.display()
            ));
            false
        },
    );
    Ok((previews, skipped))
}

#[derive(Debug, Clone)]
pub struct ReplaceSelection {
    pub file_id: usize,
    pub match_ids: Vec<usize>,
}

#[derive(Debug)]
pub struct ReplacedFile {
    pub path: PathBuf,
    pub original_bytes: Vec<u8>,
    pub replaced_bytes: Vec<u8>,
    pub count: usize,
}

#[derive(Debug, Default)]
pub struct ReplaceBatch {
    pub files: Vec<ReplacedFile>,
    pub failures: Vec<(PathBuf, String)>,
}

/// Apply only selected matches from an owned preview, never search a second time.
pub fn apply_selected_directory_replace(
    previews: &[FileReplacePreview],
    selections: &[ReplaceSelection],
) -> io::Result<ReplaceBatch> {
    let mut selected =
        std::collections::BTreeMap::<usize, std::collections::BTreeSet<usize>>::new();
    for selection in selections {
        let preview = previews
            .get(selection.file_id)
            .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "替换文件编号无效"))?;
        for id in &selection.match_ids {
            if *id >= preview.outcome.matches.len() {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "替换匹配编号无效",
                ));
            }
            selected.entry(selection.file_id).or_default().insert(*id);
        }
    }
    let mut batch = ReplaceBatch::default();
    for (file_id, matches) in selected {
        let preview = &previews[file_id];
        let result = (|| {
            let mut text = String::new();
            let mut last = 0;
            for id in &matches {
                let mat = &preview.outcome.matches[*id];
                text.push_str(&preview.original_text[last..mat.range.start]);
                text.push_str(&preview.outcome.replacements[*id]);
                last = mat.range.end;
            }
            text.push_str(&preview.original_text[last..]);
            let replaced_bytes = encode_text(&text, preview.encoding)?;
            replace_bytes_if_unchanged(&preview.path, &preview.original_bytes, &replaced_bytes)?;
            Ok::<_, io::Error>(ReplacedFile {
                path: preview.path.clone(),
                original_bytes: preview.original_bytes.clone(),
                replaced_bytes,
                count: matches.len(),
            })
        })();
        match result {
            Ok(file) => batch.files.push(file),
            Err(error) => batch
                .failures
                .push((preview.path.clone(), error.to_string())),
        }
    }
    Ok(batch)
}

/// Restore successful files only; conflicted files remain available for another undo attempt.
pub fn undo_directory_replace(batch: &mut ReplaceBatch) -> (usize, Vec<(PathBuf, String)>) {
    let mut restored = 0;
    let mut failures = Vec::new();
    batch.files.retain(|file| {
        match replace_bytes_if_unchanged(&file.path, &file.replaced_bytes, &file.original_bytes) {
            Ok(()) => {
                restored += 1;
                false
            }
            Err(error) => {
                failures.push((file.path.clone(), error.to_string()));
                true
            }
        }
    });
    (restored, failures)
}

fn replace_bytes_if_unchanged(path: &Path, expected: &[u8], bytes: &[u8]) -> io::Result<()> {
    if fs::read(path)? != expected {
        return Err(io::Error::other(
            "文件已被外部修改，未执行写入；请重新预览或处理差异",
        ));
    }
    replace_file_atomically(path, bytes)
}

pub fn apply_directory_replace(previews: &[FileReplacePreview]) -> io::Result<usize> {
    let selections = previews
        .iter()
        .enumerate()
        .map(|(file_id, preview)| ReplaceSelection {
            file_id,
            match_ids: (0..preview.outcome.count).collect(),
        })
        .collect::<Vec<_>>();
    let batch = apply_selected_directory_replace(previews, &selections)?;
    if !batch.failures.is_empty() {
        return Err(io::Error::other(format!(
            "部分替换未完成：{}",
            batch
                .failures
                .iter()
                .map(|(path, error)| format!("{}: {error}", path.display()))
                .collect::<Vec<_>>()
                .join("；")
        )));
    }
    Ok(batch.files.iter().map(|file| file.count).sum())
}

pub fn write_text_atomically(path: &Path, text: &str, encoding: EncodingKind) -> io::Result<()> {
    let bytes = encode_text(text, encoding)?;
    replace_file_atomically(path, &bytes)
}

pub fn read_text(path: impl AsRef<Path>) -> io::Result<DecodedText> {
    let bytes = fs::read(path)?;
    if is_probably_binary(&bytes) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "binary file skipped",
        ));
    }
    Ok(decode_owned_bytes(bytes))
}

pub(crate) fn has_binary_signature(bytes: &[u8]) -> bool {
    // ZIP archives can otherwise be mistaken for text, including empty archives.
    [b"PK\x03\x04".as_slice(), b"PK\x05\x06", b"PK\x07\x08"]
        .iter()
        .any(|signature| bytes.starts_with(signature))
}

pub(crate) fn is_probably_binary(bytes: &[u8]) -> bool {
    if has_binary_signature(bytes) {
        return true;
    }
    if bytes.is_empty() || bytes.starts_with(&[0xFF, 0xFE]) || bytes.starts_with(&[0xFE, 0xFF]) {
        return false;
    }
    let sample = &bytes[..bytes.len().min(8192)];
    if memchr::memchr(0, sample).is_some() {
        return true;
    }
    let control_count = sample
        .iter()
        .filter(|byte| byte.is_ascii_control() && !matches!(byte, b'\t' | b'\n' | b'\r' | 0x0C))
        .count();
    control_count * 100 > sample.len() * 30
}

fn decode_utf16(bytes: &[u8], little_endian: bool) -> (String, bool) {
    let units = bytes.chunks_exact(2).map(|chunk| {
        if little_endian {
            u16::from_le_bytes([chunk[0], chunk[1]])
        } else {
            u16::from_be_bytes([chunk[0], chunk[1]])
        }
    });
    let mut had_errors = bytes.len() % 2 != 0;
    let mut text: String = char::decode_utf16(units)
        .map(|unit| {
            unit.unwrap_or_else(|_| {
                had_errors = true;
                char::REPLACEMENT_CHARACTER
            })
        })
        .collect();
    if bytes.len() % 2 != 0 {
        text.push(char::REPLACEMENT_CHARACTER);
    }
    (text, had_errors)
}

pub(crate) fn replace_file_atomically(path: &Path, bytes: &[u8]) -> io::Result<()> {
    // Opening follows symbolic links, so saving must update the same target.
    // Rename the target itself instead of replacing the user's link with a regular file.
    let resolved = fs::canonicalize(path)?;
    let path = resolved.as_path();
    let metadata = fs::metadata(path)?;
    if !metadata.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "保存目标必须是普通文件，不能覆盖目录或设备",
        ));
    }
    if metadata.permissions().readonly() {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "read-only file",
        ));
    }

    let parent = path
        .parent()
        .ok_or_else(|| io::Error::other("保存目标没有父目录"))?;
    let mut temp = tempfile::NamedTempFile::new_in(parent)?;
    temp.write_all(bytes)?;
    temp.as_file().set_permissions(metadata.permissions())?;
    #[cfg(target_os = "macos")]
    {
        use std::os::fd::AsRawFd;
        let source = fs::File::open(path)?;
        // Both descriptors remain open for the call. Copy Finder tags and ACLs
        // without replacing the new contents or restoring the old modification time.
        let result = unsafe {
            libc::fcopyfile(
                source.as_raw_fd(),
                temp.as_raw_fd(),
                std::ptr::null_mut(),
                libc::COPYFILE_XATTR | libc::COPYFILE_ACL,
            )
        };
        if result != 0 {
            return Err(io::Error::last_os_error());
        }
    }
    temp.as_file().sync_all()?;
    #[cfg(not(windows))]
    temp.persist(path)?;
    #[cfg(windows)]
    {
        // keep clears FILE_ATTRIBUTE_TEMPORARY. std::fs::rename can fall back
        // to FileRenameInfoEx when MoveFileExW fails with an open reader.
        let temporary_path = temp.into_temp_path().keep()?;
        if let Err(error) = fs::rename(&temporary_path, path) {
            let _ = fs::remove_file(temporary_path);
            return Err(error);
        }
    }
    Ok(())
}

/// The selected root is always visited. Apply these search settings to descendants.
pub fn workspace_entry_filter(
    include_hidden: bool,
    skip_dirs: &str,
) -> impl Fn(&str, bool) -> bool + use<> {
    let directories = parse_list(skip_dirs);
    move |name, is_dir| {
        (include_hidden || !name.starts_with('.'))
            && !(is_dir && directories.iter().any(|dir| dir.eq_ignore_ascii_case(name)))
    }
}

fn parse_list(input: &str) -> Vec<String> {
    input
        .split([';', ',', ' '])
        .map(str::trim)
        .filter(|item| !item.is_empty())
        .map(ToOwned::to_owned)
        .collect()
}

enum FileGlobPattern {
    Wildcard(String),
    NameOrExtension(String),
}

struct FileGlobMatcher {
    match_all: bool,
    patterns: Vec<FileGlobPattern>,
}

impl FileGlobMatcher {
    fn new(glob: &str) -> Self {
        let raw_patterns = parse_list(glob);
        let match_all = raw_patterns.is_empty()
            || raw_patterns
                .iter()
                .any(|pattern| pattern == "*.*" || pattern == "*");
        let patterns = if match_all {
            Vec::new()
        } else {
            raw_patterns
                .into_iter()
                .map(|pattern| pattern.to_ascii_lowercase())
                .map(|pattern| {
                    if pattern.contains(['*', '?']) {
                        FileGlobPattern::Wildcard(pattern)
                    } else {
                        FileGlobPattern::NameOrExtension(pattern)
                    }
                })
                .collect()
        };
        Self {
            match_all,
            patterns,
        }
    }

    fn matches(&self, path: &Path) -> bool {
        if self.match_all {
            return true;
        }
        let file_name = path
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase();
        let extension = path
            .extension()
            .and_then(|ext| ext.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase();

        self.patterns.iter().any(|pattern| match pattern {
            FileGlobPattern::Wildcard(pattern) => wildcard_matches(pattern, &file_name),
            FileGlobPattern::NameOrExtension(expected) => {
                file_name == *expected || extension == expected.trim_start_matches('.')
            }
        })
    }
}

fn wildcard_matches(pattern: &str, name: &str) -> bool {
    let pattern = pattern.chars().collect::<Vec<_>>();
    let name = name.chars().collect::<Vec<_>>();
    let (mut pattern_index, mut name_index) = (0, 0);
    let mut star = None;
    let mut retry_name = 0;
    while name_index < name.len() {
        match pattern.get(pattern_index) {
            Some('*') => {
                star = Some(pattern_index);
                pattern_index += 1;
                retry_name = name_index;
            }
            Some(character) if *character == '?' || *character == name[name_index] => {
                pattern_index += 1;
                name_index += 1;
            }
            _ => match star {
                Some(star_index) => {
                    retry_name += 1;
                    name_index = retry_name;
                    pattern_index = star_index + 1;
                }
                None => return false,
            },
        }
    }
    pattern[pattern_index..]
        .iter()
        .all(|character| *character == '*')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn utf8_bom_roundtrip_keeps_bom() {
        let decoded = decode_bytes(&[0xEF, 0xBB, 0xBF, b'a']);
        assert_eq!(decoded.encoding, EncodingKind::Utf8Bom);
        assert_eq!(
            encode_text(&decoded.text, decoded.encoding).unwrap()[..3],
            [0xEF, 0xBB, 0xBF]
        );
    }

    #[test]
    fn non_recursive_directory_search_skips_nested_files() {
        let root = std::env::temp_dir().join(format!(
            "otterdive-non-recursive-test-{}",
            std::process::id()
        ));
        let nested = root.join("nested");
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&nested).unwrap();
        fs::write(root.join("top.txt"), "otterdive").unwrap();
        fs::write(nested.join("inner.txt"), "otterdive").unwrap();

        let options = SearchOptions {
            recursive: false,
            file_glob: "*.txt".to_owned(),
            ..Default::default()
        };
        let report = search_directory(&root, "otterdive", &options).unwrap();
        fs::remove_dir_all(&root).unwrap();

        assert_eq!(report.hits.len(), 1);
        assert!(report.hits[0].path.ends_with("top.txt"));
    }

    #[test]
    fn file_glob_matches_multiple_masks_without_case_sensitivity() {
        let matcher = FileGlobMatcher::new("*.rs; *.MD");

        assert!(matcher.matches(Path::new("main.RS")));
        assert!(matcher.matches(Path::new("README.md")));
        assert!(!matcher.matches(Path::new("package.json")));
    }

    #[test]
    fn file_globs_preserve_order_anchors_and_compound_extensions() {
        for (pattern, name, expected) in [
            ("error*log", "error-2026.log", true),
            ("error*log", "log-error.txt", false),
            ("error*log", "prefix-error.log", false),
            ("error*log", "error.log.bak", false),
            ("*.test.ts", "search.test.ts", true),
            ("*.test.ts", "search.ts", false),
            ("*a*a*", "a.txt", false),
            ("*a*a*", "alpha.txt", true),
            ("log?.txt", "log1.txt", true),
            ("log?.txt", "log10.txt", false),
            ("*.txt", "file.TXT", true),
            ("txt", "file.txt", true),
        ] {
            assert_eq!(
                FileGlobMatcher::new(pattern).matches(Path::new(name)),
                expected,
                "pattern {pattern:?}, name {name:?}"
            );
        }
    }

    #[test]
    fn explicitly_selected_hidden_root_remains_searchable() {
        let root =
            std::env::temp_dir().join(format!(".otterdive-hidden-root-{}", std::process::id()));
        fs::create_dir_all(root.join(".hidden")).unwrap();
        fs::write(root.join("visible.txt"), "target").unwrap();
        fs::write(root.join(".hidden/ignored.txt"), "target").unwrap();
        let options = SearchOptions::default();
        let search = search_directory(&root, "target", &options).unwrap();
        let (replace, skipped) =
            preview_directory_replace(&root, "target", "new", &options).unwrap();
        let mut stream_hits = Vec::new();
        search_directory_stream(
            &root,
            "target",
            &options,
            &crate::analyse::CancellationToken::new(),
            100,
            |batch| {
                stream_hits.extend(batch.hits);
                true
            },
        )
        .unwrap();
        fs::remove_dir_all(root).unwrap();
        assert_eq!(search.hits.len(), 1);
        assert_eq!(replace.len(), 1);
        assert!(skipped.is_empty());
        assert_eq!(stream_hits.len(), 1);
    }

    #[test]
    fn directory_search_reports_scanned_files_and_elapsed_time() {
        let root = std::env::temp_dir().join(format!(
            "otterdive-search-report-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("hit.txt"), "otterdive").unwrap();
        fs::write(root.join("miss.txt"), "another editor").unwrap();
        fs::write(root.join("ignored.md"), "otterdive").unwrap();

        let options = SearchOptions {
            file_glob: "*.txt".to_owned(),
            ..Default::default()
        };
        let report = search_directory(&root, "otterdive", &options).unwrap();
        fs::remove_dir_all(&root).unwrap();

        assert_eq!(report.files_scanned, 2);
        assert_eq!(report.hits.len(), 1);
        assert!(report.hits[0].path.ends_with("hit.txt"));
        assert!(report.elapsed_ms < 10_000);
    }

    #[test]
    fn read_text_rejects_probable_binary_files() {
        let path =
            std::env::temp_dir().join(format!("otterdive-binary-test-{}", std::process::id()));
        fs::write(&path, [0, 159, 146, 150, b't', b'e', b'x', b't']).unwrap();
        let err = read_text(&path).unwrap_err();
        fs::remove_file(&path).unwrap();

        assert_eq!(err.kind(), io::ErrorKind::InvalidData);
    }

    #[test]
    fn replace_preview_skips_readonly_files() {
        let root = std::env::temp_dir().join(format!(
            "otterdive-readonly-preview-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let path = root.join("readonly.txt");
        fs::write(&path, "otterdive").unwrap();
        let mut permissions = fs::metadata(&path).unwrap().permissions();
        permissions.set_readonly(true);
        fs::set_permissions(&path, permissions).unwrap();

        let options = SearchOptions {
            file_glob: "*.txt".to_owned(),
            ..Default::default()
        };
        let (preview, skipped) =
            preview_directory_replace(&root, "otterdive", "OTTERDIVE", &options).unwrap();

        let mut permissions = fs::metadata(&path).unwrap().permissions();
        permissions.set_readonly(false);
        fs::set_permissions(&path, permissions).unwrap();
        fs::remove_dir_all(&root).unwrap();

        assert!(preview.is_empty());
        assert!(skipped.iter().any(|item| item.contains("read-only")));
    }

    #[test]
    fn directory_replace_writes_via_temp_file() {
        let root = std::env::temp_dir().join(format!(
            "otterdive-atomic-replace-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let path = root.join("sample.txt");
        fs::write(&path, "hello otterdive").unwrap();

        let options = SearchOptions {
            file_glob: "*.txt".to_owned(),
            ..Default::default()
        };
        let (preview, skipped) =
            preview_directory_replace(&root, "otterdive", "OTTERDIVE", &options).unwrap();
        assert!(skipped.is_empty());

        let count = apply_directory_replace(&preview).unwrap();

        assert_eq!(count, 1);
        assert_eq!(fs::read_to_string(&path).unwrap(), "hello OTTERDIVE");
        assert!(
            fs::read_dir(&root)
                .unwrap()
                .filter_map(Result::ok)
                .all(|entry| !entry
                    .file_name()
                    .to_string_lossy()
                    .contains("otterdive-tmp")
                    && !entry
                        .file_name()
                        .to_string_lossy()
                        .contains("otterdive-bak"))
        );

        fs::remove_dir_all(&root).unwrap();
    }
}

/// Inspect a bounded text sample independently of any editor/model size policy.
pub fn inspect_text_sample(
    bytes: Vec<u8>,
    encoding: Option<EncodingKind>,
) -> io::Result<DecodedText> {
    let forced_utf16 = matches!(
        encoding,
        Some(EncodingKind::Utf16Le | EncodingKind::Utf16Be)
    );
    if has_binary_signature(&bytes) || (!forced_utf16 && is_probably_binary(&bytes)) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "不支持将 ZIP 或二进制文件作为文本打开；原文件未修改",
        ));
    }
    let decoded = match encoding {
        Some(encoding) => decode_owned_bytes_with_encoding(bytes, encoding),
        None => decode_owned_bytes(bytes),
    };
    if memchr::memchr(0, decoded.text.as_bytes()).is_some() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "不支持将二进制文件作为文本打开；原文件未修改",
        ));
    }
    Ok(decoded)
}

/// Explicit full-file operations run off the UI thread, with cancellation during the read.
/// The editor never uses this to populate its model.
pub fn read_text_cancellable(
    path: &Path,
    encoding: Option<EncodingKind>,
    cancel: &crate::analyse::CancellationToken,
) -> io::Result<DecodedText> {
    const LIMIT: u64 = MAX_FULL_TEXT_BYTES;
    let byte_len = fs::metadata(path)?.len();
    if byte_len > LIMIT {
        return Err(io::Error::other("全文搜索/分析超过 2 GiB 后台内存安全上限"));
    }
    if cancel.is_cancelled() {
        return Err(io::Error::new(io::ErrorKind::Interrupted, "任务已取消"));
    }
    let mut file = fs::File::open(path)?.take(LIMIT + 1);
    let mut bytes = Vec::with_capacity(byte_len as usize);
    let mut buffer = vec![0u8; 4 * 1024 * 1024];
    loop {
        if cancel.is_cancelled() {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "任务已取消"));
        }
        let count = file.read(&mut buffer)?;
        if count == 0 {
            break;
        }
        bytes.extend_from_slice(&buffer[..count]);
        if bytes.len() as u64 > LIMIT {
            return Err(io::Error::other("文件增长超过后台安全上限"));
        }
    }
    inspect_text_sample(bytes, encoding)
}

pub fn search_file_stream(
    path: &Path,
    query: &str,
    options: &SearchOptions,
    encoding: Option<EncodingKind>,
    cancel: &crate::analyse::CancellationToken,
    mut emit: impl FnMut(DirectorySearchReport) -> bool,
) -> Result<bool, SearchError> {
    let matcher = SearchMatcher::new(query, options)?;
    search_file_with_matcher(path, query, options, encoding, cancel, &matcher, &mut emit)
}

pub fn search_file_with_matcher(
    path: &Path,
    query: &str,
    options: &SearchOptions,
    encoding: Option<EncodingKind>,
    cancel: &crate::analyse::CancellationToken,
    matcher: &SearchMatcher,
    mut emit: impl FnMut(DirectorySearchReport) -> bool,
) -> Result<bool, SearchError> {
    if matches!(
        encoding,
        None | Some(EncodingKind::Utf8 | EncodingKind::Utf8Bom)
    ) && fs::metadata(path)
        .is_ok_and(|m| (STREAM_BLOCK as u64..=MAX_FULL_TEXT_BYTES).contains(&m.len()))
        && let Some(window) = search_window(query, options)
        && let Some(truncated) = search_utf8_blocks(
            path,
            encoding,
            cancel,
            matcher,
            window,
            query,
            options,
            MAX_FULL_TEXT_BYTES,
            &mut |batch| {
                if emit(batch) {
                    true
                } else {
                    cancel.cancel();
                    false
                }
            },
        )
        .map_err(|e| SearchError::ReadFile(e.to_string()))?
    {
        return Ok(truncated);
    }
    let decoded = read_text_cancellable(path, encoding, cancel)
        .map_err(|e| SearchError::ReadFile(e.to_string()))?;
    let mut batch = Vec::new();
    let mut total = 0;
    let mut truncated = false;
    matcher.visit_bounded_matches(&decoded.text, |hit| {
        if cancel.is_cancelled() {
            return false;
        }
        if total >= 100_000 {
            truncated = true;
            return false;
        }
        total += 1;
        batch.push(hit);
        if batch.len() == 128
            && !emit(DirectorySearchReport {
                hits: vec![FileHit {
                    path: path.into(),
                    encoding: decoded.encoding,
                    matches: std::mem::take(&mut batch),
                }],
                ..Default::default()
            })
        {
            cancel.cancel();
        }
        !cancel.is_cancelled()
    });
    if !batch.is_empty() {
        emit(DirectorySearchReport {
            hits: vec![FileHit {
                path: path.into(),
                encoding: decoded.encoding,
                matches: batch,
            }],
            ..Default::default()
        });
    }
    Ok(truncated)
}

const STREAM_BLOCK: usize = 4 * 1024 * 1024;

#[derive(Clone, Copy)]
enum SearchWindow {
    Lines(Option<usize>),
    AnchoredLines,
    AcrossLines(usize),
}

fn search_window(query: &str, options: &SearchOptions) -> Option<SearchWindow> {
    use regex_syntax::hir::{Class, Hir, HirKind, Look};
    fn line_local(hir: &Hir) -> bool {
        match hir.kind() {
            HirKind::Look(look) => matches!(
                look,
                Look::StartLF | Look::EndLF | Look::StartCRLF | Look::EndCRLF
            ),
            HirKind::Literal(l) => memchr::memchr2(b'\r', b'\n', &l.0).is_none(),
            HirKind::Class(Class::Unicode(c)) => !c.iter().any(|r| {
                ['\r', '\n']
                    .iter()
                    .any(|c| (r.start()..=r.end()).contains(c))
            }),
            HirKind::Class(Class::Bytes(c)) => !c
                .iter()
                .any(|r| b"\r\n".iter().any(|c| (r.start()..=r.end()).contains(c))),
            kind => kind.subs().iter().all(line_local),
        }
    }
    let (single_line, max_len, has_look) = match options.mode {
        crate::SearchMode::Literal | crate::SearchMode::Extended => {
            let needle = if options.mode == crate::SearchMode::Extended {
                crate::search::translate_extended(query)
            } else {
                query.to_owned()
            };
            (
                !needle.contains(['\r', '\n']),
                Some(needle.len().saturating_mul(4)),
                false,
            )
        }
        crate::SearchMode::Regex => {
            let hir = regex_syntax::ParserBuilder::new()
                .case_insensitive(!options.match_case)
                .multi_line(true)
                .crlf(true)
                .build()
                .parse(query)
                .ok()?;
            (
                line_local(&hir),
                hir.properties().maximum_len(),
                !hir.properties().look_set().is_empty(),
            )
        }
    };
    if single_line {
        return Some(if has_look {
            SearchWindow::AnchoredLines
        } else {
            SearchWindow::Lines(max_len)
        });
    }
    // A logical LF can consume two source bytes. Never invent overlap for an
    // unbounded pattern, or treat an arbitrary window edge as an anchor.
    let overlap = max_len?.checked_mul(2)?;
    (!has_look && overlap <= STREAM_BLOCK).then_some(SearchWindow::AcrossLines(overlap))
}

// A line may be larger than RAM. Keep the preview context and literal overlap,
// carrying source coordinates and the non-overlapping match cursor across windows.
#[allow(clippy::too_many_arguments)]
fn search_long_lines(
    file: &fs::File,
    path: &Path,
    bom: u64,
    size: u64,
    encoding: EncodingKind,
    overlap: usize,
    cancel: &crate::analyse::CancellationToken,
    matcher: &SearchMatcher,
    emit: &mut impl FnMut(DirectorySearchReport) -> bool,
) -> io::Result<Option<bool>> {
    use crate::parallel::read_at;
    let mut buffer = Vec::new();
    let load = |base: u64, len: usize, buf: &mut Vec<u8>| -> io::Result<()> {
        if cancel.is_cancelled() {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "任务已取消"));
        }
        buf.resize(len.min((size - base) as usize), 0);
        read_at(file, base, buf)
    };
    // A bounded probe may end inside a UTF-8 character. Reject actual invalid
    // sequences before emitting anything, falling back to the selected decoder.
    let valid_len = |base: u64, buf: &[u8]| match std::str::from_utf8(buf) {
        Ok(_) => Some(buf.len()),
        Err(e) if e.error_len().is_none() && base + (buf.len() as u64) < size => {
            Some(e.valid_up_to())
        }
        _ => None,
    };
    let mut base = bom;
    while base < size {
        load(base, STREAM_BLOCK, &mut buffer)?;
        let Some(n) = valid_len(base, &buffer) else {
            return Ok(None);
        };
        if memchr::memchr(0, &buffer).is_some() {
            return Err(io::Error::other(
                "不支持将二进制文件作为文本打开；原文件未修改",
            ));
        }
        base += n as u64;
    }
    if file.metadata()?.len() != size {
        return Ok(None);
    }
    base = bom;
    let mut from = bom;
    let mut consumed = bom;
    let (mut line, mut column) = (0, 0);
    let mut batch = Vec::new();
    let mut count = 0;
    let mut truncated = false;
    let mut deliver = |matches| {
        emit(DirectorySearchReport {
            hits: vec![FileHit {
                path: path.into(),
                encoding,
                matches,
            }],
            ..Default::default()
        })
    };
    let mut stopped = false;
    while from < size && !truncated && !stopped && !cancel.is_cancelled() {
        load(base, STREAM_BLOCK + overlap.max(4096) + 2048, &mut buffer)?;
        let n = valid_len(base, &buffer).ok_or_else(|| io::Error::other("文件内容已变化"))?;
        let text = std::str::from_utf8(&buffer[..n]).map_err(io::Error::other)?;
        if memchr::memchr(0, text.as_bytes()).is_some() {
            return Err(io::Error::other(
                "不支持将二进制文件作为文本打开；原文件未修改",
            ));
        }
        let mut end = ((from - base) as usize + STREAM_BLOCK).min(text.len());
        while !text.is_char_boundary(end) {
            end -= 1;
        }
        if end < text.len() && text.as_bytes()[end - 1] == b'\r' && text.as_bytes()[end] == b'\n' {
            end += 1;
        }
        let start = (consumed.max(from) - base) as usize;
        if start < end {
            consumed = base
                + matcher.visit_literal_window(text, start, end, |mut hit| {
                    if cancel.is_cancelled() {
                        return false;
                    }
                    if count == MAX_DIRECTORY_MATCHES {
                        truncated = true;
                        return false;
                    }
                    count += 1;
                    hit.range.start += (base - bom) as usize;
                    hit.range.end += (base - bom) as usize;
                    if hit.line == 1 {
                        hit.column += column;
                        hit.line_text_start_column += column;
                    }
                    if let Some((l, c)) = &mut hit.end_position {
                        if *l == 1 {
                            *c += column;
                        }
                        *l += line;
                    }
                    hit.line += line;
                    batch.push(hit);
                    if batch.len() == 128 && !deliver(std::mem::take(&mut batch)) {
                        stopped = true;
                        return false;
                    }
                    !cancel.is_cancelled()
                }) as u64;
        }
        from = base + end as u64;
        if from == size {
            break;
        }
        let mut prefix = end.saturating_sub(1028);
        while !text.is_char_boundary(prefix) {
            prefix -= 1;
        }
        if prefix > 0 && text.as_bytes()[prefix - 1] == b'\r' && text.as_bytes()[prefix] == b'\n' {
            prefix -= 1;
        }
        let advanced = &text[..prefix];
        let bytes = advanced.as_bytes();
        if let Some(last) = memchr::memrchr2(b'\r', b'\n', bytes) {
            line += crate::search::count_line_breaks(bytes);
            column = advanced[last + 1..].encode_utf16().count();
        } else {
            column += if advanced.is_ascii() {
                prefix
            } else {
                advanced.encode_utf16().count()
            };
        }
        base += prefix as u64;
    }
    if !batch.is_empty() {
        deliver(batch);
    }
    Ok(Some(truncated))
}

#[allow(clippy::too_many_arguments)]
fn search_utf8_blocks(
    path: &Path,
    encoding: Option<EncodingKind>,
    cancel: &crate::analyse::CancellationToken,
    matcher: &SearchMatcher,
    window: SearchWindow,
    query: &str,
    options: &SearchOptions,
    limit: u64,
    emit: &mut impl FnMut(DirectorySearchReport) -> bool,
) -> io::Result<Option<bool>> {
    use crate::parallel::{ordered, read_at, worker_count};
    let file = fs::File::open(path)?;
    let size = file.metadata()?.len();
    if size > limit {
        return Err(io::Error::other("文件超过搜索大小限制"));
    }
    let mut probe = vec![0u8; (64 * 1024).min(size as usize)];
    read_at(&file, 0, &mut probe)?;
    if is_probably_binary(&probe)
        || probe.starts_with(&[255, 254])
        || probe.starts_with(&[254, 255])
    {
        return Ok(None);
    }
    let bom = if probe.starts_with(&[0xef, 0xbb, 0xbf]) {
        3
    } else {
        0
    };
    let encoding = encoding.unwrap_or(if bom == 3 {
        EncodingKind::Utf8Bom
    } else {
        EncodingKind::Utf8
    });
    if let SearchWindow::AcrossLines(overlap) = window {
        return search_long_lines(
            &file, path, bom, size, encoding, overlap, cancel, matcher, emit,
        );
    }
    let mut spans = Vec::new();
    let mut start = bom;
    while start < size {
        if cancel.is_cancelled() {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "任务已取消"));
        }
        let mut end = (start + STREAM_BLOCK as u64).min(size);
        if end < size {
            let len = probe.len().min((size - end) as usize);
            let probe = &mut probe[..len];
            read_at(&file, end, probe)?;
            // Start the next partition at a complete line. Very long lines use the
            // same bounded-preview matcher on the decoded source.
            let Some(i) = memchr::memchr2(b'\r', b'\n', probe) else {
                let SearchWindow::Lines(window) = window else {
                    // A long line cannot be split at an arbitrary anchor.
                    return Ok(None);
                };
                if let Some(overlap) = window.filter(|n| *n <= STREAM_BLOCK) {
                    return search_long_lines(
                        &file, path, bom, size, encoding, overlap, cancel, matcher, emit,
                    );
                }
                if options.mode == crate::SearchMode::Regex {
                    return crate::file_regex::search(
                        &file, path, bom, size, encoding, query, options, cancel, emit,
                    );
                }
                return Ok(None);
            };
            if probe[i] == b'\r' && i + 1 == len && end + (len as u64) < size {
                return Ok(None);
            }
            end +=
                (i + 1 + usize::from(probe[i] == b'\r' && probe.get(i + 1) == Some(&b'\n'))) as u64;
        }
        spans.push((start, end));
        start = end;
    }
    let load = |(start, end): (u64, u64), buffer: &mut Vec<u8>| {
        if cancel.is_cancelled() {
            return Err(io::Error::new(io::ErrorKind::Interrupted, "任务已取消"));
        }
        buffer.resize((end - start) as usize, 0);
        read_at(&file, start, buffer)
    };
    // Validate every partition before delivering any hits, including after the hit cap.
    let mut candidates = Vec::new();
    let mut lines = 0;
    let mut validation = Ok(true);
    ordered(
        spans,
        worker_count(),
        |span, buffer, send| {
            let result = load(span, buffer).and_then(|()| {
                if memchr::memchr(0, buffer).is_some() {
                    return Err(io::Error::other(
                        "不支持将二进制文件作为文本打开；原文件未修改",
                    ));
                }
                let Ok(text) = std::str::from_utf8(buffer) else {
                    return Ok(None);
                };
                let count = crate::search::count_line_breaks(buffer);
                Ok(Some((span, count, matcher.ranges(text).next().is_some())))
            });
            send(result);
        },
        |result| match result {
            Ok(Some((span, count, found))) => {
                if found {
                    candidates.push((span, lines));
                }
                lines += count;
                true
            }
            Ok(None) => {
                validation = Ok(false);
                false
            }
            Err(e) => {
                validation = Err(e);
                false
            }
        },
    );
    if !validation? || file.metadata()?.len() != size {
        return Ok(None);
    }
    let mut total = 0;
    let mut truncated = false;
    let mut error = None;
    ordered(
        candidates,
        worker_count(),
        |(span, line), buffer, send| {
            let result = load(span, buffer).and_then(|()| {
                let text = std::str::from_utf8(buffer).map_err(io::Error::other)?;
                if memchr::memchr(0, buffer).is_some() {
                    return Err(io::Error::other(
                        "不支持将二进制文件作为文本打开；原文件未修改",
                    ));
                }
                let mut batch = Vec::new();
                matcher.visit_bounded_matches(text, |mut hit| {
                    hit.line += line;
                    hit.range.start += (span.0 - bom) as usize;
                    hit.range.end += (span.0 - bom) as usize;
                    if let Some((end, _)) = &mut hit.end_position {
                        *end += line;
                    }
                    batch.push(hit);
                    !cancel.is_cancelled()
                        && (batch.len() < 128 || send(Ok(std::mem::take(&mut batch))))
                });
                if !batch.is_empty() && !cancel.is_cancelled() {
                    send(Ok(batch));
                }
                Ok(())
            });
            if let Err(e) = result {
                send(Err(e));
            }
        },
        |batch| {
            if cancel.is_cancelled() {
                return false;
            }
            let mut matches = match batch {
                Ok(b) => b,
                Err(e) => {
                    error = Some(e);
                    return false;
                }
            };
            let left = MAX_DIRECTORY_MATCHES - total;
            truncated = matches.len() > left;
            matches.truncate(left);
            total += matches.len();
            if !matches.is_empty()
                && !emit(DirectorySearchReport {
                    hits: vec![FileHit {
                        path: path.into(),
                        encoding,
                        matches,
                    }],
                    ..Default::default()
                })
            {
                return false;
            }
            !cancel.is_cancelled() && !truncated
        },
    );
    if let Some(e) = error {
        Err(e)
    } else {
        Ok(Some(truncated))
    }
}

#[cfg(test)]
mod paged_search_tests {
    use super::*;
    use crate::analyse::CancellationToken;
    use std::io::Write;
    #[test]
    fn full_file_search_finds_tail_beyond_32_mib_with_utf16_columns_and_crlf() {
        let path = std::env::temp_dir().join(format!(
            "otterdive-fullpath-search-{}.txt",
            std::process::id()
        ));
        let mut file = fs::File::create(&path).unwrap();
        let block = b"ordinary text\r\n".repeat(4096);
        let mut bytes = 0;
        let mut lines = 0;
        while bytes < 33 * 1024 * 1024 {
            file.write_all(&block).unwrap();
            bytes += block.len();
            lines += 4096;
        }
        file.write_all("甲😀 TAIL_TARGET\r\nnext line".as_bytes())
            .unwrap();
        drop(file);
        let mut hits = Vec::new();
        let started = Instant::now();
        let limited = search_file_stream(
            &path,
            "TAIL_TARGET",
            &SearchOptions::default(),
            Some(EncodingKind::Utf8),
            &CancellationToken::new(),
            |report| {
                hits.extend(report.hits.into_iter().flat_map(|hit| hit.matches));
                true
            },
        )
        .unwrap();
        assert!(!limited);
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].line, lines + 1);
        assert_eq!(hits[0].column, 5);
        assert!(hits[0].line_text.contains("TAIL_TARGET"));
        eprintln!(
            "33 MiB full-file search {:?}, tail source line {}",
            started.elapsed(),
            hits[0].line
        );
        let mut options = SearchOptions::default();
        options.mode = crate::SearchMode::Regex;
        let mut multiline = 0;
        search_file_stream(
            &path,
            "TAIL_TARGET\\nnext",
            &options,
            Some(EncodingKind::Utf8),
            &CancellationToken::new(),
            |r| {
                multiline += r.hits.iter().map(|h| h.matches.len()).sum::<usize>();
                true
            },
        )
        .unwrap();
        assert_eq!(multiline, 1);
        fs::remove_file(path).unwrap();
    }
    #[test]
    fn paged_logical_newlines_preserve_source_byte_spans_and_explicit_crlf_queries() {
        let path =
            std::env::temp_dir().join(format!("otterdive-logical-eol-{}", std::process::id()));
        let text = "first\r\n甲😀 X\r\nY\rZ\nend";
        fs::write(&path, text).unwrap();
        for (query, expected) in [(r"X\nY\nZ", "X\r\nY\rZ"), (r"X\r\nY", "X\r\nY")] {
            for mode in [crate::SearchMode::Regex, crate::SearchMode::Extended] {
                let options = SearchOptions {
                    mode,
                    ..Default::default()
                };
                let mut hits = Vec::new();
                search_file_stream(
                    &path,
                    query,
                    &options,
                    None,
                    &CancellationToken::new(),
                    |batch| {
                        hits.extend(batch.hits.into_iter().flat_map(|file| file.matches));
                        true
                    },
                )
                .unwrap();
                assert_eq!(hits.len(), 1);
                let hit = &hits[0];
                assert_eq!((hit.line, hit.column), (2, 5));
                assert_eq!(hit.matched_text, expected);
                assert_eq!(&text[hit.range.start..hit.range.end], expected);
            }
        }
        fs::remove_file(path).unwrap();
    }
    #[test]
    fn a_long_line_never_becomes_a_whole_line_ipc_payload_and_cancellation_is_preserved() {
        let path =
            std::env::temp_dir().join(format!("otterdive-long-search-{}.txt", std::process::id()));
        fs::write(&path, format!("{}TARGET", "甲".repeat(12 * 1024 * 1024))).unwrap();
        let mut hits = Vec::new();
        search_file_stream(
            &path,
            "TARGET",
            &SearchOptions::default(),
            Some(EncodingKind::Utf8),
            &CancellationToken::new(),
            |r| {
                hits.extend(r.hits.into_iter().flat_map(|h| h.matches));
                true
            },
        )
        .unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].line, 1);
        assert!(hits[0].line_text.len() <= 4096);
        assert!(hits[0].line_text.contains("TARGET"));
        assert!(hits[0].line_text_start_column > 1_000_000);
        let cancel = CancellationToken::new();
        cancel.cancel();
        assert!(read_text_cancellable(&path, None, &cancel).is_err());
        fs::remove_file(path).unwrap();
    }
}
