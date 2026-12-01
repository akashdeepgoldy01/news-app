// SACH — shared core
//
// Loaded by index.html, library.html and digest.html (after config.js,
// cache.js and countries.js). Holds everything more than one page needs:
// the Claude helper, storage, country / time-range / lens state, the trending
// feed loader, the library, feedback, the daily-digest sign-up, and the
// header + bottom nav.

// ── Safe localStorage (private windows can throw) ─────────────────
function lsGet(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}
function lsSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function lsRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

// ── Text / date helpers ───────────────────────────────────────────
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}
function escapeAttr(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function isoDate(d) {
  // Local calendar date, YYYY-MM-DD
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
// Removes citation markup the model sometimes writes inline when it uses
// web search, e.g. <cite index="12-2">…</cite>, keeping the text inside.
function cleanText(s) {
  return String(s ?? '')
    .replace(/<\/?cite\b[^>]*>/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

function fmtDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtShort(d) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function parseLooseDate(s) {
  // Accepts "YYYY-MM-DD", ISO strings and rss2json's "YYYY-MM-DD HH:MM:SS" (UTC)
  if (!s) return null;
  let str = String(s).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(str)) str = str.replace(' ', 'T') + 'Z';
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

// ── Model + search settings (from config.js) ──────────────────────
// Tasks: 'analysis' (perspectives), 'sources' (See Sources fallback),
// 'trending' (picking distinct headlines), 'digest' (Daily Brief).
const DEFAULT_MODEL = 'claude-haiku-5-5';

function cfg() { return typeof CONFIG !== 'undefined' ? CONFIG : {}; }

// Optional features, off unless switched on in config.js:
//   features: { lenses: true, dailyBrief: true }
const FEATURE_DEFAULTS = { lenses: false, dailyBrief: false, searchTrends: true };
function featureOn(name) {
  const f = cfg().features || {};
  return typeof f[name] === 'boolean' ? f[name] : !!FEATURE_DEFAULTS[name];
}

function modelFor(task) {
  const c = cfg();
  return (c.models && c.models[task]) || c.model || DEFAULT_MODEL;
}

// Web search on/off per task ('analysis', 'digest'); on unless set to false.
function searchEnabled(task) {
  const ws = cfg().webSearch;
  return !(ws && ws[task] === false);
}

function maxSearches(task) {
  const ws = cfg().webSearch || {};
  const n = task === 'digest' ? ws.maxSearchesPerDigest : ws.maxSearchesPerAnalysis;
  return Math.max(1, Number(n) || (task === 'digest' ? 6 : 3));
}

// The dynamic-filtering search tool needs Opus/Sonnet 4.6+ or Fable/Mythos;
// Haiku and older models use the basic tool.
function webSearchTool(model, maxUses) {
  const dynamic = /claude-(opus-(4-[6-9]|5)|sonnet-(4-6|5)|fable|mythos)/.test(model);
  return { type: dynamic ? 'web_search_20260209' : 'web_search_20250305', name: 'web_search', max_uses: maxUses };
}

// ── Streaming reader ──────────────────────────────────────────────
// Rebuilds the response from server-sent events and reports progress:
//   { type: 'search',  query }        a web search was issued
//   { type: 'results', results: [] }  its results arrived
//   { type: 'thinking' }              the model started reasoning
//   { type: 'text' }                  the model is writing its answer
async function readStream(res, onProgress) {
  const emit = p => { try { onProgress(p); } catch {} };
  const reader  = res.body.getReader();
  const decoder = new TextDecoder();
  const blocks  = [];
  const json    = {};      // block index -> partial tool-input JSON
  let buf = '', stopReason = null, usage = null;

  const handle = evt => {
    switch (evt.type) {
      case 'content_block_start': {
        const b = JSON.parse(JSON.stringify(evt.content_block || {}));
        blocks[evt.index] = b;
        if (b.type === 'server_tool_use' || b.type === 'tool_use') json[evt.index] = '';
        if (b.type === 'thinking' || b.type === 'redacted_thinking') emit({ type: 'thinking' });
        if (b.type === 'web_search_tool_result') emit({ type: 'results', results: Array.isArray(b.content) ? b.content : [] });
        break;
      }
      case 'content_block_delta': {
        const b = blocks[evt.index], d = evt.delta || {};
        if (!b) break;
        if (d.type === 'text_delta')            { b.text = (b.text || '') + d.text; emit({ type: 'text' }); }
        else if (d.type === 'input_json_delta') { json[evt.index] = (json[evt.index] || '') + d.partial_json; }
        else if (d.type === 'thinking_delta')   { b.thinking = (b.thinking || '') + d.thinking; }
        else if (d.type === 'signature_delta')  { b.signature = (b.signature || '') + d.signature; }
        else if (d.type === 'citations_delta')  { if (!Array.isArray(b.citations)) b.citations = []; b.citations.push(d.citation); }
        break;
      }
      case 'content_block_stop': {
        const b = blocks[evt.index];
        if (b && evt.index in json) {
          try { b.input = json[evt.index] ? JSON.parse(json[evt.index]) : {}; } catch { b.input = {}; }
          delete json[evt.index];
          if (b.type === 'server_tool_use' && b.name === 'web_search') emit({ type: 'search', query: b.input.query || '' });
        }
        break;
      }
      case 'message_delta':
        stopReason = evt.delta?.stop_reason ?? stopReason;
        usage = evt.usage || usage;
        break;
      case 'error':
        throw new Error(evt.error?.message || 'The response stream failed.');
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true }).replace(/\r/g, '');
    let i;
    while ((i = buf.indexOf('\n\n')) !== -1) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const data = chunk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
      if (!data) continue;
      let evt;
      try { evt = JSON.parse(data); } catch { continue; }
      handle(evt);
    }
  }
  return { content: blocks.filter(Boolean), stop_reason: stopReason, usage };
}

// ── Claude API helper ─────────────────────────────────────────────
// Returns the full response (all content blocks). Continues automatically
// when a long web-search turn pauses (stop_reason "pause_turn"). Pass
// onProgress to stream the response and get live progress events.
async function callClaudeRaw({ task, prompt, maxTokens, tools = null, onProgress = null }) {
  const c = cfg();
  if (!c.apiKey) {
    throw new Error('Missing config.js. Copy config.example.js to config.js and add your API key.');
  }
  const messages = [{ role: 'user', content: prompt }];
  let content = [];

  for (let turn = 0; turn < 4; turn++) {
    const body = { model: modelFor(task), max_tokens: maxTokens, messages };
    if (tools) body.tools = tools;
    if (c.effort) body.output_config = { effort: c.effort };
    if (onProgress) body.stream = true;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': c.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `API error ${res.status}`);
    }
    const data = onProgress ? await readStream(res, onProgress) : await res.json();
    content = content.concat(data.content || []);

    if (data.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: data.content });
      continue;
    }
    if (data.stop_reason === 'refusal') throw new Error('The model declined to analyze this topic.');
    if (data.stop_reason === 'max_tokens') throw new Error('The response was cut off. Try again.');
    return { content, stopReason: data.stop_reason, usage: data.usage };
  }
  throw new Error('The search took too long. Try again.');
}

