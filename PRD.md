# Morning Brief — Product Requirements Document (MVP)

## Problem Statement

Every morning requires manually checking 8+ apps/websites to understand the day ahead: email, calendar, weather, class deadlines, dining menus, news. This wastes 15–30 minutes and leads to missed deadlines or forgotten tasks.

## Solution

An automated pipeline that runs before wake-up and populates a single Obsidian markdown file (`master.md`) with a synthesized, prioritized daily briefing.

## Target User

UC Berkeley student who uses Obsidian as their primary knowledge base and wants a single-pane-of-glass morning view.

---

## MVP Scope

The MVP proves the end-to-end pipeline works with the **highest-value, lowest-complexity** collectors. Additional collectors are added in later phases.

### MVP (Phase 1) — Core Pipeline + 5 Collectors

| # | Feature | Priority | Complexity |
|---|---------|----------|------------|
| 1 | **Gmail summaries** — fetch last 12h of unread emails, Claude summarizes, flags action items | P0 | Medium |
| 2 | **Google Calendar** — today's events with times and locations | P0 | Low |
| 3 | **Weather** — Berkeley forecast (high/low, rain %, conditions) | P0 | Low |
| 4 | **Dining menu** — Crossroads menu for today | P0 | Low |
| 5 | **Motivational quote** — Claude generates a contextually relevant quote | P0 | Low |
| 6 | **Claude synthesis** — dynamic priority assignment, focus recs, email-based todos | P0 | Medium |
| 7 | **Markdown rendering** — templated output to `master.md` | P0 | Low |
| 8 | **Cron scheduling** — runs at configurable time via launchd | P0 | Low |

### Phase 2 — Academic

| # | Feature | Priority | Complexity |
|---|---------|----------|------------|
| 9 | **bCourses deadlines** — upcoming assignments/quizzes from Canvas API | P1 | Medium |
| 10 | **CalCentral scrape** — enrollment, holds, financial aid deadlines | P1 | High |

### Phase 3 — News & Social

| # | Feature | Priority | Complexity |
|---|---------|----------|------------|
| 11 | **WSJ news** — top headlines relevant to user interests | P2 | High |
| 12 | **X / LinkedIn scan** — industry updates, trending in your network | P2 | High |

---

## Functional Requirements

### FR-1: Collector Framework
- Each collector is an independent async function returning typed JSON
- Collectors run in parallel via `Promise.allSettled`
- Individual collector failure must not block the pipeline — failed sections show a placeholder
- Each collector has a configurable timeout (default 30s)

### FR-2: Gmail Integration
- Authenticate via OAuth 2.0 (one-time setup script stores refresh token)
- Fetch unread emails from the last 12 hours (configurable)
- Exclude promotions and spam categories
- Return: sender, subject, snippet, timestamp, labels

### FR-3: Google Calendar Integration
- Same OAuth token as Gmail
- Fetch events for today + tomorrow morning
- Return: title, start/end time, location, description, attendees

### FR-4: Weather
- Use Open-Meteo API (free, no key required)
- Location: Berkeley, CA (37.8719, -122.2585)
- Return: hourly forecast for today, high/low temp, precipitation %, conditions

### FR-5: Dining Menu
- Scrape https://dining.berkeley.edu/menus/ for Crossroads
- Parse today's meals (breakfast, lunch, dinner)
- Return: structured menu by meal period

### FR-6: Claude Synthesis
- Single API call with all collector outputs as context
- System prompt instructs Claude to:
  - Summarize each email in 1–2 sentences
  - Extract action items from emails into a todo list
  - Assign priority (P0–P3) to all tasks based on deadline proximity + importance signals
  - Generate 2–3 focus recommendations for the day
  - Write a motivational quote relevant to the day's context (not generic)
- Model: `claude-sonnet-4-6` (balance of speed + quality)
- Max tokens: 4096
- Return: structured JSON matching `BriefingSections` interface

### FR-7: Markdown Rendering
- Handlebars template produces Obsidian-compatible markdown
- Sections in order:
  1. Header with date
  2. Weather summary (inline, compact)
  3. Focus recommendations
  4. Today's calendar
  5. Priority task list (combined: deadlines + email todos)
  6. Email summaries
  7. Dining menu
  8. Motivational quote
  9. Industry updates (Phase 3)
- Template is user-editable without touching code

### FR-8: File Output
- Write to `<VAULT_PATH>/master.md` (overwrite daily)
- Archive previous day's brief to `<VAULT_PATH>/archive/YYYY-MM-DD.md`
- Obsidian picks up changes automatically via filesystem watch

