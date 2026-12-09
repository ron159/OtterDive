//! Bounded editor pages. Only positions/fingerprints are cached, never full file text.
use crate::workbench::{complete_length, decode_page, legacy_encoding, normal_encoding};
use otterdive_core::parallel::{ordered, read_at, worker_count};
use otterdive_core::{EncodingKind, LineEnding, analyse::CancellationToken};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, VecDeque},
    fs::File,
    io::Read,
    path::{Path, PathBuf},
    sync::Mutex,
};

pub const PAGE_BYTES: usize = 256 * 1024;
const CHECKPOINT_INTERVAL: u64 = 4 * 1024 * 1024;
#[derive(Clone, Debug, Default, PartialEq, Eq)]
struct Position {
    line: usize,
    column: usize,
    after_cr: bool,
}
impl Position {
    fn start() -> Self {
        Self {
            line: 1,
            column: 1,
            after_cr: false,
        }
    }
    fn before(&self, line: usize, column: usize) -> bool {
        (self.line, self.column) <= (line, column)
    }
}
#[derive(Clone)]
struct Checkpoint {
    offset: u64,
    position: Position,
}
#[derive(Clone, Copy)]
struct PageHeader {
    size: u64,
    bom: u64,
    encoding: &'static str,
}
type CacheKey = (String, String, String);
struct PageIndex {
    key: CacheKey,
    header: PageHeader,
    points: Vec<Checkpoint>,
    last: Option<Checkpoint>,
    stride: u64,
}
impl PageIndex {
    fn record(&mut self, checkpoints: Vec<Checkpoint>, next: Checkpoint) {
        self.last = Some(next);
        if checkpoints.is_empty() {
            return;
        }
        // Store a real page boundary in each bucket, including variable-width pages.
        self.points.extend(checkpoints);
        self.points.sort_unstable_by_key(|p| p.offset);
        self.points.dedup_by_key(|p| p.offset / self.stride);
        while self.points.len() > 4096 {
            self.stride *= 2;
            self.points.dedup_by_key(|p| p.offset / self.stride);
        }
    }
}
#[derive(Default)]
pub struct PagedDocumentService {
    positions: Mutex<VecDeque<PageIndex>>,
    runs: Mutex<HashMap<String, CancellationToken>>,
    cancelled: Mutex<VecDeque<String>>,
}
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageRequest {
    pub path: String,
    pub encoding: String,
    pub revision: String,
    pub request_id: String,
    pub offset: Option<u64>,
    pub line: Option<usize>,
    pub column: Option<usize>,
}
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentPage {
    pub text: String,
    pub start_offset: u64,
    pub next_offset: u64,
    pub size: u64,
    pub start_line: usize,
    pub start_column: usize,
    pub end_line: usize,
    pub end_column: usize,
    pub has_more: bool,
    pub warning: Option<String>,
}

pub fn metadata(
    path: &Path,
    forced: Option<EncodingKind>,
) -> Result<crate::app::DocumentDto, String> {
    let file = File::open(path).map_err(|e| e.to_string())?;
    document_metadata(&file, path, forced)
}
fn document_metadata(
    mut file: &File,
    path: &Path,
    forced: Option<EncodingKind>,
) -> Result<crate::app::DocumentDto, String> {
    let meta = file.metadata().map_err(|e| e.to_string())?;
    if !meta.is_file() {
        return Err("只能打开普通文本文件".into());
    }
    let mut sample = Vec::new();
    file.by_ref()
        .take(64 * 1024)
        .read_to_end(&mut sample)
        .map_err(|e| e.to_string())?;
    // A probe can end within an otherwise valid UTF-8 character or UTF-16 surrogate pair.
    if meta.len() > sample.len() as u64 {
        if let Err(error) = std::str::from_utf8(&sample) {
            if error.error_len().is_none() {
                sample.truncate(error.valid_up_to());
            }
        }
        let little = sample.starts_with(&[0xff, 0xfe]) || forced == Some(EncodingKind::Utf16Le);
        let big = sample.starts_with(&[0xfe, 0xff]) || forced == Some(EncodingKind::Utf16Be);
        if little || big {
            sample.truncate(sample.len() / 2 * 2);
            if sample.len() >= 2 {
                let pair = [sample[sample.len() - 2], sample[sample.len() - 1]];
                let unit = if little {
                    u16::from_le_bytes(pair)
                } else {
                    u16::from_be_bytes(pair)
                };
                if (0xd800..=0xdbff).contains(&unit) {
                    sample.truncate(sample.len() - 2);
                }
            }
        }
    }
    let decoded =
        otterdive_core::fs::inspect_text_sample(sample, forced).map_err(|e| e.to_string())?;
    Ok(crate::app::DocumentDto {
        decode_had_errors: decoded.had_errors,
        disk_revision: None,
        title: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        path: Some(path.to_string_lossy().into_owned()),
        text: String::new(),
        encoding: crate::app::encoding_label(decoded.encoding).into(),
        line_ending: crate::app::line_ending_label(LineEnding::detect(&decoded.text)).into(),
        file_size: meta.len() as usize,
        read_only: true,
        read_only_reason: Some("大文件按需读取（只读）；全文搜索和 Analyse 仍覆盖整个文件".into()),
        language: "plaintext".into(),
        large_file: true,
        paged: true,
    })
}