// Text written after the last search (search answers arrive in several
// text blocks, split around citations).
function finalText(content) {
  let start = 0;
  content.forEach((b, i) => {
    if (b.type === 'server_tool_use' || b.type === 'web_search_tool_result') start = i + 1;
  });
  const text = content.slice(start).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  if (!text) throw new Error('No text response from Claude');
  return text;
}

async function callClaude(prompt, maxTokens, tools = null, task = 'analysis') {
  const { content } = await callClaudeRaw({ task, prompt, maxTokens, tools });
  return finalText(content);
}

// URLs the search actually returned, so links the model cites can be
// checked against them (no invented links).
function normalizeUrl(u) {
  try {
    const x = new URL(u);
    x.hash = '';
    return (x.host.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase();
  } catch { return String(u || '').toLowerCase(); }
}
function searchResults(content) {
  const map = new Map();
  content.forEach(b => {
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
      b.content.forEach(r => { if (r && r.url) map.set(normalizeUrl(r.url), r); });
    }
  });
  return map;
}

// Keep only references that came from the search and fall inside `win`.
function verifiedRefs(refs, found, win, limit = 2) {
  return (Array.isArray(refs) ? refs : [])
    .filter(r => r && r.url && r.title)
    .map(r => {
      const hit = found.get(normalizeUrl(r.url));
      if (!hit) return null;
      let date = parseLooseDate(r.date) ? r.date : null;
      if (!date && parseLooseDate(hit.page_age)) date = isoDate(parseLooseDate(hit.page_age));
      return date ? { title: r.title, url: hit.url, source: r.source || '', date } : null;
    })
    .filter(r => r && isWithinWindow(r.date, win))
    .slice(0, limit);
}

function extractJson(raw, open = '{') {
  const re = open === '[' ? /\[[\s\S]*\]/ : /\{[\s\S]*\}/;
  const m = raw.match(re);
  return JSON.parse(m ? m[0] : raw);
}

// POST to an optional backend endpoint named in config.js. Fire-and-forget.
function postIfConfigured(configKey, payload) {
  const url = typeof CONFIG !== 'undefined' && CONFIG[configKey];
  if (!url) return Promise.resolve(false);
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).then(r => r.ok).catch(() => false);
}
function hasEndpoint(configKey) {
  return !!(typeof CONFIG !== 'undefined' && CONFIG[configKey]);
}

