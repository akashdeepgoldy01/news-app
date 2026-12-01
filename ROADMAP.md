# SACH — Roadmap

Three phases. Each item in *Grow* and *Scale* ties back to the core proposition from [MISSION.md](MISSION.md): help readers escape consensus gravity by giving them both sides of a story, with receipts.

---

## 🚀 Launch — Shipped

The foundation: a reader can land, pick a trending topic, read two perspectives, and verify them.

- **Onboarding flow** — 5-slide editorial carousel that frames the why (*"Don't get swayed by the popular narrative"*) before the first interaction.
- **Dual-view perspectives** — Mainstream Media + Contrarian View cards, side-by-side on desktop, chip-tabbed on mobile.
- **Live trending topics** — pulled from Google News RSS across 5 sections (top / nation / world / business / sports), merged and topic-deduplicated by Claude so the reader never sees five variants of the same story.
- **Trending-pill interaction** — tap a pill → populates search → auto-analyzes. One-tap UX.
- **Collapse / expand trending** — pills collapse after first use so the analysis gets attention; a single chip lets the reader reopen them.
- **Sticky search bar** — when scrolling through long results, the search + trending toggle stay pinned so the reader never loses context.
- **See Sources** — on-demand button per card surfaces 2 real references via live web search. Strict 7-day freshness cutoff. Results cached per-query so the second visit is free.
- **Country switcher** — India / United States / Europe, configured in [countries.js](countries.js), persisted to `localStorage`.
- **Editorial design system** — Newsreader serif + Public Sans, tonal layering, no loud dividers. Consistent across mobile and desktop.
- **References cache layer** — [cache.js](cache.js) seed + `localStorage` runtime, so popular queries are near-zero-cost to repeat.

---

## 🌱 Grow — What to build next

The reader has visited once. How do we make SACH a habit, not a one-off curiosity?

> **Status: built.** All six items below are implemented as a static front end ([sach.js](sach.js), [share.js](share.js), [library.html](library.html), [digest.html](digest.html)). Two pieces need a backend to be complete: sending the digest **email** and collecting **feedback** centrally. Both POST to optional endpoints set in `config.js` (see [config.example.js](config.example.js)); without them, sign-ups and feedback are kept on the reader's device and the brief is read at `digest.html`.

### 1. Topic history & bookmarks
A "Save" affordance on each analysis. A simple page listing topics the reader has explored, sorted by date.

- **Core proposition** — *Depth over speed.* Readers return to topics as stories evolve; bookmarks let SACH be a reference, not a moment.
- **Customer experience** — A small bookmark icon appears next to each topic's results. Tapping the SACH logo opens a minimal library view: italic Newsreader list of saved topics with dates. Tap one → the full saved analysis reopens exactly as it was.

### 2. Daily digest
An opt-in email with 3 pre-analyzed trending topics of the day, both sides condensed to ~100 words each, delivered at a time the reader chooses.

- **Core proposition** — *Respect the reader's time.* Brings SACH into the reader's routine without demanding they remember to visit.
- **Customer experience** — "Get the daily brief" prompt after the reader's 3rd analysis. Sets time + country preference. Email arrives as a plain-text editorial letter, not a marketing template. Each topic links back to the full SACH analysis.

### 3. Time-range selector
Today the trending pool is "Last 48 Hours." Add presets: 24 hours / 7 days / 30 days / custom.

- **Core proposition** — *Consensus gravity is a time-series phenomenon.* A story framed one way on day one is often reframed by day seven. This lets readers see the framing shift.
- **Customer experience** — The "LAST 48 HOURS" label in the header becomes tappable (same pattern as the country switcher). Popover offers presets. Picking "Last 30 days" lets the reader type a topic and get perspectives that explicitly note what changed over the window.

### 4. Custom lenses
Let the reader analyze a topic through a specific frame — *Economic*, *Legal*, *Ethical*, *Historical*, etc.

- **Core proposition** — Most disagreements aren't left-vs-right; they're "what's the right lens?" A free-trade story looks different through an economic lens than through a labor-ethics lens.
- **Customer experience** — Below the search bar, a subtle row of lens chips (*Default · Economic · Legal · Ethical · Historical*). Selecting one before searching colors both the Mainstream and Contrarian analyses. Defaults to none.

### 5. Quality feedback
A quiet thumbs-up / thumbs-down at the bottom of each perspective card.

- **Core proposition** — *Trust is earned.* Feedback calibrates prompts and surfaces when the contrarian view is strawmanned or the mainstream one is caricatured.
- **Customer experience** — No popups, no "rate us" nags. Just two small, muted icons. Clicking one either shows a thank-you state or opens a tiny "what was wrong?" textarea — optional. Silent on the back end; used to improve analyses over time.

### 6. Share card
Export any analysis as a square image — topic, both headlines, a visible watermark, a SACH URL.