impl PagedDocumentService {
    pub(crate) fn begin(&self, id: &str) -> Result<CancellationToken, String> {
        // Registration and cancellation use the same lock order, including pre-cancelled requests.
        let mut runs = self.runs.lock().map_err(|e| e.to_string())?;
        let mut queue = self.cancelled.lock().map_err(|e| e.to_string())?;
        let token = CancellationToken::new();
        if let Some(index) = queue.iter().position(|pending| pending == id) {
            queue.remove(index);
            token.cancel();
        }
        runs.insert(id.into(), token.clone());
        Ok(token)
    }
    pub(crate) fn finish(&self, id: &str) {
        if let Ok(mut runs) = self.runs.lock() {
            runs.remove(id);
        }
    }
    pub(crate) fn cancel(&self, id: String) {
        if let Ok(runs) = self.runs.lock() {
            if let Some(token) = runs.get(&id) {
                token.cancel();
                return;
            }
            if let Ok(mut queue) = self.cancelled.lock() {
                queue.push_back(id);
                while queue.len() > 256 {
                    queue.pop_front();
                }
            }
        }
    }
    pub(crate) fn read(
        &self,
        request: &PageRequest,
        cancel: &CancellationToken,
    ) -> Result<DocumentPage, String> {
        let path = PathBuf::from(&request.path);
        crate::file_revision::ensure_revision(&path, &request.revision)?;
        let key = (
            request.path.clone(),
            request.encoding.clone(),
            request.revision.clone(),
        );
        let target = (
            request.line.unwrap_or(1).max(1),
            request.column.unwrap_or(1).max(1),
        );
        let before = |p: &Checkpoint| {
            if request.line.is_some() {
                p.position.before(target.0, target.1)
            } else {
                p.offset <= request.offset.unwrap_or(0)
            }
        };
        let file = File::open(&path).map_err(|e| e.to_string())?;
        let cached = {
            let mut cache = self.positions.lock().map_err(|e| e.to_string())?;
            cache.iter().position(|entry| entry.key == key).map(|i| {
                let entry = cache.remove(i).unwrap();
                let eligible = |p: &Checkpoint| before(p) && p.offset < entry.header.size;
                let n = entry.points.partition_point(&eligible);
                let checkpoint = entry.points[..n]
                    .last()
                    .into_iter()
                    .chain(entry.last.as_ref().filter(|p| eligible(p)))
                    .max_by_key(|p| p.offset)
                    .cloned();
                let header = entry.header;
                cache.push_back(entry);
                (header, checkpoint)
            })
        };
        let (header, point) = match cached {
            Some(hit) => hit,
            None => {
                let info = document_metadata(
                    &file,
                    &path,
                    Some(crate::app::parse_encoding(&request.encoding)),
                )?;
                let mut prefix = [0; 4];
                let n = info.file_size.min(4);
                read_at(&file, 0, &mut prefix[..n]).map_err(|e| e.to_string())?;
                let (encoding, bom) = normal_encoding(
                    Some(crate::app::chunk_encoding(&request.encoding)),
                    &prefix[..n],
                )?;
                (
                    PageHeader {
                        size: info.file_size as u64,
                        encoding,
                        bom: bom as u64,
                    },
                    None,
                )
            }
        };
        let mut point = point.unwrap_or(Checkpoint {
            offset: header.bom,
            position: Position::start(),
        });
        let mut added = Vec::new();
        let mut buffer = Vec::new();
        let mut parallel = true;
        loop {
            if cancel.is_cancelled() {
                return Err("读取已取消".into());
            }
            let ahead = if request.line.is_some() {
                header.size.saturating_sub(point.offset)
            } else {
                request
                    .offset
                    .unwrap_or(0)
                    .min(header.size)
                    .saturating_sub(point.offset)
            };
            if parallel
                && ahead >= 4 * CHECKPOINT_INTERVAL
                && header.encoding.starts_with("UTF-")
                && (request.line.is_none()
                    || target.0 > point.position.line + 4096
                    || target.1 > point.position.column + PAGE_BYTES)
            {
                parallel = false;
                let start = point.offset;
                let blocks = ahead / CHECKPOINT_INTERVAL;
                let mut shifted = false;
                ordered(
                    0..blocks,
                    worker_count(),
                    |i, buf, send| {
                        if cancel.is_cancelled() {
                            return;
                        }
                        buf.resize(CHECKPOINT_INTERVAL as usize, 0);
                        let at = start + i * CHECKPOINT_INTERVAL;
                        let summary = read_at(&file, at, buf).ok().and_then(|()| {
                            // Preserve the exact boundaries of sequential 256 KiB reads.
                            if buf.chunks(PAGE_BYTES).any(|page| {
                                leading_skip(page, header.encoding) != 0
                                    || complete_length(page, header.encoding) != page.len()
                            }) {
                                return None;
                            }
                            block_summary(buf, header.encoding).ok()
                        });
                        send(summary);
                    },
                    |summary| {
                        let Some(summary) = summary else {
                            shifted = true;
                            return false;
                        };
                        let next = Checkpoint {
                            offset: point.offset + CHECKPOINT_INTERVAL,
                            position: summary.apply(&point.position),
                        };
                        if next.offset >= header.size || !before(&next) || cancel.is_cancelled() {
                            return false;
                        }
                        point = next;
                        added.push(point.clone());
                        true
                    },
                );
                if shifted && !cancel.is_cancelled() {
                    if point.offset > header.bom {
                        let mut prefix = [0; 4];
                        let len = (header.size - point.offset).min(4) as usize;
                        read_at(&file, point.offset, &mut prefix[..len])
                            .map_err(|e| e.to_string())?;
                        if leading_skip(&prefix[..len], header.encoding) != 0 {
                            // The sequential scanner advances past these malformed leading units.
                            continue;
                        }
                    }
                    // When multibyte characters change the nominal grid, the four
                    // bytes on either side of each proposed page end determine the
                    // true boundary. Workers still scan complete 4 MiB groups.
                    let mut boundary = point.offset;
                    let until = start + blocks * CHECKPOINT_INTERVAL;
                    let ranges = std::iter::from_fn(|| {
                        if cancel.is_cancelled()
                            || until.saturating_sub(boundary) < CHECKPOINT_INTERVAL
                        {
                            return None;
                        }
                        let base = boundary;
                        for _ in 0..CHECKPOINT_INTERVAL / PAGE_BYTES as u64 {
                            let candidate = boundary + PAGE_BYTES as u64;
                            let mut edge = [0; 8];
                            let len = (header.size - (candidate - 4)).min(8) as usize;
                            if read_at(&file, candidate - 4, &mut edge[..len]).is_err() {
                                return None;
                            }
                            let complete = complete_length(&edge[..4], header.encoding);
                            if leading_skip(&edge[complete..len], header.encoding) != 0 {
                                return None;
                            }
                            boundary = candidate - 4 + complete as u64;
                        }
                        Some((base, boundary))
                    })
                    .fuse();
                    ordered(
                        ranges,
                        worker_count(),
                        |(base, end), buf, send| {
                            if cancel.is_cancelled() {
                                return;
                            }
                            buf.resize((end - base) as usize, 0);
                            let summary = read_at(&file, base, buf)
                                .ok()
                                .and_then(|()| block_summary(buf, header.encoding).ok());
                            send((end, summary));
                        },
                        |(end, summary)| {
                            let Some(summary) = summary else {
                                return false;
                            };
                            let next = Checkpoint {
                                offset: end,
                                position: summary.apply(&point.position),
                            };
                            if end >= header.size || !before(&next) || cancel.is_cancelled() {
                                return false;
                            }
                            point = next;
                            added.push(point.clone());
                            true
                        },
                    );
                }
                continue;
            }
            let length = if ahead < PAGE_BYTES as u64 {
                PAGE_BYTES + 4
            } else {
                CHECKPOINT_INTERVAL as usize + 4
            };
            buffer.resize(length.min((header.size - point.offset) as usize), 0);
            read_at(&file, point.offset, &mut buffer).map_err(|e| e.to_string())?;
            let base = point.offset;
            loop {
                if cancel.is_cancelled() {
                    return Err("读取已取消".into());
                }
                let pending = &buffer[(point.offset - base) as usize..];
                if pending.len() < PAGE_BYTES + 4 && base + (buffer.len() as u64) < header.size {
                    break;
                }
                let skip = if point.offset > header.bom {
                    leading_skip(pending, header.encoding)
                } else {
                    0
                };
                let raw = &pending[skip..];
                let raw = &raw[..raw.len().min(PAGE_BYTES)];
                let len = complete_length(raw, header.encoding);
                let bytes = &raw[..len];
                let next_offset = point.offset + skip as u64 + len as u64;
                let has_more = next_offset < header.size;
                if has_more && len == 0 {
                    return Err("编码边界未前进，请重新选择文件编码".into());
                }
                let end = block_summary(bytes, header.encoding)?.apply(&point.position);
                let next = Checkpoint {
                    offset: next_offset,
                    position: end.clone(),
                };
                if !has_more || !before(&next) {
                    let mut warning = None;
                    let incomplete = len != raw.len();
                    let strip =
                        if point.position.after_cr && block_starts_lf(bytes, header.encoding) {
                            if header.encoding.starts_with("UTF-16") {
                                2
                            } else {
                                1
                            }
                        } else {
                            0
                        };
                    let from = (point.offset - base) as usize + skip + strip;
                    let to = from + len - strip;
                    let owned = if from == 0 {
                        buffer.truncate(to);
                        buffer
                    } else {
                        buffer[from..to].to_vec()
                    };
                    let text = decode_page(owned, header.encoding, incomplete, &mut warning);
                    crate::file_revision::ensure_revision(&path, &request.revision)?;
                    if cancel.is_cancelled() {
                        return Err("读取已取消".into());
                    }
                    let mut cache = self.positions.lock().map_err(|e| e.to_string())?;
                    let mut entry = cache
                        .iter()
                        .position(|e| e.key == key)
                        .and_then(|i| cache.remove(i))
                        .unwrap_or_else(|| PageIndex {
                            key,
                            header,
                            points: Vec::new(),
                            last: None,
                            stride: CHECKPOINT_INTERVAL,
                        });
                    entry.record(added, next);
                    cache.push_back(entry);
                    if cache.len() > 16 {
                        cache.pop_front();
                    }
                    return Ok(DocumentPage {
                        text,
                        start_offset: point.offset + skip as u64,
                        next_offset,
                        size: header.size,
                        start_line: point.position.line,
                        start_column: point.position.column,
                        end_line: end.line,
                        end_column: end.column,
                        has_more,
                        warning,
                    });
                }
                point = next;
                if point.offset % CHECKPOINT_INTERVAL < PAGE_BYTES as u64 {
                    added.push(point.clone());
                }
            }
        }
    }
}