// ── Country (COUNTRIES defined in countries.js) ───────────────────
const COUNTRY_LS_KEY  = 'trendingCountry';   // stored as a raw string (legacy)
const DEFAULT_COUNTRY = Object.keys(COUNTRIES)[0];

function getCountry() {
  try {
    const saved = localStorage.getItem(COUNTRY_LS_KEY);
    if (COUNTRIES[saved]) return saved;
  } catch {}
  return DEFAULT_COUNTRY;
}
function saveCountry(code) {
  try { localStorage.setItem(COUNTRY_LS_KEY, code); } catch {}
}

// ── Time ranges ───────────────────────────────────────────────────
// A range "state" is { key } or, for custom, { key: 'custom', from, to }
// with YYYY-MM-DD dates. It is persisted so the reader's choice sticks.
const RANGES = {
  '24h': { label: 'Last 24 Hours', days: 1 },
  '48h': { label: 'Last 48 Hours', days: 2 },
  '7d':  { label: 'Last 7 Days',   days: 7 },
  '30d': { label: 'Last 30 Days',  days: 30 },
};
const DEFAULT_RANGE = { key: '48h' };
const RANGE_LS_KEY  = 'sachRange';

function normalizeRange(r) {
  if (r && RANGES[r.key]) return { key: r.key };
  if (r && r.key === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(r.from) && /^\d{4}-\d{2}-\d{2}$/.test(r.to) && r.from <= r.to) {
    return { key: 'custom', from: r.from, to: r.to };
  }
  return { ...DEFAULT_RANGE };
}
function getRange()   { return normalizeRange(lsGet(RANGE_LS_KEY, DEFAULT_RANGE)); }
function saveRange(r) { lsSet(RANGE_LS_KEY, normalizeRange(r)); }

// Resolves a range state to concrete dates. Relative ranges are measured
// back from "now".
function rangeWindow(r) {
  r = normalizeRange(r);
  if (r.key === 'custom') {
    const from = new Date(r.from + 'T00:00:00');
    const to   = new Date(r.to   + 'T23:59:59');
    const days = Math.max(1, Math.round((to - from) / 86400000));
    const label = r.from === r.to ? fmtShort(from) : `${fmtShort(from)} – ${fmtShort(to)}`;
    return { key: `custom:${r.from}:${r.to}`, from, to, days, label, custom: true };
  }
  const def = RANGES[r.key];
  const to  = new Date();
  return { key: r.key, from: new Date(to.getTime() - def.days * 86400000), to, days: def.days, label: def.label, custom: false };
}

// Sources keep the 7-day freshness rule for short ranges; longer or custom
// ranges search inside the reader's own window.
function sourceWindow(r) {
  const w = rangeWindow(r);
  if (w.custom || w.days > 7) return w;
  const to = new Date();
  return { key: '7d', from: new Date(to.getTime() - 7 * 86400000), to, days: 7, label: 'Last 7 Days', custom: false };
}

function isWithinWindow(dateStr, win) {
  const d = parseLooseDate(dateStr);
  if (!d) return false;
  const slack = 86400000; // one day either side for time-zone drift
  return d.getTime() >= win.from.getTime() - slack && d.getTime() <= win.to.getTime() + slack;
}

// ── Lenses ────────────────────────────────────────────────────────
const LENSES = {
  default:    { label: 'Default',    focus: '' },
  economic:   { label: 'Economic',   focus: 'costs, incentives, markets, growth, jobs, and who gains or loses financially' },
  legal:      { label: 'Legal',      focus: 'law, constitutionality, precedent, rights, and the regulatory or judicial process' },
  ethical:    { label: 'Ethical',    focus: 'moral principles, fairness, harms and duties, and who bears responsibility' },
  historical: { label: 'Historical', focus: 'historical precedent, long-run context, and how comparable episodes played out' },
};

// ── References cache (CACHE_SEED + localStorage) ──────────────────
const REFS_LS_KEY = 'refsCache';

function readRefsCache() {
  const local = lsGet(REFS_LS_KEY, {});
  return { ...(typeof CACHE_SEED !== 'undefined' ? CACHE_SEED : {}), ...local };
}
function writeRefsCache(key, value) {
  const local = lsGet(REFS_LS_KEY, {});
  local[key] = value;
  lsSet(REFS_LS_KEY, local);
}
// "<topic>|<perspective>" for the default 7-day window (matches cache.js),
// with the window appended for longer / custom ranges.
function refsCacheKey(topic, perspective, win) {
  const base = `${topic.toLowerCase().trim()}|${perspective}`;
  return win && win.key !== '7d' ? `${base}|${win.key}` : base;
}

