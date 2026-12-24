use redis::aio::ConnectionManager;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;

const MAX_MEMORY_ENTRIES: usize = 4096;

#[derive(Clone)]
pub enum Cache {
    Redis(ConnectionManager),
    Memory(Arc<RwLock<HashMap<String, (String, Option<Instant>)>>>),
}

impl Cache {
    pub fn memory() -> Self {
        Self::Memory(Arc::new(RwLock::new(HashMap::new())))
    }

    pub async fn connect_from_env() -> Result<Self, String> {
        let redis_url = ["REDIS_URL", "KV_URL", "UPSTASH_REDIS_URL"]
            .into_iter()
            .find_map(|name| {
                std::env::var(name)
                    .ok()
                    .map(|value| value.trim().to_string())
                    .filter(|value| !value.is_empty())
            });
        let Some(redis_url) = redis_url else {
            eprintln!("no redis url in the environment; using in-memory TTL cache");
            return Ok(Self::memory());
        };
        // Do not print the URL: it carries the password.
        let client = redis::Client::open(redis_url)
            .map_err(|_| "redis url is invalid, refusing to start")?;
        // ConnectionManager retries forever, which on a platform looks like a server
        // that never starts listening. Bound startup and say why instead.
        let manager = match tokio::time::timeout(
            Duration::from_secs(5),
            client.get_connection_manager(),
        )
        .await
        {
            Ok(Ok(manager)) => manager,
            Ok(Err(error)) => {
                return Err(format!("redis is unreachable, refusing to start: {error}"));
            }
            Err(_) => {
                return Err("redis did not answer within 5s, refusing to start".to_string());
            }
        };
        Ok(Self::Redis(manager))
    }

    pub async fn get(&self, key: &str) -> Option<String> {
        match self {
            Self::Redis(conn) => {
                let mut conn = conn.clone();
                redis::cmd("GET")
                    .arg(key)
                    .query_async(&mut conn)
                    .await
                    .ok()
                    .flatten()
            }
            Self::Memory(store) => {
                let now = Instant::now();
                let expired = {
                    let guard = store.read().await;
                    match guard.get(key) {
                        Some((value, None)) => return Some(value.clone()),
                        Some((value, Some(deadline))) if *deadline > now => {
                            return Some(value.clone());
                        }
                        Some(_) => true,
                        None => false,
                    }
                };
                if expired {
                    store.write().await.remove(key);
                }
                None
            }
        }
    }

    pub async fn set(&self, key: &str, value: &str) -> Result<(), String> {
        match self {
            Self::Redis(conn) => {
                let mut conn = conn.clone();
                redis::cmd("SET")
                    .arg(key)
                    .arg(value)
                    .query_async::<()>(&mut conn)
                    .await
                    .map_err(|error| error.to_string())
            }
            Self::Memory(store) => {
                let mut guard = store.write().await;
                Self::prune_if_needed(&mut guard);
                guard.insert(key.to_string(), (value.to_string(), None));
                Ok(())
            }
        }
    }

    pub async fn set_ex(&self, key: &str, value: &str, ttl_secs: u64) -> Result<(), String> {
        match self {
            Self::Redis(conn) => {
                let mut conn = conn.clone();
                redis::cmd("SET")
                    .arg(key)
                    .arg(value)
                    .arg("EX")
                    .arg(ttl_secs)
                    .query_async::<()>(&mut conn)
                    .await
                    .map_err(|error| error.to_string())
            }
            Self::Memory(store) => {
                let mut guard = store.write().await;
                Self::prune_if_needed(&mut guard);
                let deadline = Instant::now() + Duration::from_secs(ttl_secs);
                guard.insert(key.to_string(), (value.to_string(), Some(deadline)));
                Ok(())
            }
        }
    }

    pub async fn exists(&self, key: &str) -> bool {
        match self {
            Self::Redis(conn) => {
                let mut conn = conn.clone();
                redis::cmd("EXISTS")
                    .arg(key)
                    .query_async::<i64>(&mut conn)
                    .await
                    .unwrap_or(0)
                    != 0
            }
            Self::Memory(store) => {
                let now = Instant::now();
                let guard = store.read().await;
                match guard.get(key) {
                    Some((_, None)) => true,
                    Some((_, Some(deadline))) => *deadline > now,
                    None => false,
                }
            }
        }
    }

    fn prune_if_needed(map: &mut HashMap<String, (String, Option<Instant>)>) {
        if map.len() < MAX_MEMORY_ENTRIES {
            return;
        }
        let now = Instant::now();
        map.retain(|_, (_, deadline)| deadline.map_or(true, |d| d > now));
        if map.len() >= MAX_MEMORY_ENTRIES {
            // Drop expiring entries first if still full under heavy load.
            map.retain(|_, (_, deadline)| deadline.is_none());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn memory_cache_respects_ttl_and_exists() {
        let cache = Cache::memory();
        assert!(!cache.exists("k").await);
        cache.set_ex("k", "v", 60).await.unwrap();
        assert!(cache.exists("k").await);
        assert_eq!(cache.get("k").await.as_deref(), Some("v"));

        cache.set_ex("expired", "old", 0).await.unwrap();
        assert!(!cache.exists("expired").await);
        assert_eq!(cache.get("expired").await, None);
    }
}