fn block_starts_lf(bytes: &[u8], encoding: &str) -> bool {
    match encoding {
        "UTF-16 LE" => bytes.starts_with(&[10, 0]),
        "UTF-16 BE" => bytes.starts_with(&[0, 10]),
        _ => bytes.first() == Some(&10),
    }
}

fn leading_skip(bytes: &[u8], encoding: &str) -> usize {
    if encoding.starts_with("UTF-8") {
        bytes
            .iter()
            .take(4)
            .take_while(|&&b| b & 0xc0 == 0x80)
            .count()
    } else if encoding.starts_with("UTF-16") && bytes.len() >= 2 {
        let pair = [bytes[0], bytes[1]];
        let unit = if encoding == "UTF-16 LE" {
            u16::from_le_bytes(pair)
        } else {
            u16::from_be_bytes(pair)
        };
        2 * usize::from((0xdc00..=0xdfff).contains(&unit))
    } else {
        0
    }
}

#[derive(Default)]
struct BlockSummary {
    lines: usize,
    tail: usize,
    starts_lf: bool,
    ends_cr: bool,
    empty: bool,
}
impl BlockSummary {
    fn apply(&self, p: &Position) -> Position {
        if self.empty {
            return p.clone();
        }
        Position {
            line: p.line + self.lines - usize::from(p.after_cr && self.starts_lf),
            column: if self.lines == 0 {
                p.column + self.tail
            } else {
                1 + self.tail
            },
            after_cr: self.ends_cr,
        }
    }
}
fn block_summary(bytes: &[u8], encoding: &str) -> Result<BlockSummary, String> {
    const BINARY: &str = "不支持将二进制内容作为文本读取";
    let mut summary = BlockSummary {
        empty: bytes.is_empty(),
        ..Default::default()
    };
    if encoding.starts_with("UTF-16") {
        let little = encoding == "UTF-16 LE";
        for (i, p) in bytes.chunks_exact(2).enumerate() {
            let unit = if little {
                u16::from_le_bytes([p[0], p[1]])
            } else {
                u16::from_be_bytes([p[0], p[1]])
            };
            if unit == 0 {
                return Err(BINARY.into());
            }
            if unit == 13 || unit == 10 {
                summary.lines += usize::from(unit == 13 || !summary.ends_cr);
                summary.starts_lf |= i == 0 && unit == 10;
                summary.tail = 0;
            } else {
                summary.tail += 1;
            }
            summary.ends_cr = unit == 13;
        }
    } else {
        if memchr::memchr(0, bytes).is_some() {
            return Err(BINARY.into());
        }
        summary.starts_lf = bytes.first() == Some(&b'\n');
        summary.ends_cr = bytes.last() == Some(&b'\r');
        summary.lines = otterdive_core::search::count_line_breaks(bytes);
        let tail = &bytes[memchr::memrchr2(b'\r', b'\n', bytes).map_or(0, |i| i + 1)..];
        summary.tail = if tail.is_ascii() {
            tail.len()
        } else if encoding.starts_with("UTF-8") {
            String::from_utf8_lossy(tail).encode_utf16().count()
        } else {
            legacy_encoding(encoding)
                .decode_without_bom_handling(tail)
                .0
                .encode_utf16()
                .count()
        };
    }
    Ok(summary)
}