// ── Trending feeds ────────────────────────────────────────────────
// Short ranges (≤ 48h) use Google News section feeds (top, nation, world,
// business, sports). Longer and custom ranges use Google News search feeds
// with after:/before: operators so the pool actually covers the window.
// rss2json.com is a free RSS-to-JSON proxy (~10 items per feed).
// ── Story buckets ─────────────────────────────────────────────────
// The Google News sections shown as tabs above the trending stories.
// Capped at 5 buckets, 5 stories each.
const MAX_BUCKETS        = 5;
const STORIES_PER_BUCKET = 5;
const BUCKETS = [
  { id: 'top',      label: 'Top',      section: null,       query: 'news' },
  { id: 'nation',   label: 'Nation',   section: 'NATION',   query: 'national news' },
  { id: 'world',    label: 'World',    section: 'WORLD',    query: 'world news' },
  { id: 'business', label: 'Business', section: 'BUSINESS', query: 'business economy' },
  { id: 'sports',   label: 'Sports',   section: 'SPORTS',   query: 'sports' },
].slice(0, MAX_BUCKETS);

function bucketFeedUrl(countryCode, bucket, win) {
  const c  = COUNTRIES[countryCode];
  const qs = `hl=${c.lang}&gl=${c.locale}&ceid=${c.locale}:en`;
  if (!win.custom && win.days <= 2) {
    return bucket.section
      ? `https://news.google.com/rss/headlines/section/topic/${bucket.section}?${qs}`
      : `https://news.google.com/rss?${qs}`;
  }
  const after  = isoDate(win.from);
  const before = isoDate(new Date(win.to.getTime() + 86400000));
  const q = `${c.label} ${bucket.query} after:${after} before:${before}`;
  return `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&${qs}`;
}

function buildFeedUrls(countryCode, win) {
  return BUCKETS.map(b => bucketFeedUrl(countryCode, b, win));
}

