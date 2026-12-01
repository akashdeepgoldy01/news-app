// References cache (seed)
//
// Pre-cached references for common queries to avoid web_search costs.
// Runtime entries (added when users click "See Sources") are stored
// in the browser's localStorage under the key 'refsCache' and merged
// at read time — this seed file is read-only.
//
// Format:
//   "<lowercased trimmed query>|<perspective>": [
//     { title, url, source, date (YYYY-MM-DD) },
//     ...
//   ]
// where <perspective> is either "ms" (mainstream) or "ct" (contrarian).

const CACHE_SEED = {
  // Add hand-curated entries here to ship with the app.
  // Example:
  // "iran war|ms": [
  //   { "title": "...", "url": "https://...", "source": "Reuters", "date": "2026-04-18" }
  // ],
};
