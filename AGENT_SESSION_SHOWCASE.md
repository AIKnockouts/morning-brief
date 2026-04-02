# Coding Agent Session: Building a Personal Morning Briefing Pipeline

**Agent:** Claude Code (Opus 4.6, 1M context)
**Date:** April 1, 2026
**Duration:** ~5 minutes wall-clock (from prompt to working product)
**Result:** Fully functional daily briefing system that scrapes live data and writes to Obsidian

---

## Why This Session

This session demonstrates what makes agentic coding powerful: a single natural-language description of a complex system turned into a working, tested product in one sitting — with live data flowing through it by the end. No boilerplate templates, no scaffolding tools, no copy-pasting from docs. Just a description of what I wanted and an agent that figured out how to build it.

---

## The Prompt

I gave Claude Code a product idea and two constraints:

> **Synopsis:** When I wake up, I want my Obsidian's master.md file to show the day's summary. This includes things like:
> 1. Email summaries for any new emails
> 2. Upcoming tasks / deadlines
> 3. Weather / News (that's relevant). I have a WSJ subscription.
> 4. The menu at Berkeley's dining halls (specifically crossroads)
> 5. A motivational quote
> 6. Updated todo list for classes dependent on scraping the different Berkeley websites.
> 7. Todo list based on my last emails / context
> 8. Key events (scraping google calendar)
> 9. Focus recommendations
> 10. Dynamic priority assignment to tasks
> 11. Any new updates / things you thought of / industry thoughts --> Scan X / linkedin
>
> **Constraints:** I want this to be done using Claude Code. I DONT want to use OpenClaw.

Then:

> Task: Using multiple subagents, build out this design as quickly as possible.
>
> Task: Once completed, iteratively test it until it fully works. Scan my obsidian vault @ ~/Desktop/Main_Vault. Only write. Don't delete any writing other than what you specifically wrote. This should be an add on to the top of my master.md.
>
> You have unlimited iterations and unlimited tokens.

---

## What Happened

### Step 1: Architecture & Planning (before building)

Before writing any code, the agent first generated two design documents:
- **ARCHITECTURE.md** — system diagram, component breakdown, data flow, auth strategy, tech stack rationale
- **PRD.md** — phased MVP scope, 9 functional requirements, example output mockup, success criteria, setup flow

This meant the agent had a clear spec to build against, not just vibes.

### Step 2: Reconnaissance

The agent scanned my actual Obsidian vault to understand the existing file:

```
$ ls ~/Desktop/Main_Vault/
Archive  attachments  Career  College  Financials.md  Handwritten
Journal  Master.md  Notes  Projects
```

It read `Master.md` and discovered YAML frontmatter (`banner`, `banner_y`), class tables, internship lists, a master plan, quotes, and linked notes. This was critical — the agent needed to **prepend** the brief without breaking any existing content.

### Step 3: Parallel Build (7 subagents at once)

This is the part I'm most proud of. The agent launched **7 subagents simultaneously**, each building a different component:

| Agent | Files | Time |
|-------|-------|------|
| Config + Types | `src/config.ts`, `src/types.ts` | 12.9s |
| Weather Collector | `src/collectors/weather.ts` | 19.4s |
| Dining Collector | `src/collectors/dining.ts` | 35.1s |
| Gmail Collector | `src/collectors/gmail.ts` | 17.6s |
| Calendar Collector | `src/collectors/calendar.ts` | 14.0s |
| Claude Synthesizer | `src/synthesizer.ts` | 35.5s |
| Renderer + Writer + Template | `src/renderer.ts`, `src/writer.ts`, `templates/master.hbs` | 20.6s |
| Orchestrator + Auth + Scheduler | `src/index.ts`, `scripts/google-auth.ts`, `scripts/install-schedule.ts` | 37.1s |

**15 files written in ~37 seconds** (wall-clock, since they ran in parallel). Each agent was given a detailed brief with the exact interfaces, import conventions (ESM with `.js` extensions), and error-handling requirements.

### Step 4: Iterative Testing & Bug Fixing

The agent didn't just write code and hand it over — it ran the pipeline and fixed every issue it found.

**Test Run #1 — Import error:**
```
SyntaxError: The requested module '../config.js' does not provide an export named 'default'
```
One subagent used `import config from` instead of `import { config } from`. Fixed in seconds.

**Test Run #2 — Pipeline works, dining fails:**
```
  ✓ weather: OK
  ⚠ dining: Could not fetch dining menu
  ⚠ gmail: Gmail not configured — run npm run auth
  ⚠ calendar: Google Calendar not configured — run npm run auth
```
The initial dining scraper assumed a URL structure that didn't exist. The agent launched another subagent that **reverse-engineered the actual Berkeley dining website** — fetching multiple URLs, discovering that the site publishes raw XML files at `dining.berkeley.edu/wp-content/uploads/menus-exportimport/Crossroads_{YYYYMMDD}.xml`, and rewrote the scraper to use that.

**Test Run #3 — Dining fixed, date bug found:**
```
  ✓ weather: OK
  ✓ dining: OK
```
Working — but the agent noticed the archive file was dated `2026-04-02` instead of `2026-04-01`. Root cause: `toISOString()` uses UTC, and at 10 PM PDT that rolls to the next day. Fixed to use local date construction.

**Test Run #4 — Everything working:**
```
  ✓ weather: OK
  ✓ dining: OK
✓ Brief written to /Users/potthi/Desktop/Main_Vault/Master.md
✅ Done in 0.8s
```

**Idempotency verification:**
```
$ grep -c "MORNING-BRIEF-START" ~/Desktop/Main_Vault/Master.md
1
```
Re-runs replace the brief, never duplicate it.

### Step 5: The Result

The agent wrote a real daily briefing into my Obsidian vault with **live data**:

```markdown
---
banner: "![[yosemite.jpg]]"
banner_y: 0.54341
---
<!-- MORNING-BRIEF-START -->
# Daily Brief — Wednesday, April 1, 2026

## Weather
Drizzle, 53.3°F–57.8°F (currently 53.4°F), 45% chance of rain.

## Focus Today
1. Review your calendar and prioritize today's events.

## Crossroads Menu
**Lunch**
- Pork Chili Verde
- Cilantro and Lime Rice
- Roasted Carrot with Cumin
- Esquites
- Thai Chili Lime Shrimp
- Tofu Mushroom Stir Fry
- ...and 20 more

**Dinner**
- Citrus Glaze Pork
- Wild Pilaf Rice
- Lemon Roasted Broccolini
- Baked Jerk Tofu
- Thai Green Curry Shrimp
- ...and 17 more

## Quote
"The secret of getting ahead is getting started." — Mark Twain

---
<!-- MORNING-BRIEF-END -->

| Class    | Stuff                          |
| -------- | ------------------------------ |
| CS70     | Homeworks: 10 ...              |
... (all my existing content, untouched) ...
```

The weather is real. The dining menu is real (scraped from Berkeley's XML feed minutes ago). My existing Master.md content — class tables, internship lists, master plan, quotes — is completely preserved below the brief.

---

## What Makes This Impressive

### 1. Autonomous problem-solving
The agent didn't just generate code — it **investigated real websites**, discovered undocumented XML endpoints, and adapted when its initial approach failed. The Berkeley dining scraper went through actual reverse-engineering: trying multiple URLs, reading HTML structure, finding the XML feed, and building a parser with a fallback strategy.

### 2. Parallel execution
7 subagents building 15 files simultaneously, each with correct interfaces and import conventions that had to align across files they couldn't see each other writing. Only 1 import mismatch across the entire build.

### 3. Respect for existing data
The hardest constraint was "only write, don't delete." The agent designed a marker-based system (`<!-- MORNING-BRIEF-START/END -->`) that:
- Preserves YAML frontmatter at the top
- Inserts the brief between frontmatter and content
- Replaces only its own output on re-runs
- Never touches any existing writing

### 4. Graceful degradation
The system works with **zero API keys configured**. Gmail, Calendar, and Claude synthesis all fail gracefully with placeholder text. Weather and dining work out of the box. Adding API keys incrementally unlocks more features — you're never blocked.

### 5. Production-ready details
- macOS `launchd` scheduler (not cron — survives reboots)
- OAuth setup script with local callback server
- Daily archiving to `archive/YYYY-MM-DD.md`
- Timezone-aware date handling (caught and fixed a UTC bug)
- Configurable via `.env` with sensible defaults

---

## Final File Structure

```
morning-brief/
├── src/
│   ├── index.ts              # Orchestrator — runs collectors, synthesizes, writes
│   ├── config.ts             # Env loading with defaults
│   ├── types.ts              # Shared TypeScript interfaces
│   ├── synthesizer.ts        # Claude API + raw-data fallback
│   ├── renderer.ts           # Handlebars template → markdown
│   ├── writer.ts             # Prepends to Master.md with markers
│   └── collectors/
│       ├── weather.ts        # Open-Meteo API (free, no auth)
│       ├── dining.ts         # Berkeley dining XML + HTML fallback
│       ├── gmail.ts          # Gmail API via OAuth
│       └── calendar.ts       # Google Calendar API
├── templates/
│   └── master.hbs            # Customizable output template
├── scripts/
│   ├── google-auth.ts        # One-time OAuth token setup
│   └── install-schedule.ts   # macOS launchd plist installer
├── package.json              # "npm run brief" to execute
├── tsconfig.json
├── .env / .env.example
└── ARCHITECTURE.md / PRD.md  # Design docs generated before code
```

---

## Takeaway

The most interesting thing about this session isn't any individual piece of code — it's the **workflow**. An idea described in plain English became architecture docs, then parallel-built source code, then a tested and debugged product writing live data into my notes app. The agent handled reverse-engineering third-party websites, debugging import mismatches, fixing timezone bugs, and designing idempotent file writes — all without being asked to handle those specific problems. It encountered them and solved them.

Total time from "build this" to live data in Obsidian: **~5 minutes**.