#[tauri::command]
pub async fn read_document_page(
    request: PageRequest,
    service: tauri::State<'_, std::sync::Arc<PagedDocumentService>>,
) -> Result<DocumentPage, String> {
    let service = std::sync::Arc::clone(service.inner());
    let cancel = service.begin(&request.request_id)?;
    let id = request.request_id.clone();
    let worker_service = service.clone();
    let outcome =
        tauri::async_runtime::spawn_blocking(move || worker_service.read(&request, &cancel))
            .await
            .map_err(|e| e.to_string());
    service.finish(&id);
    outcome?
}
#[tauri::command]
pub fn cancel_document_page(
    request_id: String,
    service: tauri::State<'_, std::sync::Arc<PagedDocumentService>>,
) {
    service.cancel(request_id);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    struct Temp(PathBuf);
    impl Temp {
        fn new(label: &str) -> Self {
            let path = std::env::temp_dir().join(format!(
                "otterdive-page-{label}-{}-{}",
                std::process::id(),
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            Self(path)
        }
        fn request(&self, encoding: &str) -> PageRequest {
            PageRequest {
                path: self.0.to_string_lossy().into(),
                encoding: encoding.into(),
                revision: crate::file_revision::revision(&self.0).unwrap(),
                request_id: "test".into(),
                offset: Some(0),
                line: None,
                column: None,
            }
        }
    }
    impl Drop for Temp {
        fn drop(&mut self) {
            let _ = std::fs::remove_file(&self.0);
        }
    }
    #[test]
    fn warm_line_seeks_at_and_past_eof_return_the_cold_tail_page() {
        for tail in ["tail😀", "tail😀\r\n"] {
            let file = Temp::new("warm-eof");
            let mut bytes = vec![b'a'; PAGE_BYTES - 1];
            bytes.push(b'\n');
            bytes.extend_from_slice(tail.as_bytes());
            std::fs::write(&file.0, &bytes).unwrap();
            let cancel = CancellationToken::new();
            let service = PagedDocumentService::default();
            let mut request = file.request("UTF-8");
            request.offset = Some(bytes.len() as u64 - 1);
            assert_eq!(service.read(&request, &cancel).unwrap().text, tail);
            request.offset = None;
            for (line, column) in [(2, 1), (2, 7), (3, 1), (100, 1)] {
                request.line = Some(line);
                request.column = Some(column);
                let cold = PagedDocumentService::default()
                    .read(&request, &cancel)
                    .unwrap();
                assert_eq!(cold.text, tail);
                let warm = service.read(&request, &cancel).unwrap();
                assert_eq!(
                    serde_json::to_value(warm).unwrap(),
                    serde_json::to_value(cold).unwrap()
                );
            }
        }
    }

    #[test]
    fn incomplete_final_character_reports_a_stalled_boundary() {
        let file = Temp::new("incomplete-character");
        let mut bytes = vec![b'a'; PAGE_BYTES];
        bytes.push(0xe2);
        std::fs::write(&file.0, &bytes).unwrap();
        let mut request = file.request("UTF-8");
        request.offset = Some(PAGE_BYTES as u64);
        assert_eq!(
            PagedDocumentService::default()
                .read(&request, &CancellationToken::new())
                .unwrap_err(),
            "编码边界未前进，请重新选择文件编码"
        );
    }

    #[test]
    fn parallel_seek_from_a_malformed_cached_boundary_skips_the_same_units_as_paging() {
        for (encoding, bom, unit, malformed) in [
            ("UTF-8", &b""[..], &b"a"[..], &[0x80][..]),
            (
                "UTF-16 LE",
                &[0xff, 0xfe][..],
                &b"a\0"[..],
                &[0x00, 0xdc][..],
            ),
            (
                "UTF-16 BE",
                &[0xfe, 0xff][..],
                &b"\0a"[..],
                &[0xdc, 0x00][..],
            ),
        ] {
            let file = Temp::new("cached-invalid-start");
            let mut bytes = bom.to_vec();
            bytes.extend(unit.repeat(66 * PAGE_BYTES / unit.len() + 4));
            let invalid = bom.len() + PAGE_BYTES;
            bytes[invalid..invalid + malformed.len()].copy_from_slice(malformed);
            std::fs::write(&file.0, &bytes).unwrap();
            let cancel = CancellationToken::new();
            let mut request = file.request(encoding);
            let service = PagedDocumentService::default();
            assert_eq!(
                service.read(&request, &cancel).unwrap().next_offset,
                invalid as u64
            );
            request.offset = Some(bytes.len() as u64 - 1);
            let tail = service.read(&request, &cancel).unwrap();
            assert_eq!(
                tail.start_offset as usize,
                bom.len() + 66 * PAGE_BYTES + malformed.len(),
                "{encoding}"
            );
            assert_eq!(
                tail.start_column,
                1 + 66 * PAGE_BYTES / unit.len(),
                "{encoding}"
            );
            assert_eq!(tail.text, "aaa", "{encoding}");
        }
    }

    #[test]
    fn coarsening_preserves_early_and_late_seek_points_across_repeated_insertions() {
        let file = Temp::new("coarsen");
        std::fs::write(&file.0, "first\nlast").unwrap();
        let service = PagedDocumentService::default();
        service
            .read(&file.request("UTF-8"), &CancellationToken::new())
            .unwrap();
        let mut cache = service.positions.lock().unwrap();
        let index = cache.front_mut().unwrap();
        let checkpoint = |i: usize| Checkpoint {
            offset: i as u64 * CHECKPOINT_INTERVAL + 3,
            position: Position {
                line: i + 1,
                column: 1,
                after_cr: false,
            },
        };
        for range in [0..4097, 2048..8193] {
            index.record(
                range.clone().rev().map(checkpoint).collect(),
                checkpoint(range.end),
            );
        }
        assert_eq!(index.stride, 4 * CHECKPOINT_INTERVAL);
        assert_eq!(index.points.len(), 2049);
        for i in [0, 1, 2053, 8191, 8192] {
            let offset = checkpoint(i).offset;
            let by_offset = index.points.partition_point(|p| p.offset <= offset);
            let by_line = index
                .points
                .partition_point(|p| p.position.before(i + 1, 1));
            assert_eq!(by_offset, by_line);
            assert_eq!(
                index.points[by_offset - 1].offset,
                checkpoint(i / 4 * 4).offset
            );
        }
        assert_eq!(index.last.as_ref().unwrap().offset, checkpoint(8193).offset);
    }

    #[test]
    fn lru_retains_a_recent_header_across_capacity_eviction() {
        let service = PagedDocumentService::default();
        let cancel = CancellationToken::new();
        let files: Vec<_> = (0..17)
            .map(|i| {
                let file = Temp::new(&i.to_string());
                std::fs::write(&file.0, "header\nbody").unwrap();
                file
            })
            .collect();
        for file in &files[..16] {
            service.read(&file.request("UTF-8"), &cancel).unwrap();
        }
        service.read(&files[0].request("UTF-8"), &cancel).unwrap();
        service.read(&files[16].request("UTF-8"), &cancel).unwrap();
        let cache = service.positions.lock().unwrap();
        assert_eq!(cache.len(), 16);
        assert!(
            cache
                .iter()
                .any(|e| e.key.0 == files[0].0.to_string_lossy())
        );
        assert!(
            !cache
                .iter()
                .any(|e| e.key.0 == files[1].0.to_string_lossy())
        );
    }

    #[test]
    fn cold_seek_matches_sequential_pages_for_all_encodings() {
        for (label, sample) in [
            ("UTF-8", "甲😀"),
            ("UTF-8 BOM", "甲😀"),
            ("UTF-16 LE", "甲😀"),
            ("UTF-16 BE", "甲😀"),
            ("GBK", "中文"),
            ("Big5", "中文"),
            ("Shift-JIS", "日本"),
            ("Windows-1252", "éß"),
        ] {
            let file = Temp::new("parallel-encoding");
            let encoding = crate::app::parse_encoding(label);
            let utf16 = matches!(encoding, EncodingKind::Utf16Le | EncodingKind::Utf16Be);
            let unit = if utf16 { 2 } else { 1 };
            let mut text = "a".repeat((CHECKPOINT_INTERVAL as usize / unit) - 1);
            text.push_str("\r\n");
            text.push_str(sample);
            text.push_str(" run\r");
            let line = text.clone();
            let repeats = if label.starts_with("UTF-") { 5 } else { 1 };
            for _ in 1..repeats {
                text.push_str(&line);
            }
            text.push_str("TAIL");
            let bytes = otterdive_core::fs::encode_text(&text, encoding).unwrap();
            std::fs::write(&file.0, &bytes).unwrap();
            let mut request = file.request(label);
            let cancel = CancellationToken::new();
            let sequential = PagedDocumentService::default();
            let expected = loop {
                let page = sequential.read(&request, &cancel).unwrap();
                if !page.has_more {
                    break page;
                }
                request.offset = Some(page.next_offset);
            };
            request.offset = Some(bytes.len() as u64 - 1);
            let cold = PagedDocumentService::default();
            let actual = cold.read(&request, &cancel).unwrap();
            assert_eq!(actual.text, expected.text, "{label}");
            assert_eq!(
                (
                    actual.start_offset,
                    actual.start_line,
                    actual.start_column,
                    actual.end_line,
                    actual.end_column
                ),
                (
                    expected.start_offset,
                    expected.start_line,
                    expected.start_column,
                    2 * repeats + 1,
                    5
                ),
                "{label}"
            );
            request.line = Some(2 * repeats + 1);
            request.column = Some(3);
            assert_eq!(
                cold.read(&request, &cancel).unwrap().start_offset,
                actual.start_offset,
                "{label}"
            );
        }
    }

    #[test]
    fn cancellation_and_registration_are_atomic_in_both_orders() {
        let service = std::sync::Arc::new(PagedDocumentService::default());
        for n in 0..128 {
            let id = format!("race-{n}");
            let barrier = std::sync::Arc::new(std::sync::Barrier::new(2));
            let other = service.clone();
            let other_id = id.clone();
            let other_barrier = barrier.clone();
            let thread = std::thread::spawn(move || {
                other_barrier.wait();
                other.cancel(other_id);
            });
            barrier.wait();
            let token = service.begin(&id).unwrap();
            thread.join().unwrap();
            assert!(token.is_cancelled());
            service.runs.lock().unwrap().remove(&id);
        }
    }
    #[test]
    fn normal_open_32_33_and_128_mib_is_metadata_only_and_tail_is_reachable() {
        for mib in [32, 33, 128] {
            let file = Temp::new(&format!("{mib}m"));
            let mut writer = File::create(&file.0).unwrap();
            let block = b"normal text line\r\n".repeat(4096);
            let mut written = 0;
            while written < mib * 1024 * 1024 {
                writer.write_all(&block).unwrap();
                written += block.len();
            }
            writer.write_all(b"TAIL_TARGET\r\n").unwrap();
            drop(writer);
            let started = std::time::Instant::now();
            let info = metadata(&file.0, None).unwrap();
            assert!(info.paged && info.read_only && info.text.is_empty());
            assert!(info.file_size >= mib * 1024 * 1024);
            let service = PagedDocumentService::default();
            let cancel = CancellationToken::new();
            let mut request = file.request("UTF-8");
            let first = service.read(&request, &cancel).unwrap();
            assert!(first.text.len() <= PAGE_BYTES);
            request.offset = Some(info.file_size as u64 - 1);
            let tail = service.read(&request, &cancel).unwrap();
            assert!(tail.text.contains("TAIL_TARGET"));
            assert!(!tail.has_more);
            assert!(tail.text.len() <= PAGE_BYTES);
            eprintln!(
                "{mib} MiB metadata + first/tail page {:?}; page bytes {}",
                started.elapsed(),
                tail.text.len()
            );
        }
    }
    #[test]
    fn utf8_utf16_and_gbk_survive_page_boundaries_crlf_and_long_lines() {
        for (encoding, text) in [
            ("UTF-8", "甲😀乙\r\n".repeat(50_000)),
            ("UTF-16 Little Endian", "甲😀乙\r\n".repeat(50_000)),
            ("GBK", "甲乙丙\r\n".repeat(70_000)),
        ] {
            let file = Temp::new("encoding");
            let bytes = match encoding {
                "UTF-16 Little Endian" => [
                    vec![0xff, 0xfe],
                    text.encode_utf16().flat_map(u16::to_le_bytes).collect(),
                ]
                .concat(),
                "GBK" => encoding_rs::GBK.encode(&text).0.into_owned(),
                _ => text.as_bytes().to_vec(),
            };
            std::fs::write(&file.0, &bytes).unwrap();
            let mut request = file.request(encoding);
            let service = PagedDocumentService::default();
            let cancel = CancellationToken::new();
            let mut combined = String::new();
            loop {
                let page = service.read(&request, &cancel).unwrap();
                combined.push_str(&page.text);
                if !page.has_more {
                    break;
                }
                request.offset = Some(page.next_offset);
            }
            // A CRLF split is one source newline, not a phantom extra source line.
            assert_eq!(
                combined.replace("\r\n", "\n").replace('\r', "\n"),
                text.replace("\r\n", "\n")
            );
            request.line = Some(45_000);
            request.column = Some(2);
            request.offset = None;
            let page = service.read(&request, &cancel).unwrap();
            assert!(page.start_line <= 45_000 && page.end_line >= 45_000);
        }
        let file = Temp::new("longline");
        std::fs::write(&file.0, "甲😀".repeat(200_000)).unwrap();
        let service = PagedDocumentService::default();
        let mut req = file.request("UTF-8");
        let a = service.read(&req, &CancellationToken::new()).unwrap();
        req.offset = Some(a.next_offset);
        let b = service.read(&req, &CancellationToken::new()).unwrap();
        assert_eq!(b.start_line, 1);
        assert_eq!(b.start_column, a.end_column);
        assert!(b.text.len() <= PAGE_BYTES);
        assert!(!b.text.contains('\u{fffd}'));
    }
    #[test]
    fn cancelled_or_changed_source_never_returns_a_page_and_zip_remains_rejected() {
        let file = Temp::new("cancel");
        std::fs::write(&file.0, b"normal text\n").unwrap();
        let request = file.request("UTF-8");
        let cancel = CancellationToken::new();
        cancel.cancel();
        assert!(
            PagedDocumentService::default()
                .read(&request, &cancel)
                .unwrap_err()
                .contains("取消")
        );
        std::fs::write(&file.0, b"source changed\n").unwrap();
        assert!(
            PagedDocumentService::default()
                .read(&request, &CancellationToken::new())
                .is_err()
        );
        std::fs::write(&file.0, b"PK\x05\x06\0\0\0\0").unwrap();
        assert!(metadata(&file.0, None).is_err());
        assert!(metadata(&file.0, Some(EncodingKind::Utf16Le)).is_err());
    }
}
