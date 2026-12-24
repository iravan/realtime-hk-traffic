use crate::cache::Cache;
use serde_json::Value;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const HOLIDAY_URL: &str = "https://www.1823.gov.hk/common/ical/en.json";
const REFRESH_DEBOUNCE_SECS: u64 = 24 * 60 * 60;
const REFRESH_RETRY_DEBOUNCE_SECS: u64 = 60 * 60;
const STALE_REFRESH_TIMEOUT_SECS: u64 = 5;

static CACHE: Mutex<Option<(Instant, Vec<String>)>> = Mutex::new(None);

pub async fn fetch_holidays(http: &reqwest::Client, cache: Cache) -> Vec<String> {
    let key = "holidays:dates";
    let refresh_key = "holidays:refreshed";

    // In-memory cache first: avoid hitting the cache backend on every request while fresh.
    {
        let guard = CACHE.lock().unwrap();
        if let Some((saved_at, dates)) = guard.as_ref() {
            if !dates.is_empty() && saved_at.elapsed() < Duration::from_secs(REFRESH_DEBOUNCE_SECS)
            {
                return dates.clone();
            }
        }
    }

    // Cache backend next: return cached data if available, with a bounded inline
    // refresh once every 24h.
    let cached: Option<String> = cache.get(key).await;

    if let Some(body) = cached {
        if let Ok(dates) = serde_json::from_str::<Vec<String>>(&body) {
            if !dates.is_empty() {
                {
                    let mut guard = CACHE.lock().unwrap();
                    *guard = Some((Instant::now(), dates.clone()));
                }

                let needs_refresh = !cache.exists(refresh_key).await;

                if needs_refresh {
                    // Claim the refresh window with a shorter retry TTL first;
                    // refresh_holidays extends it to 24h on success.
                    let _ = cache
                        .set_ex(refresh_key, "1", REFRESH_RETRY_DEBOUNCE_SECS)
                        .await;

                    if let Ok(fresh) = tokio::time::timeout(
                        Duration::from_secs(STALE_REFRESH_TIMEOUT_SECS),
                        refresh_holidays(http, cache.clone()),
                    )
                    .await
                    {
                        if !fresh.is_empty() {
                            return fresh;
                        }
                    }
                }

                return dates;
            }
        }
    }

    // No cache: fetch synchronously.
    refresh_holidays(http, cache).await
}

async fn refresh_holidays(http: &reqwest::Client, cache: Cache) -> Vec<String> {
    let key = "holidays:dates";
    let refresh_key = "holidays:refreshed";

    let mut dates = Vec::new();
    for attempt in 0..3 {
        if attempt > 0 {
            tokio::time::sleep(std::time::Duration::from_secs(1)).await;
        }
        let result = match http.get(HOLIDAY_URL).send().await {
            Ok(response) if response.status().is_success() => {
                let text = response.text().await.unwrap_or_default();
                let text = text.trim_start_matches('\u{feff}');
                match serde_json::from_str::<Value>(text) {
                    Ok(data) => {
                        let mut d = Vec::new();
                        let events = data
                            .get("vcalendar")
                            .and_then(|v| v.get(0))
                            .and_then(|c| c.get("vevent"))
                            .and_then(|e| e.as_array())
                            .cloned()
                            .unwrap_or_default();
                        for event in events {
                            if let Some(dtstart) = event.get("dtstart") {
                                if let Some(date_str) = dtstart.get(0).and_then(|v| v.as_str()) {
                                    if date_str.len() == 8 {
                                        d.push(format!(
                                            "{}-{}-{}",
                                            &date_str[0..4],
                                            &date_str[4..6],
                                            &date_str[6..8]
                                        ));
                                    }
                                }
                            }
                        }
                        if !d.is_empty() {
                            d
                        } else {
                            continue;
                        }
                    }
                    Err(_) => continue,
                }
            }
            _ => continue,
        };
        dates = result;
        break;
    }

    // Never poison cache or memory with an empty list after transient upstream errors.
    if !dates.is_empty() {
        if let Ok(body) = serde_json::to_string(&dates) {
            let _ = cache.set(key, &body).await;
            let _ = cache
                .set_ex(refresh_key, "1", REFRESH_DEBOUNCE_SECS)
                .await;
        }

        let mut guard = CACHE.lock().unwrap();
        *guard = Some((Instant::now(), dates.clone()));
    }

    dates
}