- **Core proposition** — Organic reach. SACH wins when readers send a contrarian framing to someone who only saw the mainstream one.
- **Customer experience** — "Share" icon on the results page → taps open the native share sheet with a pre-rendered PNG + short link. On desktop, downloads the PNG. The image is editorial, not branded-loud: serif headline, muted SACH mark in the corner.

---

## 🏔️ Scale — Bigger bets

Once SACH is a daily tool for 10k+ readers, what moves the core proposition from *app* to *infrastructure*?

### 1. Browser extension
One-click analysis from any article on the open web. Right-click any headline → *See the other side in SACH*.

- **Core proposition** — Meet readers where news actually happens. Most people don't visit SACH.com; they read articles on NYT, BBC, Times of India. The extension embeds the counter-framing directly into their existing habit.
- **Customer experience** — Install once. While reading any article, a small unobtrusive SACH badge appears in the corner. Click it → side panel slides in with Mainstream and Contrarian cards about this exact story, plus live source links. Closes when the reader closes the tab.

### 2. Historical archive / time machine
For every topic ever analyzed, keep a rolling archive. Let readers scrub a timeline to see how the framing evolved day-by-day, week-by-week.

- **Core proposition** — *Consensus has a construction history.* Seeing it built in slow motion is the most powerful media-literacy tool imaginable. The Iran war wasn't framed this way three months ago.
- **Customer experience** — On any topic page, a secondary view labeled *Timeline*. Horizontal scrubber with dates. At each point: that day's Mainstream and Contrarian framings, along with the sources. Readers watch narratives tighten, pivot, or fracture in real time.

### 3. Publisher / newsroom partnerships
Work with news organizations to surface SACH's counter-framing inline with their own articles — or, inversely, to cite specific newsroom pieces as sources more prominently.

- **Core proposition** — Mainstream media isn't the adversary; *monoculture* is. A confident newsroom welcomes a "here's the strongest counter-view" widget because it signals intellectual honesty.
- **Customer experience** — Reader on a partner outlet sees a small *Hear the other side* affordance below the article. Tap → inline drawer with SACH's contrarian summary and sources. The partner outlet gets attribution when SACH cites their pieces in analyses of other topics.

### 4. Multi-language perspectives
Break the English-only bubble. A reader in Bengaluru should be able to read perspectives in Hindi or Kannada; a reader in Madrid in Spanish.

- **Core proposition** — The contrarian view in English is often the *mainstream view* in another language. A global app must speak globally.
- **Customer experience** — Language dropdown next to the country switcher. Pills and analyses render in the selected language. Source links stay in original language but carry a "translate inline" affordance.

### 5. Public API & researcher access
Expose a small, rate-limited API for developers, journalists, and academics: `GET /perspectives?topic=X&date=Y`.

- **Core proposition** — SACH becomes a *primitive*. Media-literacy tools, news dashboards, research projects, and educational apps can all build on its framing data. The ecosystem grows the mission further than any one product can.
- **Customer experience** — Not for end-users. But a researcher studying how the Iran conflict was framed across six weeks in five countries gets a single endpoint and a dataset. A civics teacher builds a lesson around "how does framing shift over time?" using SACH as the source.

### 6. Live debates layer
During elections, major geopolitical events, Supreme Court rulings — run a dedicated landing page with real-time multi-perspective coverage updated as the story breaks.

- **Core proposition** — The moments readers most need multiple perspectives are exactly the moments mainstream outlets most converge. Live coverage during a Modi debate or a US election night is where SACH's value is unmistakable.
- **Customer experience** — Banner announces the live layer ("US Election Night 2028 — Live perspectives"). Dedicated page auto-refreshes. Multi-country comparison side-by-side: how American, Indian, and European mainstream / contrarian framings are diverging *right now*.

### 7. Sustainable revenue — SACH+
A paid tier for power users. Free tier stays genuinely useful (5 analyses/day, 2 sources per card). SACH+ unlocks: unlimited analyses, 4+ sources, custom lenses, archive access, browser extension priority features, and the digest. No ads, ever.

- **Core proposition** — SACH exists to fix ad-driven news. Ad-funding SACH would betray the mission. A small, honest subscription model (~$3/month) is the only way to scale the product without compromising what makes it worth building.
- **Customer experience** — Never a paywall blocking a first read. Free tier is genuinely complete for casual readers. Frequent users hit a gentle "you've used today's 5 — come back tomorrow, or unlock SACH+." Upgrade takes 10 seconds and is cancel-anytime. No dark patterns.

---

## Non-goals (for all phases)

Things we will *not* build, even if they'd grow the app:

- **Comments, likes, follows.** SACH is not a social product. Engagement loops are exactly the problem we exist to counter.
- **Push notifications / streaks / gamification.** We don't want to be another dopamine app.
- **Ad-supported free tier.** Ad-driven news is the problem. We do not adopt the disease to fund the cure.
- **AI-generated opinion pieces.** SACH analyzes framings; it does not author them. Real humans write the sources we cite.
- **Algorithmic ranking of "good" vs "bad" outlets.** We surface framings and cite sources. The reader decides who to trust.
