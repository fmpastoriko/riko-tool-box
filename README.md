# Riko Toolbox

Personal portfolio site and developer toolbox. Built with Next.js 16, React 19, Tailwind CSS, and Neon PostgreSQL.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Site Structure & Routing](#3-site-structure--routing)
4. [Homepage](#4-homepage)
5. [Tools Specification](#5-tools-specification)
6. [Local Setup](#6-local-setup)
7. [Build Order & Phases](#7-build-order--phases)

---

## 1. Project Overview

This site serves a dual purpose: it introduces the developer's background and career history, and it hosts a set of fully functional developer tools demonstrating practical engineering capability across software engineering, data engineering, and data analysis.

### 1.1 Objectives

- Present a career timeline with outcome-focused descriptions and work screenshots
- Demonstrate SWE capability through interactive frontend and backend tools
- Provide personally useful tools for daily use
- Operate entirely on free-tier infrastructure with zero monthly cost
- (Planned) Demonstrate DE capability through a live data pipeline and analytics dashboard

### 1.2 Target Audience

| Audience               | Entry Point                | Goal                          |
| ---------------------- | -------------------------- | ----------------------------- |
| Recruiters / HR        | Homepage                   | Assess role fit, download CV  |
| Hiring Managers        | Tools pages                | Evaluate technical depth      |
| Technical Interviewers | Tool source + architecture | Assess code quality           |
| Personal use (owner)   | Tools directly             | Daily toolbox                 |
| Mom                    | Puzzle tools               | Printable puzzles for leisure |

---

## 2. Technology Stack

### 2.1 Frontend

| Technology   | Version          | Purpose                           |
| ------------ | ---------------- | --------------------------------- |
| Next.js      | 16 (App Router)  | React framework, routing, SSR/SSG |
| React        | 19               | UI component library              |
| Tailwind CSS | 3+               | Utility-first styling             |
| TypeScript   | 5+               | Type safety across codebase       |
| NextAuth.js  | 4+               | Authentication (Google OAuth)     |

### 2.2 Infrastructure & Services

| Service            | Purpose                                                | Status |
| ------------------ | ------------------------------------------------------ | ------ |
| Vercel             | Hosting + CI/CD via GitHub                             | Active |
| Next.js API Routes | Backend endpoints                                      | Active |
| Neon PostgreSQL    | Single DB, owner data encrypted, public data plaintext | Active |
| Google OAuth       | Owner authentication                                   | Active |
| Groq API           | LLM for owner and public requests                      | Active |
| Gemini API         | LLM for owner requests                                 | Active |
| bolls.life API     | Public Bible text (TB, WEB) for Reading Quiz           | Active |
| The Conversation   | Latest news Atom feeds (ID, EN) for Reading Quiz       | Active |

### 2.3 Auth & Access Control

Two states only, unauthenticated and owner. No guest role.

| State           | Identity                         | Encryption  | History            |
| --------------- | -------------------------------- | ----------- | ------------------ |
| Unauthenticated | `user_id = sha256(ip)`           | No          | Own sessions by IP |
| Owner           | Google OAuth (whitelisted email) | AES-256-GCM | Full content       |

Owner is determined by matching the Google account email against `OWNER_EMAIL`. Any other Google account is rejected at the callback level.

Every history list shows only the caller's own saves. The owner sees owner saves. Unauthenticated visitors see saves made from the same IP hash. No list shows another person's rows.

Visitor saves are size-limited and pruned on insert. Each tool keeps a visitor's newest 10 saves and the newest 50 visitor saves in total. Chat keeps 10 sessions per visitor and 20 visitor sessions in total, while the owner keeps 30 chat sessions. Each chat allows 100 messages. Text Compare has no rate limit, and editing the same pair updates one saved row.

---

## 3. Site Structure & Routing

| Route                            | Page                      | Auth                               |
| -------------------------------- | ------------------------- | ---------------------------------- |
| /                                | Homepage                  | None                               |
| /login                           | Google sign-in            | None                               |
| /tools                           | Tool Directory            | None                               |
| /tools/text-compare              | Text Compare              | None                               |
| /tools/text-compare/history      | Text Compare History      | Own saves only                         |
| /tools/code-briefer              | Code Briefer              | None                               |
| /tools/code-briefer/history      | Code Briefer History      | Own saves only                         |
| /tools/chatbot                   | Chatbot                   | None (unauthenticated = IP-scoped) |
| /tools/code-applier              | Code Applier              | None (local mode only)             |
| /tools/arithmetic-puzzle         | Arithmetic Puzzle         | None                               |
| /tools/arithmetic-puzzle/history | Arithmetic Puzzle History | Own saves only                         |
| /tools/word-search               | Word Search               | None                               |
| /tools/word-search/history       | Word Search History       | Own saves only                         |
| /tools/reading-quiz              | Reading Quiz              | None                               |
| /tools/reading-quiz/history      | Reading Quiz History      | Own saves only                         |

---

## 4. Homepage

### 4.1 Sections

- **Hero:** Name, role label, one-sentence introduction
- **Career Timeline:** Year-by-year, outcome-focused, work screenshots. Each entry: year, role, company, problem, what was built, architecture, impact, tech tags.
- **CV Download:** PDF download button
- **Tools Preview:** Chatbot, Code Briefer, Text Compare icons + Open All Tools shortcut

---

## 5. Tools Specification

### 5.1 Text Compare

| Attribute | Detail                                            |
| --------- | ------------------------------------------------- |
| Purpose   | Compare two text blocks and highlight differences |
| Algorithm | Myers diff via jsdiff                             |
| Rendering | Client-side, real-time                            |
| DB write  | Auto-saved on every comparison                    |
| History   | Own saves only                                        |

#### API Routes

| Route             | Method | Auth  | Description                              |
| ----------------- | ------ | ----- | ---------------------------------------- |
| /api/text-compare | GET    | None  | List own saved comparisons               |
| /api/text-compare | POST   | None  | Save or update comparison, no rate limit |

#### Database Schema

| Table       | Key Columns                                               |
| ----------- | --------------------------------------------------------- |
| comparisons | id (uuid), text_a, text_b, user_id, hashed_ip, created_at |

Owner data is encrypted at rest. Raw IPs are never stored, SHA-256 hash used as `user_id` for unauthenticated sessions.

---

### 5.2 Code Briefer

| Attribute        | Detail                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------- |
| Purpose          | Join code files + prompt into a single LLM context block                                    |
| Local mode       | Repo dropdown from `repos.config.json` (gitignored); Apply Changes writes to disk           |
| Hosted mode      | File upload; token hard block at 11,000                                                     |
| LLM              | Smart Select + suggestion via unified LLM client (Groq/Gemini chain with auto key rotation) |
| File summariser  | Strips function bodies to signatures by default; per-file Full Context toggle               |
| Apply Changes    | Extension allowlist enforced server-side; ambiguous From snippets rejected                  |
| Prompt templates | Stored in DB, manageable by owner; used_count tracked for ordering                          |
| Footer           | A hardcoded instruction block is appended to every output                                   |

#### API Routes

| Route                              | Method | Auth  | Description                                           |
| ---------------------------------- | ------ | ----- | ----------------------------------------------------- |
| /api/code-briefer/files            | GET    | None  | Return repo list                                      |
| /api/code-briefer/files            | POST   | None  | Walk repo directory                                   |
| /api/code-briefer/read             | POST   | None  | Read file contents, LOCAL only                        |
| /api/code-briefer/smart-select     | POST   | None  | File selection via LLM, rate limited (20/min/IP)      |
| /api/code-briefer/apply            | POST   | None  | Apply From/To change, LOCAL only, extension allowlist |
| /api/code-briefer/sessions         | GET    | None  | List own saved sessions                               |
| /api/code-briefer/sessions         | POST   | None  | Save session                                          |
| /api/code-briefer/templates        | GET    | None  | Return prompt templates                               |
| /api/code-briefer/templates/:id/use | POST  | None  | Increment used_count                                  |

#### Database Schema

| Table            | Key Columns                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| prompt_templates | id, label, body, used_count, sort_order, created_at                                                                  |
| context_sessions | id, prompt_label, prompt_body*, additional_prompt*, files_selected, llm_suggestion\*, user_id, hashed_ip, created_at |
| context_outputs  | id, session_id (fk), text_output\*, user_id, created_at                                                              |

\*Encrypted for owner. `context_outputs` auto-purged beyond 100 sessions.

---

### 5.3 Chatbot

| Attribute       | Detail                                                                            |
| --------------- | --------------------------------------------------------------------------------- |
| Purpose         | Chat with LLM, sessions persisted for owner and IP-scoped for unauthenticated     |
| Unauthenticated | IP-scoped, `user_id = sha256(ip)`, demo warning shown                             |
| Owner           | Persistent, encrypted, 30 session cap                                             |
| Message limit   | 100 per session                                                                   |
| Image input     | File picker + clipboard paste                                                     |
| LLM routing     | Owner (local or deployed): Gemini/Groq chain with auto key rotation, falls back to the public Groq key when no owner key works. Others: public Groq key |

#### API Routes

| Route                              | Method | Auth  | Description                               |
| ---------------------------------- | ------ | ----- | ----------------------------------------- |
| /api/chatbot                       | POST   | None  | Stream LLM response, rate limited (60/min/IP) |
| /api/chatbot/models                | GET    | None  | Available models                          |
| /api/chatbot/sessions              | GET    | None  | List own sessions, owner last 30          |
| /api/chatbot/sessions              | POST   | None  | Create session                            |
| /api/chatbot/sessions/:id          | GET    | None  | Get own session, owner decrypted          |
| /api/chatbot/sessions/:id          | DELETE | None  | Delete session                            |
| /api/chatbot/sessions/:id/messages | POST   | None  | Append message, 100 per session           |

#### Database Schema

| Table         | Key Columns                                               |
| ------------- | --------------------------------------------------------- |
| chat_sessions | id, title, repo_path, model, user_id, created_at          |
| chat_messages | id, session_id (fk), role, content\*, user_id, created_at |

\*Encrypted for owner.

---

### 5.4 Code Applier

| Attribute           | Detail                                                                            |
| ------------------- | --------------------------------------------------------------------------------- |
| Purpose             | Write files directly to a local repo from a zip or individual file uploads        |
| Local only          | Disabled on Vercel; requires `NEXT_PUBLIC_LOCAL=true`                             |
| Input               | Zip file or individual files; filenames with `!@#` are decoded as path separators |
| Extension allowlist | Server-side; only permitted extensions can be written                             |
| Auto-format         | Prettier runs automatically after each file is written                            |
| Path rename         | Files can be renamed before applying via inline edit in the file tree             |

#### API Routes

| Route                           | Method | Auth | Description                                    |
| ------------------------------- | ------ | ---- | ---------------------------------------------- |
| /api/code-applier/backup        | POST   | None | Back up and write a file, run Prettier         |
| /api/code-applier/backups       | GET    | None | List saved backups                             |
| /api/code-applier/check-folders | POST   | None | Check folders for a repo                       |
| /api/code-applier/delete-zip    | DELETE | None | Delete an uploaded zip                         |
| /api/code-applier/revert        | POST   | None | Revert a file from its backup                  |

---

### 5.5 Arithmetic Puzzle Generator

| Attribute    | Detail                                                                       |
| ------------ | ---------------------------------------------------------------------------- |
| Purpose      | Generate printable arithmetic crossword puzzles with unique answers          |
| Generation   | Pure client-side; no AI needed                                               |
| Grid         | Every cell is a number, operator, `=`, or empty; all occupy individual cells  |
| Hidden cells | Configurable share of numbers and operators; `=` signs always visible        |
| Solvability  | Hidden cells are revealed until exactly one solution remains                 |
| PDF          | pdf-lib server-side; A4, grid lines shown, answer key on page 2              |
| History      | Full puzzle JSON saved; re-downloadable from history page                    |

#### Options

| Option              | Range / Values                |
| ------------------- | ----------------------------- |
| Operators           | +, -, ×, ÷ (multi-select)     |
| Number range        | Min / Max integer             |
| Allow negatives     | Toggle                        |
| Equations per grid  | 10–60                         |
| Hidden cells        | 10–70% (step 5)               |
| Hide targets        | Number / Operator             |
| Puzzles to generate | 1–100                         |
| PDFs to download    | 1–N (up to puzzles generated) |

#### API Routes

| Route                           | Method | Auth  | Description                   |
| ------------------------------- | ------ | ----- | ----------------------------- |
| /api/arithmetic-puzzle/sessions | GET    | None  | List own saved sessions       |
| /api/arithmetic-puzzle/sessions | POST   | None  | Save session                  |
| /api/arithmetic-puzzle/pdf      | POST   | None  | Generate PDF from puzzle data |

#### Database Schema

| Table                      | Key Columns                                                           |
| -------------------------- | --------------------------------------------------------------------- |
| arithmetic_puzzle_sessions | id (uuid), options_json, puzzles_json, hashed_ip, user_id, created_at |

---

### 5.6 Word Search Generator

| Attribute | Detail                                                                         |
| --------- | ------------------------------------------------------------------------------ |
| Purpose   | Generate printable Indonesian word search puzzles by topic                     |
| Words     | AI-generated via Groq (llama-3.3-70b-versatile), prompted for Bahasa Indonesia |
| Placement | Backtracking algorithm; H + V + diagonal (↘); zero overlap guaranteed          |
| Fill      | Remaining cells filled with random uppercase letters                           |
| PDF       | pdf-lib server-side; A4, no grid lines, word list below, answer key on page 2  |
| History   | Full puzzle JSON saved; re-downloadable from history page                      |

#### Options

| Option              | Range / Values                |
| ------------------- | ----------------------------- |
| Topic               | Free text (Bahasa Indonesia)  |
| Number of words     | 3–25                          |
| Grid size           | 10×10 to 20×20                |
| Puzzles to generate | 1–10                          |
| PDFs to download    | 1–N (up to puzzles generated) |

#### API Routes

| Route                     | Method | Auth  | Description                   |
| ------------------------- | ------ | ----- | ----------------------------- |
| /api/word-search/generate | POST   | None  | Generate words via Groq       |
| /api/word-search/sessions | GET    | None  | List own saved sessions       |
| /api/word-search/sessions | POST   | None  | Save session                  |
| /api/word-search/pdf      | POST   | None  | Generate PDF from puzzle data |

#### Database Schema

| Table                | Key Columns                                                                  |
| -------------------- | ---------------------------------------------------------------------------- |
| word_search_sessions | id (uuid), topic, options_json, puzzles_json, hashed_ip, user_id, created_at |

---

### 5.7 AI Crossword (Bahasa Indonesia)

| Attribute | Detail                                                          |
| --------- | --------------------------------------------------------------- |
| Purpose   | Printable Indonesian crosswords by topic, difficulty, word count |
| Words     | LLM writes words and clues, greedy layout places them on a grid |
| Review    | Words missed in a puzzle come back after 7 days                 |
| PDF       | pdf-lib server-side, answer key included                        |

#### API Routes

| Route                   | Method | Auth | Description                                         |
| ----------------------- | ------ | ---- | --------------------------------------------------- |
| /api/crosswords/generate | POST  | None | Words and clues via LLM, rate limited (30/min/IP)   |
| /api/crosswords/review  | POST   | None | Save missed words for review, rate limited (30/min/IP) |
| /api/crosswords/review  | PATCH  | None | Mark review words done once placed in a puzzle      |
| /api/crosswords/pdf     | POST   | None | Generate PDF with answer key, max 20 puzzles        |

---

### 5.8 Reading Quiz

| Attribute | Detail                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Purpose   | Printable UTBK-style reading comprehension drills on fresh text                                          |
| News      | The Conversation Atom feed (ID or global EN), random pick from the 15 latest articles, first paragraphs  |
| Bible     | bolls.life public API, TB (ID) or WEB (EN); random verse window grouped into paragraphs of about 4 verses |
| Text      | Plain paragraphs, no numbering, at least 2 paragraphs per text                                           |
| Questions | 10 per text, LLM-written, 5 options (A-E), answers must be provable from the text, trimmed to fit        |
| Pool      | Question patterns taken from PRISMA UTBK PPU, PBM, and Literasi Bahasa Inggris packets                   |
| Output    | PDF: each text starts a new page, max 2 pages per text, questions numbered across texts, answer key at end |
| History   | Each text saved with its questions; re-download as PDF                                                   |

The question pool (`config/questionPool.ts`) groups patterns into six
categories: gist (title, main idea, purpose, summary), detail (true / EXCEPT /
who / why / restatement), vocabulary (synonym, antonym, hypernym, analogy),
reference ("X refers to"), reasoning (author's view, why mention, inference) and
language (connector function, fill-in connector, sentence insertion, figurative
phrase). Each quiz draws one random pattern per category plus four more distinct
patterns from any category (10 total, ordered by category), and the LLM fills
them from the text. If fewer than 5 usable questions come back, one retry tops
the set up.

When rendering the PDF, a text whose page plus questions would run past 2 pages
loses its last question (10, 9, 8, ...) until it fits; the answer key follows
the trimmed set. The history page still lists every generated question. Paragraphs are tagged
only inside the prompt; questions refer to them by ordinal word ("paragraf
kedua", "the second paragraph").

News articles are cut to 2-5 paragraphs or about 220 words, and an article
under 120 words is skipped. The feed is cached for 15 minutes. Texts in one
batch are de-duplicated by title (3 re-pulls). Bible chapters shorter than 4
verses are re-rolled (up to 5 picks). Options are reshuffled server-side
because models like putting the correct answer first, and a malformed question
set triggers one retry before the request fails. The PDF uses the standard
Helvetica fonts, so characters outside WinAnsi fall back to their unaccented
form or `?`.

#### Options

| Option          | Range / Values                                                 |
| --------------- | -------------------------------------------------------------- |
| Source          | Latest News / Bible                                            |
| Language        | Indonesia / English                                            |
| Passage scope   | Narrative / Old Testament / New Testament / Whole (Bible only) |
| Passage length  | 4-15 verses (Bible only)                                       |
| Number of texts | 1-5                                                            |

#### API Routes

| Route                          | Method | Auth  | Description                               |
| ------------------------------ | ------ | ----- | ----------------------------------------- |
| /api/reading-quiz/text     | POST   | None  | Fetch a news article or Bible passage     |
| /api/reading-quiz/quiz     | POST   | None  | Generate 10 questions for the text via LLM |
| /api/reading-quiz/pdf      | POST   | None  | Render texts + questions + key as PDF     |
| /api/reading-quiz/sessions | GET    | None  | List own saved texts                      |
| /api/reading-quiz/sessions | POST   | None  | Save a text with its questions            |

#### Database Schema

| Table                 | Key Columns                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| reading_quiz_sessions | id (uuid), source, lang, title, origin, url, passage_text, questions_json, hashed_ip, user_id, created_at |

---

## 6. Local Setup

### Prerequisites

- Node.js 20+
- One [Neon](https://neon.tech) project
- Groq and/or Gemini API key(s)
- A Google Cloud project with OAuth 2.0 credentials

### 1. Clone and install

```bash
git clone https://github.com/fmpastoriko/riko-tool-box.git
cd riko-tool-box
npm install
```

### 2. Database setup

Run `scripts/setup-db.sql` in the Neon SQL editor.

All tables are created by `scripts/setup-db.sql`. API routes no longer create tables on first use.

### 3. Environment variables

Create a `.env.local` file:

```env
PORT=

# Database
NEON_DATABASE_URL=postgresql://...

# Auth
OWNER_EMAIL=your@gmail.com
NEXT_PUBLIC_OWNER_EMAIL=your@gmail.com

# NextAuth
NEXTAUTH_SECRET=             # openssl rand -base64 32
NEXTAUTH_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Encryption
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=

# Gemini API keys
OWNER_GEMINI_API_KEY_1=

# Groq API keys
OWNER_GROQ_API_KEY_1=
GROQ_API_KEY_PUBLIC=

# Local mode (enables repo dropdown, Apply Changes in Code Briefer, and Code Applier)
NEXT_PUBLIC_LOCAL=true

# LLM config (optional, these are the defaults)
# GROQ_PUBLIC_MODEL=llama-3.3-70b-versatile
# NEXT_PUBLIC_LLM_TOKEN_LIMIT=11000
# NEXT_PUBLIC_LLM_CHAIN_THRESHOLD=3000
# WIB_RESET_HOUR=8
# NEXT_PUBLIC_WIB_RESET_HOUR=8

```

### Rotating the encryption key

Owner rows are encrypted with `ENCRYPTION_KEY`, so swapping the key alone makes
them unreadable. In a shell that has `NEON_DATABASE_URL` and the current
`ENCRYPTION_KEY` loaded, run:

```bash
node scripts/rotate-encryption-key.mjs
```

It generates a new key, prints it, and re-encrypts every owner row with it. Put
that key in `ENCRYPTION_KEY` and restart the app. If the run dies halfway,
re-run with the printed key as the argument so every row ends up on one key.

### 4. Google OAuth setup

1. Go to [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials
2. Create OAuth 2.0 Client ID (Web application)
3. Add authorised redirect URI: `http://localhost:3000/api/auth/callback/google`
4. Copy Client ID and Client Secret into `.env.local`

### 5. Configure repos (Code Briefer and Code Applier, local only)

Copy `config/repos.config.json.example` to `config/repos.config.json`:

```json
[
  {
    "label": "my-project",
    "path": "/absolute/path/to/your/repo"
  }
]
```

### 6. Run

```bash
npm run dev
```

Checks:

```bash
npm test
npm run lint
```

Open [http://localhost:3000](http://localhost:3000).

---

## 7. Build Order & Phases

| Task                                    | Status   |
| --------------------------------------- | -------- |
| Text Compare                            | Complete |
| Code Briefer (local mode)               | Complete |
| Chatbot                                 | Complete |
| Security hardening                      | Complete |
| Gemini + multi-key LLM chain            | Complete |
| Code Applier                            | Complete |
| Arithmetic Puzzle Generator             | Complete |
| Word Search Generator                   | Complete |
| Reading Quiz (news + Bible, ID/EN)      | Complete |
| Code Briefer (hosted mode, file upload) | Planned  |
| JSON Table Viewer                       | Planned  |
| AI Crossword (Bahasa Indonesia)         | Complete |
| Homepage + Timeline polish              | Planned  |
| Hololive Analytics Dashboard            | Planned  |

---

_End of Document._
