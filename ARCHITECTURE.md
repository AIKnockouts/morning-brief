# Morning Brief — Architecture

## Overview

A **local-first CLI pipeline** that runs on a cron schedule (e.g. 6:30 AM daily), gathers data from multiple sources, synthesizes it with Claude, and writes the result to `master.md` in your Obsidian vault.

```
┌─────────────┐
│   Cron Job   │  (launchd on macOS / cron)
│  6:30 AM     │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│           Orchestrator (TypeScript)          │
│                                             │
│  1. Run all collectors in parallel          │
│  2. Feed raw data → Claude for synthesis    │
│  3. Render markdown template                │
│  4. Write to Obsidian vault                 │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│              Data Collectors                 │
│                                             │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐   │
│  │  Gmail    │ │ Google   │ │ Weather  │   │
│  │  API      │ │ Calendar │ │ API      │   │
│  └──────────┘ └──────────┘ └──────────┘   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐   │
│  │  Dining  │ │  WSJ     │ │  X /     │   │
│  │  Scraper │ │  Scraper │ │ LinkedIn │   │
│  └──────────┘ └──────────┘ └──────────┘   │
│  ┌──────────┐ ┌──────────┐               │
│  │ bCourses │ │ Calcentral│               │
│  │ Scraper  │ │ Scraper  │               │
│  └──────────┘ └──────────┘               │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│         Claude Synthesis Layer              │
│                                             │
│  - Summarize emails (skip spam/promos)      │
│  - Prioritize & rank tasks dynamically      │
│  - Generate focus recommendations           │
│  - Produce motivational quote               │
│  - Synthesize industry thoughts from feeds  │
│  - Output structured JSON sections          │
└──────┬──────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│         Renderer → master.md               │
│                                             │
│  Handlebars/Mustache template that maps     │
│  Claude's structured output to the final    │
│  Obsidian-flavored markdown file.           │
└─────────────────────────────────────────────┘
```

---

## Component Breakdown

### 1. Orchestrator (`src/index.ts`)

The entry point. Responsibilities:
- Load config (API keys, vault path, preferences)
- Run all collectors concurrently via `Promise.allSettled`
- Pass aggregated raw data to Claude
- Render the template and write `master.md`
- Log errors per-collector (partial failure is OK — skip that section)

### 2. Data Collectors (`src/collectors/`)

Each collector is a standalone module that returns a typed JSON payload. They run independently and can fail without killing the pipeline.

| Collector | Source | Method | Auth |
|-----------|--------|--------|------|
| **Email** | Gmail API | REST API (googleapis) | OAuth 2.0 |
| **Calendar** | Google Calendar API | REST API | OAuth 2.0 (same token) |
| **Weather** | Open-Meteo API | REST (free, no key) | None |
| **News** | WSJ | Headless scrape (Playwright) | WSJ cookies/session |
| **Dining** | [Berkeley Dining](https://dining.berkeley.edu) | HTTP scrape + cheerio | None |
| **Courses/Deadlines** | bCourses (Canvas LMS API) | REST API | Canvas API token |
| **CalCentral** | CalCentral | Headless scrape (Playwright) | CalCentral session |
| **X / LinkedIn** | X API + LinkedIn scrape | REST + headless | API keys / cookies |

### 3. Claude Synthesis Layer (`src/synthesizer.ts`)

A single Claude API call (Sonnet for speed+cost, Opus if quality matters) that takes all collector outputs and a system prompt, then returns structured JSON:

```typescript
interface BriefingSections {
  emailSummary: string;        // markdown
  tasksAndDeadlines: Task[];   // sorted by priority
  weather: string;
  news: string[];
  diningMenu: string;
  quote: string;
  todoFromEmail: Task[];
  calendarEvents: Event[];
  focusRecs: string[];
  industryUpdates: string[];
}
```

The system prompt instructs Claude to:
- Summarize emails concisely, flag action items
- Assign dynamic priority (P0–P3) to all tasks based on deadlines + context
- Generate focus recommendations based on the day's load
- Pick a relevant motivational quote (not generic)
- Synthesize X/LinkedIn into "things worth knowing"

### 4. Renderer (`src/renderer.ts`)

Takes `BriefingSections` and fills a Handlebars template → markdown string. The template lives in `templates/master.hbs` so you can customize the layout without touching code.

### 5. Writer (`src/writer.ts`)

Writes the rendered markdown to `<OBSIDIAN_VAULT>/master.md`. Also optionally archives yesterday's brief to `archive/YYYY-MM-DD.md`.

---

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Runtime | **Node.js 22 + TypeScript** | Fast, good library ecosystem for scraping + APIs |
| AI | **Claude API (Anthropic SDK)** | User requirement — no OpenAI |
| HTTP Client | **undici / fetch** | Built into Node 22 |
| Scraping | **Playwright** (headless) for JS-heavy sites; **cheerio** for static HTML | Dining hall is static HTML, WSJ/CalCentral need JS |
| Templating | **Handlebars** | Simple, logic-less, easy to customize |
| Scheduling | **macOS launchd** (plist) | Native, survives reboots, no extra deps |
| Config | **dotenv + `.env`** | Simple secrets management |

---

## Data Flow (Sequence)

```
6:30 AM → launchd triggers `node dist/index.js`
        → collectors run in parallel (~10-15s total)
        → raw data aggregated into single context object
        → Claude API call with system prompt + context (~3-5s)
        → structured JSON response parsed
        → Handlebars template rendered
        → master.md written to vault
        → Obsidian auto-syncs on file change
        → done (~20s total)
```

---

## Auth & Secrets Strategy

All secrets live in `.env` (gitignored):

```
ANTHROPIC_API_KEY=sk-ant-...
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REFRESH_TOKEN=...
CANVAS_API_TOKEN=...
OPEN_METEO_LAT=37.8719
OPEN_METEO_LON=-122.2585
OBSIDIAN_VAULT_PATH=/Users/potthi/path/to/vault
WSJ_SESSION_COOKIE=...
```

Google OAuth tokens are obtained once via a setup script (`scripts/google-auth.ts`) and stored as refresh tokens.

---

## Error Handling

- Each collector wrapped in try/catch — failure produces a "⚠ [Section] unavailable" placeholder
- Claude API failure → fall back to raw data dump (still useful)
- Write failure → log error + send macOS notification via `osascript`
- All runs logged to `logs/YYYY-MM-DD.log`

---

## Directory Structure

```
morning-brief/
├── src/
│   ├── index.ts              # orchestrator
│   ├── config.ts             # env loading + validation
│   ├── synthesizer.ts        # Claude API call
│   ├── renderer.ts           # Handlebars → markdown
│   ├── writer.ts             # file output
│   └── collectors/
│       ├── gmail.ts
│       ├── calendar.ts
│       ├── weather.ts
│       ├── news.ts
│       ├── dining.ts
│       ├── courses.ts
│       ├── calcentral.ts
│       └── social.ts
├── templates/
│   └── master.hbs
├── scripts/
│   ├── google-auth.ts        # one-time OAuth setup
│   └── install-schedule.ts   # creates launchd plist
├── logs/
├── .env
├── package.json
├── tsconfig.json
└── README.md
```