// Image for a feed item, when the feed carries one (Google News rarely does).
function feedThumb(it) {
  const ok = u => typeof u === 'string' && /^https:\/\//.test(u) ? u : '';
  if (ok(it.thumbnail)) return it.thumbnail;
  const enc = it.enclosure || {};
  if (ok(enc.link) && (/^image\//.test(enc.type || '') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(enc.link))) return enc.link;
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(it.description || it.content || '');
  return m ? ok(m[1]) : '';
}

async function fetchFeed(rssUrl) {
  const apiUrl = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(rssUrl);
  const res = await fetch(apiUrl);
  if (!res.ok) return [];
  const data = await res.json();
  if (data.status !== 'ok' || !Array.isArray(data.items)) return [];
  return data.items
    .map(it => {
      const raw = (it.title || '').trim();
      const m   = raw.match(/\s+-\s+([^-]+)$/);   // "Headline - Outlet"
      return {
        title:  (m ? raw.slice(0, m.index) : raw).trim(),
        source: m ? m[1].trim() : (it.author || '').trim(),
        date:   parseLooseDate(it.pubDate),
        thumb:  feedThumb(it),
      };
    })
    .filter(it => it.title.length > 0);
}

function timeAgo(d) {
  const t = d ? new Date(d).getTime() : NaN;
  if (isNaN(t)) return '';
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 60)   return `${Math.max(1, mins)}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  const days = Math.round(mins / 1440);
  return days < 30 ? `${days}d ago` : fmtShort(t);
}

// Trending stories per bucket: fetch each section, then ONE Claude call
// picks up to 5 distinct, most significant stories in every bucket.
// Cached for 15 minutes per country + time window.
const TRENDING_TTL_MS = 15 * 60000;

async function loadTrendingBuckets(countryCode, win) {
  const cacheKey = `sachTrending:${countryCode}:${win.key}`;
  const cached = lsGet(cacheKey, null);
  if (cached && Date.now() - cached.at < TRENDING_TTL_MS && Array.isArray(cached.buckets) && cached.buckets.length) {
    return cached.buckets;
  }

  // Google Trends "Trending now" only covers about the last day, so it is
  // used for the 24h / 48h ranges only. Failure just means no badges.
  const useTrends = featureOn('searchTrends') && !win.custom && win.days <= 2;
  const [lists, trends] = await Promise.all([
    Promise.all(BUCKETS.map(b => fetchFeed(bucketFeedUrl(countryCode, b, win)).catch(() => []))),
    useTrends ? fetchTrends(countryCode).catch(() => []) : Promise.resolve([]),
  ]);
  const slack = 86400000;
  const buckets = BUCKETS.map((b, i) => {
    const seen  = new Set();
    const items = lists[i].filter(it => !seen.has(it.title) && seen.add(it.title));
    const inWin = items.filter(it => !it.date ||
      (it.date.getTime() >= win.from.getTime() - slack && it.date.getTime() <= win.to.getTime() + slack));
    return { id: b.id, label: b.label, items: inWin.length >= 3 ? inWin : items };
  }).filter(b => b.items.length);
  if (!buckets.length) throw new Error('No headlines available');

  const picked = await pickPerBucket(buckets, COUNTRIES[countryCode].label, trends);
  const result = picked.map(b => ({
    id: b.id, label: b.label,
    stories: b.stories.map(s => ({ ...s, date: s.date ? s.date.toISOString() : null })),
  }));
  lsSet(cacheKey, { at: Date.now(), buckets: result });
  return result;
}

async function pickPerBucket(buckets, countryLabel, trends = []) {
  let n = 0;
  const numbered = buckets.map(b => ({ ...b, nums: b.items.map(() => ++n) }));
  const listed = numbered.map(b =>
    `${b.label.toUpperCase()}:\n` + b.items.map((it, i) => `${b.nums[i]}. ${it.title}`).join('\n')
  ).join('\n\n');

  const hasTrends = trends.length > 0;
  const trendBlock = hasTrends ? `

TRENDING GOOGLE SEARCHES in ${countryLabel} right now (what people are searching for):
${trends.map((t, i) => `T${i + 1}. ${t.title}`).join('\n')}` : '';

  const trendRules = hasTrends ? `
When a significant news story matches a trending search, favor it. Ignore searches that are not news (sports fixtures you can't match to a headline, celebrities, exam results, weather) unless a headline is clearly about them.
Also include "searched": a list of [headlineNumber, trendNumber] pairs for headlines you picked that are clearly about a trending search (same story, not just the same broad topic). Use the number without the "T".` : '';

  const prompt = `Below are headlines from ${countryLabel}'s Google News, grouped into sections and listed in Google's ranking order.

For EACH section, pick up to ${STORIES_PER_BUCKET} headlines about DISTINCT stories (no two about the same event or narrow subject). Prefer the most significant and newsworthy stories; Google's order is a useful signal of importance.${trendRules}

Return ONLY a JSON object mapping each section name (lowercase) to an array of headline numbers in priority order${hasTrends ? ', plus the "searched" list' : ''}. No explanation, no markdown.
Example: {"${numbered.map(b => b.id).join('": [1, 2], "')}": [3, 4]${hasTrends ? ', "searched": [[1, 2]]' : ''}}

${listed}${trendBlock}`;

  let parsed = {};
  try {
    parsed = extractJson(await callClaude(prompt, 2000, null, 'trending'));
  } catch {}

  // headline number -> matching trend
  const searched = new Map();
  (Array.isArray(parsed.searched) ? parsed.searched : []).forEach(pair => {
    if (!Array.isArray(pair)) return;
    const t = trends[Number(String(pair[1]).replace(/^T/i, '')) - 1];
    if (t && Number.isInteger(Number(pair[0]))) searched.set(Number(pair[0]), t);
  });

  return numbered.map(b => {
    const picks = Array.isArray(parsed[b.id]) ? parsed[b.id] : [];
    const chosen = [...new Set(picks.map(Number))]
      .filter(num => b.nums.includes(num))
      .slice(0, STORIES_PER_BUCKET);
    const nums = chosen.length ? chosen : b.nums.slice(0, STORIES_PER_BUCKET);
    const stories = nums.map(num => {
      const it = b.items[b.nums.indexOf(num)];
      const t = searched.get(num);
      return t ? { ...it, trend: t.title, thumb: it.thumb || t.thumb || '' } : it;
    });
    return { id: b.id, label: b.label, stories };
  });
}

// Google Trends "Trending now" searches for a country (unofficial feed).
async function fetchTrends(countryCode) {
  const c = COUNTRIES[countryCode];
  const items = await fetchFeed(`https://trends.google.com/trending/rss?geo=${c.locale}`);
  return items.slice(0, 20).map(it => ({ title: it.title, thumb: it.thumb || '' }));
}

// Merged, de-duplicated headline pool for a country + window.
async function loadHeadlinePool(countryCode, win) {
  const lists = await Promise.all(buildFeedUrls(countryCode, win).map(u => fetchFeed(u).catch(() => [])));
  const seen = new Set();
  const all  = [];
  for (const list of lists) {
    for (const it of list) {
      if (!seen.has(it.title)) { seen.add(it.title); all.push(it); }
    }
  }
  // Drop items we know fall outside the window; keep undated ones.
  const slack = 86400000;
  const inWindow = all.filter(it => !it.date ||
    (it.date.getTime() >= win.from.getTime() - slack && it.date.getTime() <= win.to.getTime() + slack));
  return (inWindow.length >= 5 ? inWindow : all).map(it => it.title);
}

// Ask Claude to pick `n` topically distinct headlines. Returns the original
// strings (by index) so they are never rewritten. Falls back to the first n.
async function pickDistinctHeadlines(headlines, n, countryLabel) {
  const listed = headlines.map((h, i) => `${i + 1}. ${h}`).join('\n');
  const example = Array.from({ length: n }, (_, i) => i * 4 + 3).join(', ');
  const prompt = `Below are ${headlines.length} news headlines from ${countryLabel}'s Google News feed, listed by rank.

Pick exactly ${n} headlines that represent DISTINCT topics. No two picks should cover the same story, event, or narrow subject. Favor topical variety across politics, economy, sports, society, world news, and technology.

Return ONLY a JSON array of ${n} integers (headline numbers, 1-${headlines.length}) in order of priority. No explanation, no markdown.

Headlines:
${listed}

Output format: [${example}]`;

  try {
    const raw   = await callClaude(prompt, 2000, null, 'trending');
    const match = raw.match(/\[[\d,\s]+\]/);
    if (!match) throw new Error('No indices array in response');
    const picked = [...new Set(JSON.parse(match[0]))]
      .map(i => headlines[i - 1])
      .filter(h => typeof h === 'string' && h.length > 0);
    return picked.length >= n ? picked.slice(0, n) : headlines.slice(0, n);
  } catch {
    return headlines.slice(0, n);
  }
}

// ── Library (saved analyses) ──────────────────────────────────────
// Each entry is a full analysis snapshot so it reopens exactly as it was:
// { id, savedAt, createdAt, topic, lens, range:{key,from?,to?,label},
//   country, mainstream:{title,summary,shift?}, contrarian:{…},
//   refs:{ ms: [..]|null, ct: [..]|null } }
const LIB_LS_KEY = 'sachLibrary';

function analysisKey(a) {
  const r = a.range || {};
  return [a.topic.toLowerCase().trim(), a.lens || 'default', r.key, r.from || '', r.to || '', a.country || ''].join('|');
}
function libraryAll() {
  const all = lsGet(LIB_LS_KEY, []);
  return Array.isArray(all) ? all : [];
}
function libraryFind(a) {
  const k = analysisKey(a);
  return libraryAll().find(x => analysisKey(x) === k) || null;
}
function libraryGet(id) {
  return libraryAll().find(x => x.id === id) || null;
}
function librarySave(a) {
  const k   = analysisKey(a);
  const all = libraryAll().filter(x => analysisKey(x) !== k);
  const entry = {
    ...JSON.parse(JSON.stringify(a)),
    id: a.id || ('a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
    savedAt: new Date().toISOString(),
  };
  all.unshift(entry);
  lsSet(LIB_LS_KEY, all);
  return entry;
}
// Refresh a saved entry in place (e.g. after its sources load).
function libraryUpdate(a) {
  const k   = analysisKey(a);
  const all = libraryAll();
  const i   = all.findIndex(x => analysisKey(x) === k);
  if (i === -1) return false;
  all[i] = { ...all[i], refs: JSON.parse(JSON.stringify(a.refs || {})) };
  lsSet(LIB_LS_KEY, all);
  return true;
}
function libraryRemove(id) {
  lsSet(LIB_LS_KEY, libraryAll().filter(x => x.id !== id));
}

function analysisMeta(a) {
  const parts = [];
  if (a.lens && a.lens !== 'default' && LENSES[a.lens]) parts.push(`${LENSES[a.lens].label} lens`);
  if (a.range?.label) parts.push(a.range.label);
  if (a.country && COUNTRIES[a.country]) parts.push(COUNTRIES[a.country].label);
  return parts.join(' · ');
}

// ── Quality feedback ──────────────────────────────────────────────
// Stored locally (last 200) and, if CONFIG.feedbackEndpoint is set, POSTed
// there. A later note for the same vote re-sends the entry with its id so a
// backend can upsert.
const FEEDBACK_LS_KEY = 'sachFeedback';

function recordFeedback(entry) {
  const full = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), ...entry };
  const all  = lsGet(FEEDBACK_LS_KEY, []);
  all.push(full);
  lsSet(FEEDBACK_LS_KEY, all.slice(-200));
  postIfConfigured('feedbackEndpoint', full);
  return full.id;
}
function updateFeedback(id, patch) {
  const all = lsGet(FEEDBACK_LS_KEY, []);
  const i = all.findIndex(x => x.id === id);
  if (i === -1) return;
  all[i] = { ...all[i], ...patch };
  lsSet(FEEDBACK_LS_KEY, all);
  postIfConfigured('feedbackEndpoint', all[i]);
}

// ── Daily digest sign-up ──────────────────────────────────────────
// Preferences are kept locally and, if CONFIG.digestEndpoint is set, POSTed
// to a backend that sends the email. Without an endpoint the brief is still
// available every day at digest.html.
const DIGEST_LS_KEY      = 'sachDigestPrefs';
const DIGEST_DISMISS_KEY = 'sachDigestNudgeDismissed';
const ANALYSIS_COUNT_KEY = 'sachAnalysisCount';

function getDigestPrefs() { return lsGet(DIGEST_LS_KEY, null); }
function bumpAnalysisCount() {
  const n = (Number(lsGet(ANALYSIS_COUNT_KEY, 0)) || 0) + 1;
  lsSet(ANALYSIS_COUNT_KEY, n);
  return n;
}
function shouldNudgeDigest() {
  if (!featureOn('dailyBrief')) return false;
  return (Number(lsGet(ANALYSIS_COUNT_KEY, 0)) || 0) >= 3 && !getDigestPrefs() && !lsGet(DIGEST_DISMISS_KEY, false);
}
function dismissDigestNudge() { lsSet(DIGEST_DISMISS_KEY, true); }

function openDigestModal(onSaved) {
  closeDigestModal();
  const prefs   = getDigestPrefs() || {};
  const country = prefs.country || getCountry();
  const options = Object.entries(COUNTRIES)
    .map(([code, c]) => `<option value="${code}" ${code === country ? 'selected' : ''}>${escapeHtml(c.label)}</option>`)
    .join('');
  const inputCls = 'w-full bg-surface-container-highest rounded-lg border-0 border-b-2 border-transparent focus:border-outline focus:ring-0 font-body text-base px-4 py-3';

  const wrap = document.createElement('div');
  wrap.id = 'digest-modal';
  wrap.className = 'fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4';
  wrap.innerHTML = `
    <div class="absolute inset-0 bg-on-surface/20" data-close></div>
    <form id="digest-form" novalidate role="dialog" aria-modal="true" aria-labelledby="digest-title"
          class="relative w-full max-w-md bg-surface-container-lowest rounded-2xl editorial-shadow p-7 sm:p-9">
      <button type="button" data-close aria-label="Close" class="absolute top-4 right-4 p-1 text-outline hover:text-on-surface transition-colors">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
      <p class="font-label text-[10px] font-bold uppercase tracking-[0.2em] text-primary mb-3">The Daily Brief</p>
      <h3 id="digest-title" class="font-headline text-3xl leading-tight text-on-surface mb-3">Three stories. Both sides. <span class="italic">Every morning.</span></h3>
      <p class="font-body text-sm text-on-surface-variant leading-relaxed mb-7">A plain letter with three of the day's trending stories, each with the mainstream and contrarian framing in about a hundred words. No tracking, no promotions.</p>

      <label class="block mb-5">
        <span class="block font-label text-[10px] font-bold uppercase tracking-[0.2em] text-outline mb-2">Email</span>
        <input name="email" type="email" required autocomplete="email" value="${escapeAttr(prefs.email || '')}" placeholder="you@example.com" class="${inputCls}">
      </label>
      <div class="grid grid-cols-2 gap-3 mb-6">
        <label class="block">
          <span class="block font-label text-[10px] font-bold uppercase tracking-[0.2em] text-outline mb-2">Deliver at</span>
          <input name="time" type="time" required value="${escapeAttr(prefs.time || '07:30')}" class="${inputCls}">
        </label>
        <label class="block">
          <span class="block font-label text-[10px] font-bold uppercase tracking-[0.2em] text-outline mb-2">Edition</span>
          <select name="country" class="${inputCls}">${options}</select>
        </label>
      </div>
      <p id="digest-error" class="hidden font-body text-sm mb-4" style="color:#9e3f4e"></p>
      <div class="flex items-center gap-3 flex-wrap">
        <button type="submit" class="px-6 py-3 rounded-md bg-primary text-on-primary font-label text-xs font-bold uppercase tracking-[0.2em] hover:opacity-90 transition-opacity">${prefs.email ? 'Update' : 'Get the brief'}</button>
        ${prefs.email ? '<button type="button" data-unsubscribe class="px-4 py-3 font-label text-xs font-bold uppercase tracking-[0.2em] text-on-surface-variant hover:text-on-surface transition-colors">Unsubscribe</button>' : ''}
      </div>
      <p id="digest-done" class="hidden font-body text-sm text-on-surface-variant mt-5 leading-relaxed"></p>
    </form>`;
  document.body.appendChild(wrap);

  const form = wrap.querySelector('#digest-form');
  const err  = wrap.querySelector('#digest-error');
  const done = wrap.querySelector('#digest-done');
  wrap.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeDigestModal));
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') closeDigestModal(); });

  wrap.querySelector('[data-unsubscribe]')?.addEventListener('click', () => {
    const old = getDigestPrefs();
    lsRemove(DIGEST_LS_KEY);
    if (old) postIfConfigured('digestEndpoint', { action: 'unsubscribe', email: old.email });
    closeDigestModal();
    onSaved && onSaved(null);
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!email || !form.email.checkValidity()) {
      err.textContent = 'Please enter a valid email address.';
      err.classList.remove('hidden');
      form.email.focus();
      return;
    }
    err.classList.add('hidden');
    const next = {
      email,
      time:     form.time.value || '07:30',
      country:  form.country.value,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      updatedAt: new Date().toISOString(),
    };
    lsSet(DIGEST_LS_KEY, next);
    const sent = await postIfConfigured('digestEndpoint', { action: 'subscribe', ...next });
    const when = `${next.time} (${next.timezone})`;
    done.innerHTML = sent || hasEndpoint('digestEndpoint')
      ? `You're on the list. The ${escapeHtml(COUNTRIES[next.country].label)} brief will arrive at ${escapeHtml(when)}.`
      : `Saved. Email delivery isn't switched on yet, so your brief will be waiting each morning on the <a href="digest.html" class="underline underline-offset-2 text-primary">Daily Brief</a> page.`;
    done.classList.remove('hidden');
    form.querySelector('button[type=submit]').textContent = 'Saved';
    onSaved && onSaved(next);
  });

  setTimeout(() => form.email.focus(), 0);
}
function closeDigestModal() {
  document.getElementById('digest-modal')?.remove();
}

