//! cargo run -p otterdive-core --release --offline --example perf_comprehensive
use otterdive_core::{
    SearchMode, SearchOptions, analyse::*, fs::search_file_stream, search_directory,
};
use std::{collections::HashMap, error::Error, fs, io::Write, time::Instant};

fn main() -> Result<(), Box<dyn Error>> {
    // Isolate streaming for peak-RSS measurements, including the 2 GiB limit.
    let args: Vec<_> = std::env::args().skip(1).collect();
    let stream_mib = match args.as_slice() {
        [] => None,
        [flag, size] if flag == "--stream-mib" => Some(size.parse::<usize>()?),
        _ => return Err("usage: perf_comprehensive [--stream-mib 4..2048]".into()),
    };
    if stream_mib.is_some_and(|size| !(4..=2048).contains(&size)) {
        return Err("stream size must be 4..2048 MiB".into());
    }
    if stream_mib.is_none() {
        perf_smoke::run()?;
    }
    let dir = tempfile::tempdir()?;
    let path = dir.path().join("large.txt");
    let mut file = fs::File::create(&path)?;
    let block = b"ordinary record xxxxxxxxxxxxxx\r\n".repeat(32768);
    assert_eq!(block.len(), 1024 * 1024);
    let mib = stream_mib.unwrap_or(200);
    for _ in 0..mib - usize::from(stream_mib.is_some()) {
        file.write_all(&block)?;
    }
    let tail = "甲😀 TAIL_MARKER\r\n".as_bytes();
    if stream_mib.is_some() {
        file.write_all(&block[..block.len() - tail.len()])?;
    }
    file.write_all(tail)?;
    drop(file);
    let cancel = CancellationToken::new();
    for (label, query, mode, match_case, expected) in [
        ("literal_cs", "TAIL_MARKER", SearchMode::Literal, true, 1),
        ("literal_ci", "tail_marker", SearchMode::Literal, false, 1),
        ("regex", "TAIL_[A-Z]+", SearchMode::Regex, true, 1),
        ("missing", "ABSENT", SearchMode::Literal, true, 0),
        ("dense", "record", SearchMode::Literal, true, 100_000),
    ] {
        let started = Instant::now();
        let mut count = 0;
        let truncated = search_file_stream(
            &path,
            query,
            &SearchOptions {
                mode,
                match_case,
                ..Default::default()
            },
            None,
            &cancel,
            |batch| {
                count += batch.hits.iter().map(|f| f.matches.len()).sum::<usize>();
                true
            },
        )?;
        assert_eq!((count, truncated), (expected, expected == 100_000));
        println!(
            "stream_{mib}mib_{label}_ms={:.3} hits={count}",
            started.elapsed().as_secs_f64() * 1000.
        );
    }
    if stream_mib.is_some() {
        return Ok(());
    }
    let workspace = dir.path().join("workspace");
    fs::create_dir(&workspace)?;
    for i in 0..2400 {
        fs::write(
            workspace.join(format!("file{i}.txt")),
            if i % 16 == 0 {
                "needle\nneedle\n"
            } else {
                "unrelated\n"
            },
        )?;
    }
    let started = Instant::now();
    let report = search_directory(&workspace, "needle", &SearchOptions::default())?;
    assert_eq!((report.files_scanned, report.hits.len()), (2400, 150));
    println!(
        "workspace_2400_ms={:.3}",
        started.elapsed().as_secs_f64() * 1000.
    );
    let mut text = String::with_capacity(100 * 1024 * 1024);
    for _ in 0..100 {
        text.push_str("ERROR\n");
        text.push_str(&"ordinary record\n".repeat((1024 * 1024 - 6) / 16));
        while text.len() % (1024 * 1024) != 0 {
            text.push(' ');
        }
    }
    let mut pattern = AnalysePattern {
        id: 1,
        search_text: "ERROR".into(),
        match_case: true,
        ..Default::default()
    };
    let engine = AnalyseEngine::default();
    let started = Instant::now();
    let previous = engine.run_with_pattern_results(
        AnalyseRunInput {
            run_id: 1,
            document_id: 1,
            document_revision: 1,
            pattern_revision: 1,
            text: &text,
            patterns: std::slice::from_ref(&pattern),
        },
        &cancel,
    )?;
    assert_eq!(previous.result.total_matches, 100);
    println!(
        "analyse_cold_ms={:.3}",
        started.elapsed().as_secs_f64() * 1000.
    );
    pattern.bold = true;
    let started = Instant::now();
    let update = engine.run_incremental(
        AnalyseRunInput {
            run_id: 2,
            document_id: 1,
            document_revision: 1,
            pattern_revision: 2,
            text: &text,
            patterns: &[pattern],
        },
        &previous,
        &HashMap::from([(1, 1)]),
        &cancel,
    )?;
    assert_eq!(update.result.total_matches, 100);
    println!(
        "analyse_incremental_ms={:.3}",
        started.elapsed().as_secs_f64() * 1000.
    );
    Ok(())
}

mod perf_smoke {
    include!("perf_smoke.rs");
    pub(super) fn run() -> Result<(), Box<dyn std::error::Error>> {
        main()
    }
}
