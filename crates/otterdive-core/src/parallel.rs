//! Bounded workers deliver each input's batches in input order. The consumer owns
//! global limits and can stop all workers by dropping their bounded channels.
use std::sync::mpsc::{SyncSender, sync_channel};

pub fn worker_count() -> usize {
    std::thread::available_parallelism().map_or(1, |n| n.get().min(8))
}

pub fn ordered<I, T, B>(
    items: I,
    workers: usize,
    process: impl Fn(T, &mut Vec<u8>, &mut dyn FnMut(B) -> bool) + Sync,
    mut consume: impl FnMut(B) -> bool,
) where
    I: IntoIterator<Item = T>,
    T: Send,
    B: Send,
{
    let mut items = items.into_iter();
    std::thread::scope(|scope| {
        let mut lanes = std::collections::VecDeque::new();
        for item in items.by_ref().take(workers) {
            let (jobs, input) = sync_channel(1);
            let (output, batches): (SyncSender<Option<B>>, _) = sync_channel(1);
            let process = &process;
            scope.spawn(move || {
                let mut buffer = Vec::new();
                for item in input {
                    process(item, &mut buffer, &mut |batch| {
                        output.send(Some(batch)).is_ok()
                    });
                    if output.send(None).is_err() {
                        break;
                    }
                }
            });
            jobs.send(item).unwrap();
            lanes.push_back((jobs, batches));
        }
        while let Some((jobs, batches)) = lanes.pop_front() {
            while let Some(batch) = batches
                .recv()
                .expect("worker ended before sending its batches")
            {
                if !consume(batch) {
                    return;
                }
            }
            if let Some(item) = items.next() {
                jobs.send(item).unwrap();
                lanes.push_back((jobs, batches));
            }
        }
    });
}

pub fn read_at(file: &std::fs::File, mut offset: u64, mut bytes: &mut [u8]) -> std::io::Result<()> {
    while !bytes.is_empty() {
        #[cfg(unix)]
        let read = std::os::unix::fs::FileExt::read_at(file, bytes, offset);
        #[cfg(windows)]
        let read = std::os::windows::fs::FileExt::seek_read(file, bytes, offset);
        match read {
            Ok(0) => return Err(std::io::ErrorKind::UnexpectedEof.into()),
            Ok(n) => {
                bytes = &mut bytes[n..];
                offset += n as u64;
            }
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        }
    }
    Ok(())
}