// ── Toast ─────────────────────────────────────────────────────────
function toast(msg) {
  let el = document.getElementById('sach-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sach-toast';
    el.setAttribute('role', 'status');
    el.className = 'fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-10 z-[70] px-5 py-3 rounded-full bg-on-surface text-surface font-label text-xs font-semibold tracking-wide editorial-shadow transition-opacity duration-300 opacity-0 pointer-events-none';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.remove('opacity-0');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('opacity-0'), 2600);
}

// ── Header + bottom nav ───────────────────────────────────────────
const NAV_ITEMS = [
  { id: 'perspectives', href: 'index.html',   label: 'Perspectives', icon: 'visibility' },
  { id: 'brief',        href: 'digest.html',  label: 'Daily Brief',  icon: 'mail' },
  { id: 'library',      href: 'library.html', label: 'Library',      icon: 'bookmarks' },
];

function renderChrome(active) {
  const header = document.getElementById('site-header');
  if (header) {
    const items = NAV_ITEMS.filter(n => n.id !== 'brief' || featureOn('dailyBrief'));
    header.innerHTML = `
      <div class="flex items-center justify-between px-6 py-4 max-w-5xl mx-auto">
        <a href="library.html" title="Your library" class="font-headline italic text-2xl tracking-tight text-on-surface select-none hover:opacity-70 transition-opacity">SACH</a>
        <nav class="hidden md:flex items-center gap-8">
          <a href="onboarding.html" class="font-label text-xs uppercase tracking-widest text-on-surface-variant hover:text-primary transition-colors">Home</a>
          ${items.map(n => `
            <a href="${n.href}" ${n.id === active ? 'aria-current="page"' : ''}
               class="font-label text-xs uppercase tracking-widest transition-colors ${n.id === active ? 'font-bold text-primary' : 'text-on-surface-variant hover:text-primary'}">${n.label}</a>
          `).join('')}
        </nav>
      </div>`;
  }
  const bottom = document.getElementById('bottom-nav');
  if (bottom) {
    const item = (href, icon, label, on) => `
      <a href="${href}" ${on ? 'aria-current="page"' : ''}
         class="flex flex-col items-center gap-0.5 ${on ? 'text-primary' : 'text-on-surface-variant opacity-60 hover:opacity-100'} active:scale-90 transition-all duration-150">
        <span class="material-symbols-outlined text-[26px]">${icon}</span>
        <span class="font-label text-[10px] uppercase tracking-widest font-semibold">${label}</span>
      </a>`;
    bottom.innerHTML =
      item('onboarding.html', 'home', 'Home', false) +
      NAV_ITEMS.filter(n => n.id !== 'brief' || featureOn('dailyBrief'))
        .map(n => item(n.href, n.icon, n.id === 'brief' ? 'Brief' : n.label, n.id === active)).join('');
  }
}
