use otterdive_core::{
    SearchMode, SearchOptions,
    analyse::CancellationToken,
    fs::search_file_stream,
    search::{count_line_breaks, find_all},
};
use std::fs;
const BLOCK: usize = 4 * 1024 * 1024;

#[test]
fn windows_preserve_anchors_logical_newlines_and_raw_spans_at_block_boundaries() {
    use otterdive_core::fs::search_directory;
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("split.txt");
    let mut text = "x\n".repeat((BLOCK - 10) / 2);
    text.push_str("😀 A!\r\nB!\rC!\n");
    text.push_str(&"z\r\n".repeat(BLOCK / 3));
    text.push_str("A!\r\nB!\rC!\n");
    fs::write(&path, &text).unwrap();
    for (mode, query) in [
        (SearchMode::Regex, r"^B!$"),
        (SearchMode::Regex, r"^C!$"),
        (SearchMode::Regex, r"A!\nB!\nC!"),
        (SearchMode::Regex, r"A!\r\nB!\rC!"),
        (SearchMode::Regex, r"\AB!"),
        (SearchMode::Regex, r"^A!"),
        (SearchMode::Literal, "A!\nB!\nC!"),
        (SearchMode::Extended, r"A!\nB!\nC!"),
    ] {
        let opts = SearchOptions {
            mode,
            match_case: true,
            ..Default::default()
        };
        let expected = find_all(&text, query, &opts).unwrap();
        if query != r"\AB!" {
            assert!(!expected.is_empty(), "{query}");
        }
        let mut paged = Vec::new();
        assert!(
            !search_file_stream(
                &path,
                query,
                &opts,
                None,
                &CancellationToken::new(),
                |report| {
                    paged.extend(report.hits.into_iter().flat_map(|file| file.matches));
                    true
                }
            )
            .unwrap()
        );
        assert_eq!(paged, expected, "{query}");
        let report = search_directory(dir.path(), query, &opts).unwrap();
        assert_eq!(report.files_scanned, 1);
        assert!(!report.truncated && report.skipped.is_empty());
        let directory: Vec<_> = report
            .hits
            .into_iter()
            .flat_map(|file| file.matches)
            .collect();
        assert_eq!(directory, expected, "{query}");
    }
}

#[test]
fn large_directory_files_distinguish_truncation_from_cancellation_and_fallback() {
    use otterdive_core::EncodingKind;
    use otterdive_core::fs::{encode_text, search_directory, search_directory_stream};
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("dense.txt");
    let opts = SearchOptions {
        match_case: true,
        ..Default::default()
    };
    fs::write(&path, "row hit\n".repeat(BLOCK / 8 + 1000)).unwrap();
    for cancel_early in [false, true] {
        let token = CancellationToken::new();
        let mut count = 0;
        let summary = search_directory_stream(dir.path(), "hit", &opts, &token, 137, |batch| {
            count += batch
                .hits
                .iter()
                .map(|file| file.matches.len())
                .sum::<usize>();
            !cancel_early
        })
        .unwrap();
        assert_eq!(count, if cancel_early { 128 } else { 137 });
        assert_eq!(summary.truncated, !cancel_early);
        assert_eq!(summary.cancelled, cancel_early);
        assert_eq!(summary.files_scanned, 1);
        assert_eq!(token.is_cancelled(), cancel_early);
    }
    let legacy = "a\n".repeat(BLOCK / 4) + "😀 hit";
    fs::write(&path, encode_text(&legacy, EncodingKind::Utf16Le).unwrap()).unwrap();
    let report = search_directory(dir.path(), "hit", &opts).unwrap();
    assert_eq!(report.files_scanned, 1);
    assert_eq!(report.hits[0].encoding, EncodingKind::Utf16Le);
    assert_eq!(report.hits[0].matches[0].column, 4);
}

#[test]
fn parallel_partitions_preserve_crlf_bom_unicode_and_order_before_rejecting_a_binary_tail() {
    let path = std::env::temp_dir().join(format!("otter-partitions-{}.txt", std::process::id()));
    let mut bytes = vec![0xef, 0xbb, 0xbf];
    bytes.extend_from_slice(b"hit\n");
    bytes.extend(std::iter::repeat_n(b'x', BLOCK - 5));
    bytes.extend_from_slice("\r\n😀 HIT\r".as_bytes());
    bytes.extend_from_slice(&b"...............\n".repeat(BLOCK / 16));
    bytes.extend_from_slice(b"hit");
    fs::write(&path, &bytes).unwrap();
    for mode in [SearchMode::Literal, SearchMode::Regex] {
        let mut hits = Vec::new();
        let options = SearchOptions {
            mode,
            ..Default::default()
        };
        search_file_stream(
            &path,
            "hit",
            &options,
            None,
            &CancellationToken::new(),
            |batch| {
                hits.extend(batch.hits.into_iter().flat_map(|h| h.matches));
                true
            },
        )
        .unwrap();
        let positions: Vec<_> = hits
            .iter()
            .map(|h| (h.line, h.column, h.range.start))
            .collect();
        assert_eq!(
            positions,
            [
                (1, 1, 0),
                (3, 4, BLOCK + 6),
                (BLOCK / 16 + 4, 1, bytes.len() - 6)
            ]
        );
    }
    bytes.push(0);
    fs::write(&path, &bytes).unwrap();
    let error = search_file_stream(
        &path,
        "hit",
        &SearchOptions::default(),
        None,
        &CancellationToken::new(),
        |_| panic!("binary file emitted text"),
    )
    .unwrap_err();
    assert!(error.to_string().contains("二进制"));
    fs::remove_file(path).unwrap();
}

