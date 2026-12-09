use rusqlite::{Connection, OptionalExtension, params};
#[cfg(test)]
use std::path::Path;
use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;

const DATABASE_VERSION: i64 = 1;
const MAX_SESSION_BYTES: usize = 16 * 1024 * 1024;

#[derive(Debug)]
pub struct SessionStore {
    path: PathBuf,
    connection: OnceLock<Mutex<Connection>>,
    initializing: Mutex<()>,
}

impl SessionStore {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            connection: OnceLock::new(),
            initializing: Mutex::new(()),
        }
    }

    pub fn initialize(&self) -> Result<(), String> {
        if self.connection.get().is_some() {
            return Ok(());
        }
        let _init = self.initializing.lock().map_err(|e| e.to_string())?;
        if self.connection.get().is_some() {
            return Ok(());
        }
        if let Some(parent) = self.path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|error| format!("创建应用数据目录失败：{}：{error}", parent.display()))?;
        }

        let mut connection = self.open()?;
        let version = connection
            .pragma_query_value(None, "user_version", |row| row.get::<_, i64>(0))
            .map_err(database_error)?;

        match version {
            0 => {
                let transaction = connection.transaction().map_err(database_error)?;
                transaction
                    .execute_batch(
                        "CREATE TABLE session_state (
                            id INTEGER PRIMARY KEY CHECK (id = 1),
                            payload TEXT NOT NULL,
                            updated_at INTEGER NOT NULL DEFAULT (unixepoch())
                        );
                        PRAGMA user_version = 1;",
                    )
                    .map_err(database_error)?;
                transaction.commit().map_err(database_error)?;
            }
            DATABASE_VERSION => {}
            other => return Err(format!("不支持的会话数据库版本：{other}")),
        }

        let _ = self.connection.set(Mutex::new(connection));
        Ok(())
    }

    pub fn load(&self) -> Result<Option<String>, String> {
        let connection = self.connect()?;
        connection
            .query_row(
                "SELECT payload FROM session_state WHERE id = 1",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(database_error)
    }

    pub fn save(&self, payload: &str) -> Result<(), String> {
        if payload.len() > MAX_SESSION_BYTES {
            return Err(format!(
                "会话数据超过限制：{} bytes（最大 {} bytes）",
                payload.len(),
                MAX_SESSION_BYTES
            ));
        }
        validate_session_json(payload)
            .map_err(|error| format!("会话数据不是有效 JSON：{error}"))?;
        if !payload.trim_start().starts_with('{') {
            return Err("会话数据必须是 JSON 对象".to_owned());
        }

        let mut connection = self.connect()?;
        let transaction = connection.transaction().map_err(database_error)?;
        transaction
            .execute(
                "INSERT INTO session_state (id, payload, updated_at)
                 VALUES (1, ?1, unixepoch())
                 ON CONFLICT(id) DO UPDATE SET
                    payload = excluded.payload,
                    updated_at = excluded.updated_at",
                params![payload],
            )
            .map_err(database_error)?;
        transaction.commit().map_err(database_error)
    }

    #[cfg(test)]
    fn path(&self) -> &Path {
        &self.path
    }

    fn connect(&self) -> Result<MutexGuard<'_, Connection>, String> {
        self.initialize()?;
        self.connection
            .get()
            .unwrap()
            .lock()
            .map_err(|e| e.to_string())
    }

    fn open(&self) -> Result<Connection, String> {
        let connection = Connection::open(&self.path).map_err(database_error)?;
        connection
            .busy_timeout(Duration::from_secs(5))
            .map_err(database_error)?;
        connection
            .execute_batch(
                "PRAGMA journal_mode = WAL;
                 PRAGMA synchronous = NORMAL;
                 PRAGMA foreign_keys = ON;",
            )
            .map_err(database_error)?;
        Ok(connection)
    }
}

// Keep serde_json's normal string, number and recursion checks while discarding
// each value as soon as it has been parsed.
fn validate_session_json(payload: &str) -> Result<(), serde_json::Error> {
    use serde::de::{Deserialize, Deserializer, MapAccess, SeqAccess, Visitor};
    struct Discard;
    impl<'de> Deserialize<'de> for Discard {
        fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
            d.deserialize_any(Discard)
        }
    }
    impl<'de> Visitor<'de> for Discard {
        type Value = Self;
        fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
            f.write_str("a JSON value")
        }
        fn visit_unit<E>(self) -> Result<Self, E> {
            Ok(self)
        }
        fn visit_bool<E>(self, _: bool) -> Result<Self, E> {
            Ok(self)
        }
        fn visit_i64<E>(self, _: i64) -> Result<Self, E> {
            Ok(self)
        }
        fn visit_u64<E>(self, _: u64) -> Result<Self, E> {
            Ok(self)
        }
        fn visit_f64<E>(self, _: f64) -> Result<Self, E> {
            Ok(self)
        }
        fn visit_str<E>(self, _: &str) -> Result<Self, E> {
            Ok(self)
        }
        fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Self, A::Error> {
            while seq.next_element::<Discard>()?.is_some() {}
            Ok(self)
        }
        fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> Result<Self, A::Error> {
            while map.next_entry::<Discard, Discard>()?.is_some() {}
            Ok(self)
        }
    }
    serde_json::from_str::<Discard>(payload).map(|_| ())
}

fn database_error(error: rusqlite::Error) -> String {
    format!("会话数据库操作失败：{error}")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn test_store(name: &str) -> SessionStore {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock before Unix epoch")
            .as_nanos();
        SessionStore::new(std::env::temp_dir().join(format!(
            "otterdive-session-{name}-{}-{nonce}.db",
            std::process::id()
        )))
    }

    fn cleanup(store: &SessionStore) {
        for suffix in ["", "-shm", "-wal"] {
            let path = PathBuf::from(format!("{}{suffix}", store.path().display()));
            let _ = std::fs::remove_file(path);
        }
    }

    #[test]
    fn concurrent_initialization_opens_one_usable_database() {
        let store = test_store("parallel-init");
        std::thread::scope(|scope| {
            for _ in 0..8 {
                scope.spawn(|| store.save(r#"{"key":42}"#).unwrap());
            }
        });
        assert_eq!(store.load().unwrap().as_deref(), Some(r#"{"key":42}"#));
        let path = store.path().to_owned();
        drop(store);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn initializes_and_roundtrips_session() {
        let store = test_store("roundtrip");
        store.initialize().expect("initialize database");
        assert_eq!(store.load().expect("load empty database"), None);

        let first = r#"{"openFiles":["a.txt"],"activePath":"a.txt"}"#;
        store.save(first).expect("save first snapshot");
        assert_eq!(
            store.load().expect("load first snapshot").as_deref(),
            Some(first)
        );

        let second = r#"{"openFiles":[],"activePath":null}"#;
        store.save(second).expect("replace snapshot");
        assert_eq!(
            store.load().expect("load second snapshot").as_deref(),
            Some(second)
        );
        cleanup(&store);
    }

    #[test]
    fn rejects_invalid_session_payload() {
        let store = test_store("invalid");
        store.initialize().expect("initialize database");
        assert!(store.save("not json").is_err());
        assert!(store.save("[]").is_err());
        cleanup(&store);
    }
}
