// Copy this file to config.js and fill in your API key.
// config.js is git-ignored so your key never lands in the repo.
//
// NOTE: config.js is served to the browser. Anything in it, including the
// API key, is visible to anyone who opens the site. Fine for local use; put
// the Claude calls behind a small backend before deploying publicly.

const CONFIG = {
  // Anthropic API key (console.anthropic.com → API Keys).
  apiKey: 'sk-ant-...',

  // Features you can switch on or off. Off by default.
  features: {
    lenses:     false,   // Economic / Legal / Ethical / Historical lens chips
    dailyBrief: false,   // Daily Brief page, nav link and sign-up prompt
    searchTrends: true,  // "Searched" badge on stories that match Google Trends searches
  },

  // Which Claude model each part of the app uses.
  // Haiku 5.5 is the cheapest ($0.10 / $0.50 per million tokens in / out).
  // To compare quality, try 'claude-sonnet-5-5' ($2 / $10) for analysis.
  models: {
    analysis: 'claude-haiku-5-5',   // the two perspectives (+ their sources)
    sources:  'claude-haiku-5-5',   // "See Sources" when an analysis has none stored
    trending: 'claude-haiku-5-5',   // picking 5 distinct trending headlines
    digest:   'claude-haiku-5-5',   // the Daily Brief
  },

  // Live web search, so perspectives reflect what was actually published
  // recently rather than the model's older training data.
  // Each search costs $0.01 on top of tokens.
  webSearch: {
    analysis: true,             // search before writing perspectives
    digest:   true,             // search before writing the Daily Brief
    maxSearchesPerAnalysis: 3,
    maxSearchesPerDigest:   6,
  },

  // Optional: reasoning effort for every call: 'low' | 'medium' | 'high'.
  // Leave unset to use the model's default.
  // effort: 'medium',

  // Optional: POST endpoint for thumbs-up / thumbs-down feedback.
  // Receives { id, at, perspective, vote, topic, lens, range, country, title, note }.
  // A follow-up note re-sends the same id, so upsert by id.
  // feedbackEndpoint: 'https://example.com/api/feedback',

  // Optional: POST endpoint for daily-brief sign-ups. Receives
  // { action: 'subscribe', email, time, country, timezone, updatedAt }
  // or { action: 'unsubscribe', email }. Your backend sends the email.
  // digestEndpoint: 'https://example.com/api/digest',
};