#[test]
fn long_line_carries_literal_overlap_preview_and_utf16_end_across_a_window() {
    let path = std::env::temp_dir().join(format!("otter-window-{}.txt", std::process::id()));
    let needle = "a".repeat(3000);
    let text = format!("😀{}{}{}", "x".repeat(BLOCK - 8), needle, "x".repeat(BLOCK));
    fs::write(&path, &text).unwrap();
    let mut hits = Vec::new();
    search_file_stream(
        &path,
        &needle,
        &SearchOptions {
            match_case: true,
            ..Default::default()
        },
        None,
        &CancellationToken::new(),
        |batch| {
            hits.extend(batch.hits.into_iter().flat_map(|h| h.matches));
            true
        },
    )
    .unwrap();
    assert_eq!(hits.len(), 1);
    let h = &hits[0];
    assert_eq!(
        (h.line, h.column, h.end_position),
        (1, BLOCK - 5, Some((1, BLOCK - 5 + 3000)))
    );
    assert_eq!(h.matched_text.len(), 2048);
    assert_eq!(h.line_text_start_column, h.column - 1024);
    assert_eq!(h.line_text.len(), 4096);
    fs::remove_file(path).unwrap();
}

#[test]
fn word_lanes_match_scalar_breaks_for_all_alignments_and_high_bytes() {
    let mut bytes: Vec<_> = (0..=255).collect();
    bytes.extend_from_slice(b"\r\n\r\r\n\n\n\r\n\n\r\r\n\r");
    for start in 0..16 {
        for end in 256..=bytes.len() {
            let sample = &bytes[start..end];
            let scalar = sample
                .iter()
                .enumerate()
                .filter(|&(i, b)| {
                    *b == b'\r' || (*b == b'\n' && (i == 0 || sample[i - 1] != b'\r'))
                })
                .count();
            assert_eq!(count_line_breaks(sample), scalar);
        }
    }
    for (needle, text) in [("k", "k K K"), ("s", "s S ſ")] {
        assert_eq!(
            find_all(text, needle, &SearchOptions::default())
                .unwrap()
                .len(),
            3
        );
    }
}

#[test]
fn unbounded_regex_crosses_a_long_window_and_preserves_greed_and_unicode_whole_words() {
    let path = std::env::temp_dir().join(format!("otter-regex-window-{}.txt", std::process::id()));
    let text = format!(
        "😀 {} x{}xyz! ffX ffi ßX",
        "q".repeat(BLOCK - 10),
        "字".repeat(200_000)
    );
    fs::write(&path, &text).unwrap();
    for (query, whole_word) in [
        (r"x字+x", false),
        (r"x字+?字", false),
        (r"(?:f+X|ßX)", true),
        (r"字+x|xyz", false),
        (r"z[xy]*|ffX", false),
    ] {
        let options = SearchOptions {
            mode: SearchMode::Regex,
            match_case: true,
            whole_word,
            ..Default::default()
        };
        let reference = find_all(&text, query, &options).unwrap();
        assert!(!reference.is_empty());
        let mut hits = Vec::new();
        search_file_stream(
            &path,
            query,
            &options,
            None,
            &CancellationToken::new(),
            |batch| {
                hits.extend(batch.hits.into_iter().flat_map(|h| h.matches));
                true
            },
        )
        .unwrap();
        assert_eq!(hits.len(), reference.len(), "{query}");
        for (hit, expected) in hits.iter().zip(reference) {
            assert_eq!(hit.range, expected.range, "{query}");
            assert_eq!(
                (hit.line, hit.column),
                (expected.line, expected.column),
                "{query}"
            );
            if expected.matched_text.len() > 2048 {
                assert_eq!(
                    hit.end_position,
                    Some((1, hit.column + expected.matched_text.encode_utf16().count()))
                );
            }
        }
    }
    fs::remove_file(path).unwrap();
}

#[test]
fn missing_ascii_replace_query_still_reports_lossy_input() {
    let dir = tempfile::tempdir().unwrap();
    fs::write(dir.path().join("invalid.txt"), b"\xef\xbb\xbf\xff").unwrap();
    let (files, skipped) = otterdive_core::fs::preview_directory_replace(
        dir.path(),
        "absent",
        "new",
        &SearchOptions::default(),
    )
    .unwrap();
    assert!(files.is_empty());
    assert_eq!(skipped.len(), 1);
    assert!(skipped[0].contains("解码含有无效字符"));
}