### FR-9: Scheduling
- macOS launchd plist installed via setup script
- Default: 6:30 AM daily
- Configurable via `.env` (`SCHEDULE_HOUR`, `SCHEDULE_MINUTE`)
- Runs even if user is logged in but screen is off

---

## Non-Functional Requirements

| Requirement | Target |
|-------------|--------|
| **Total runtime** | < 30 seconds |
| **Reliability** | Partial output on collector failure; never a blank file |
| **Cost** | < $0.05/day in Claude API usage |
| **Privacy** | All data stays local; no third-party services beyond source APIs |
| **Setup time** | < 15 minutes from clone to first run |

---

## Output Format (Example)

```markdown
# Daily Brief — Tuesday, April 1, 2026

## Weather
Berkeley: 62°F → 71°F, sunny, 0% rain. Perfect day to study outside.

## Focus Today
1. Finish CS 162 project checkpoint (due 11:59 PM)
2. Reply to Prof. Kumar about research meeting
3. Review pull request for LockedIn before standup

## Calendar
| Time | Event |
|------|-------|
| 9:00 AM | CS 162 Lecture — Soda 306 |
| 11:00 AM | Office Hours — Cory 504 |
| 2:00 PM | LockedIn team sync — Zoom |
| 6:00 PM | Gym |

## Tasks
- [ ] **P0** CS 162 project checkpoint (due today 11:59 PM)
- [ ] **P0** Reply to Prof. Kumar re: Thursday meeting
- [ ] **P1** Review LockedIn PR #47
- [ ] **P1** Read Ch. 12 for EECS 127 (quiz Thursday)
- [ ] **P2** Grocery run (out of coffee)
- [ ] **P3** Update LinkedIn with new project

## Email Summary
**3 important** | 2 FYI | 7 skipped (promos/newsletters)

- **Prof. Kumar** — Asking to reschedule Thursday's research meeting to Friday 3 PM. *Action: reply to confirm.*
- **CS 162 Staff** — Project checkpoint rubric posted. No late submissions. *Action: submit before midnight.*
- **Alex (LockedIn)** — PR #47 ready for review, touched auth middleware. *Action: review today.*

## Crossroads Menu
**Lunch**: Grilled chicken, roasted vegetables, brown rice, Caesar salad, minestrone soup
**Dinner**: Beef tacos, black bean bowl, Spanish rice, churros

## Quote
> "The secret of getting ahead is getting started." — Mark Twain
> Your CS 162 checkpoint is the biggest rock today. Start there.
```

---

## Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Language | TypeScript | Type safety for collector interfaces, good async support |
| AI provider | Claude (Anthropic) | User requirement |
| Model | claude-sonnet-4-6 | Fast enough for daily use, smart enough for synthesis |
| Scheduling | launchd | Native macOS, survives reboots |
| Scraping | Playwright + cheerio | Playwright for JS-heavy sites, cheerio for static |
| Templating | Handlebars | Logic-less, user-editable |
| Auth storage | `.env` file | Simple, local-only |

---

## Setup Flow (User Experience)

```
1. git clone → cd morning-brief
2. npm install
3. cp .env.example .env → fill in API keys
4. npx tsx scripts/google-auth.ts → browser opens, authorize Gmail+Calendar
5. npm run brief → test run, writes master.md
6. npm run install-schedule → sets up launchd for 6:30 AM
7. Done. Wake up to your briefing.
```

---

## Success Criteria (MVP)

- [ ] Pipeline runs end-to-end in < 30s
- [ ] Gmail, Calendar, Weather, Dining, Quote sections all populate correctly
- [ ] Claude assigns meaningful priorities (not random)
- [ ] Focus recommendations are actionable and specific
- [ ] `master.md` is valid Obsidian markdown with no rendering issues
- [ ] Runs reliably on schedule for 7 consecutive days
- [ ] Graceful degradation: if Gmail API is down, other sections still render

---

## Open Questions

1. **Obsidian vault location** — What's the exact path to your vault?
2. **Gmail account** — Personal or Berkeley edu? (affects OAuth consent screen)
3. **Wake-up time** — What time should the brief be ready by?
4. **Canvas API token** — Do you already have one, or do we need to generate it?
5. **Existing Obsidian structure** — Any frontmatter conventions, tags, or folder structure to follow?
6. **WSJ access method** — Do you log in via browser, or do you have an app session we can extract cookies from?
