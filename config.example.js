// Copy this file to config.js and fill in your values.
// config.js is git-ignored so your key never lands in the repo.
//
// NOTE: config.js is served to the browser. Anything in it, including the
// API key, is visible to anyone who opens the site. Fine for local use; put
// the Claude calls behind a small backend before deploying publicly.

const CONFIG = {
  // Anthropic API key used for perspectives, sources, trending and the brief.
  apiKey: 'sk-ant-...',

  // Optional: override the model.
  // model: 'claude-sonnet-4-6',

  // Optional: POST endpoint for thumbs-up / thumbs-down feedback.
  // Receives { id, at, perspective, vote, topic, lens, range, country, title, note }.
  // A follow-up note re-sends the same id, so upsert by id.
  // feedbackEndpoint: 'https://example.com/api/feedback',

  // Optional: POST endpoint for daily-brief sign-ups. Receives
  // { action: 'subscribe', email, time, country, timezone, updatedAt }
  // or { action: 'unsubscribe', email }. Your backend sends the email.
  // digestEndpoint: 'https://example.com/api/digest',
};
