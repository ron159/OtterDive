use crate::app::{
    SearchReportDto, SearchRequest, search_options_from_request, search_report_to_dto,
};
use otterdive_core::{
    DirectorySearchReport, analyse::CancellationToken, fs::search_directory_stream,
    search::SearchMatcher,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{
    Arc, Mutex,
    atomic::{AtomicU64, Ordering},
};
use tauri::ipc::Channel;

#[derive(Default)]
pub struct SearchService {
    next_id: AtomicU64,
    runs: Arc<Mutex<HashMap<u64, CancellationToken>>>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchEvent {
    report: SearchReportDto,
    done: bool,
    cancelled: bool,
    truncated: bool,
    error: Option<String>,
}

struct PendingEvents<'a> {
    channel: &'a Channel<SearchEvent>,
    report: DirectorySearchReport,
    hits: usize,
    bytes: usize,
    first_hit: bool,
    last: std::time::Instant,
}
impl<'a> PendingEvents<'a> {
    fn new(channel: &'a Channel<SearchEvent>) -> Self {
        Self {
            channel,
            report: Default::default(),
            hits: 0,
            bytes: 0,
            first_hit: true,
            last: std::time::Instant::now(),
        }
    }
    fn push(&mut self, batch: DirectorySearchReport) -> bool {
        self.report.files_scanned = batch.files_scanned;
        self.report.elapsed_ms = batch.elapsed_ms;
        for file in batch.hits {
            self.hits += file.matches.len();
            self.bytes += file
                .matches
                .iter()
                .map(|m| m.line_text.len() + m.matched_text.len())
                .sum::<usize>();
            if let Some(last) = self.report.hits.last_mut().filter(|f| f.path == file.path) {
                last.matches.extend(file.matches);
            } else {
                self.report.hits.push(file);
            }
        }
        self.report.skipped.extend(batch.skipped);
        if self.first_hit && self.hits > 0 {
            self.first_hit = false;
            return self.flush();
        }
        if self.hits >= 512 || self.bytes >= 512 * 1024 || self.last.elapsed().as_millis() >= 50 {
            return self.flush();
        }
        true
    }
    fn flush(&mut self) -> bool {
        self.last = std::time::Instant::now();
        self.hits = 0;
        self.bytes = 0;
        self.channel
            .send(SearchEvent {
                report: search_report_to_dto(std::mem::take(&mut self.report)),
                done: false,
                cancelled: false,
                truncated: false,
                error: None,
            })
            .is_ok()
    }
}

#[tauri::command]
pub fn start_workspace_search(
    request: SearchRequest,
    on_event: Channel<SearchEvent>,
    service: tauri::State<'_, SearchService>,
) -> Result<u64, String> {
    let id = service.next_id.fetch_add(1, Ordering::Relaxed) + 1;
    let cancel = CancellationToken::new();
    service
        .runs
        .lock()
        .map_err(|e| e.to_string())?
        .insert(id, cancel.clone());
    let runs = service.runs.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let options = search_options_from_request(&request);
        let mut pending = PendingEvents::new(&on_event);
        let outcome = search_directory_stream(
            &request.root,
            &request.query,
            &options,
            &cancel,
            otterdive_core::fs::MAX_DIRECTORY_MATCHES,
            |batch| pending.push(batch),
        );
        let mut event = SearchEvent {
            report: search_report_to_dto(pending.report),
            done: true,
            cancelled: cancel.is_cancelled(),
            truncated: false,
            error: None,
        };
        match outcome {
            Ok(summary) => {
                event.cancelled = summary.cancelled;
                event.truncated = summary.truncated;
                event.report.files_scanned = summary.files_scanned;
                event.report.elapsed_ms = summary.elapsed_ms;
            }
            Err(error) => event.error = Some(error.to_string()),
        }
        let _ = on_event.send(event);
        if let Ok(mut runs) = runs.lock() {
            runs.remove(&id);
        }
    });
    Ok(id)
}

#[tauri::command]
pub fn cancel_workspace_search(
    run_id: u64,
    service: tauri::State<'_, SearchService>,
) -> Result<(), String> {
    if let Some(cancel) = service.runs.lock().map_err(|e| e.to_string())?.get(&run_id) {
        cancel.cancel();
    }
    Ok(())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentSearchSource {
    path: String,
    encoding: String,
    revision: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentSearchRequest {
    documents: Vec<DocumentSearchSource>,
    options: SearchRequest,
}
#[tauri::command]
pub fn start_document_search(
    request: DocumentSearchRequest,
    on_event: Channel<SearchEvent>,
    service: tauri::State<'_, SearchService>,
) -> Result<u64, String> {
    let id = service.next_id.fetch_add(1, Ordering::Relaxed) + 1;
    let cancel = CancellationToken::new();
    service
        .runs
        .lock()
        .map_err(|e| e.to_string())?
        .insert(id, cancel.clone());
    let runs = service.runs.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let options = search_options_from_request(&request.options);
        let mut pending = PendingEvents::new(&on_event);
        let matcher =
            SearchMatcher::new(&request.options.query, &options).map_err(|e| e.to_string());
        let mut truncated = false;
        let mut error = None;
        for source in request.documents {
            if cancel.is_cancelled() {
                break;
            }
            let path = std::path::Path::new(&source.path);
            let result =
                crate::file_revision::ensure_revision(path, &source.revision).and_then(|_| {
                    otterdive_core::fs::search_file_with_matcher(
                        path,
                        &request.options.query,
                        &options,
                        Some(crate::app::parse_encoding(&source.encoding)),
                        &cancel,
                        matcher.as_ref().map_err(Clone::clone)?,
                        |report| pending.push(report),
                    )
                    .map_err(|e| e.to_string())
                    .and_then(|limited| {
                        crate::file_revision::ensure_revision(path, &source.revision)?;
                        Ok(limited)
                    })
                });
            match result {
                Ok(limit) => truncated |= limit,
                Err(reason) => {
                    error = Some(reason);
                    break;
                }
            }
        }
        let _ = on_event.send(SearchEvent {
            report: search_report_to_dto(pending.report),
            done: true,
            cancelled: cancel.is_cancelled(),
            truncated,
            error,
        });
        if let Ok(mut runs) = runs.lock() {
            runs.remove(&id);
        }
    });
    Ok(id)
}
