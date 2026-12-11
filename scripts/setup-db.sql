CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS comparisons (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  text_a      TEXT        NOT NULL,
  text_b      TEXT        NOT NULL,
  user_id     TEXT,
  hashed_ip   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comparisons_created_at ON comparisons (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comparisons_hashed_ip  ON comparisons (hashed_ip);

CREATE TABLE IF NOT EXISTS prompt_templates (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  label       TEXT        NOT NULL,
  body        TEXT        NOT NULL,
  type        TEXT,
  used_count  INTEGER     NOT NULL DEFAULT 0,
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE prompt_templates ADD COLUMN IF NOT EXISTS type TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS ux_prompt_templates_label ON prompt_templates (label);

CREATE INDEX IF NOT EXISTS idx_prompt_templates_used ON prompt_templates (used_count DESC, sort_order ASC);

INSERT INTO prompt_templates (label, body, sort_order) VALUES
  ('Issues',      'Review this code for bugs and potential issues',                                                       1),
  ('Bug Fix',     'Fix the bug described in the additional prompt',                                                        2),
  ('Refactor',    'Refactor for readability and maintainability without changing overall architecture',                    3),
  ('Improvement', 'List improvements covering readability, architecture, performance, and maintainability',               4),
  ('Consolidate', 'Check for redundancy and if found, consolidate into a new shared file',                                5),
  ('Security',    'Check for security vulnerabilities and suggest fixes',                                                  6),
  ('Tests',       'Write unit tests',                                                                                      7),
  ('Explain',     'Explain what this codebase does, how pieces connect, in plain language',                               8),
  ('ELI5',        'Explain this code as simply as possible, as if to someone with no programming background',             9),
  ('Optimize DB', 'Review all database queries and suggest optimizations',                                                10),
  ('Concurrency', 'Identify race conditions, deadlocks, and thread safety problems',                                      11),
  ('Complexity',  'Identify O(N²) or worse operations and suggest better alternatives',                                   12),
  ('Docs',        'Write documentation',                                                                                   13)
ON CONFLICT (label) DO NOTHING;

CREATE TABLE IF NOT EXISTS context_sessions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_label      TEXT        NOT NULL,
  prompt_body       TEXT        NOT NULL,
  additional_prompt TEXT,
  files_selected    JSONB       NOT NULL DEFAULT '[]',
  llm_suggestion    TEXT,
  user_id           TEXT,
  hashed_ip         TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_context_sessions_created_at ON context_sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_context_sessions_hashed_ip  ON context_sessions (hashed_ip);

CREATE TABLE IF NOT EXISTS context_outputs (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES context_sessions (id) ON DELETE CASCADE,
  text_output TEXT        NOT NULL,
  user_id     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_context_outputs_session_id  ON context_outputs (session_id);
CREATE INDEX IF NOT EXISTS idx_context_outputs_created_at  ON context_outputs (created_at DESC);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT        NOT NULL,
  repo_path   TEXT,
  model       TEXT,
  user_id     TEXT,
  hashed_ip   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id    ON chat_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_created_at ON chat_sessions (created_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES chat_sessions (id) ON DELETE CASCADE,
  role        TEXT        NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content     TEXT        NOT NULL,
  user_id     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id  ON chat_messages (session_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at  ON chat_messages (created_at DESC);

CREATE TABLE IF NOT EXISTS reading_quiz_sessions (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  source         TEXT        NOT NULL,
  lang           TEXT        NOT NULL,
  title          TEXT        NOT NULL,
  origin         TEXT        NOT NULL,
  url            TEXT,
  passage_text   TEXT        NOT NULL,
  questions_json TEXT        NOT NULL,
  hashed_ip      TEXT,
  user_id        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reading_quiz_sessions_created_at ON reading_quiz_sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reading_quiz_sessions_hashed_ip  ON reading_quiz_sessions (hashed_ip);

CREATE TABLE IF NOT EXISTS llm_exhaustion (
  model        TEXT        NOT NULL,
  key_index    INTEGER     NOT NULL,
  exhausted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (model, key_index)
);

CREATE INDEX IF NOT EXISTS idx_llm_exhaustion_exhausted_at ON llm_exhaustion (exhausted_at DESC);

CREATE TABLE IF NOT EXISTS arithmetic_puzzle_sessions (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  options_json  TEXT        NOT NULL,
  puzzles_json  TEXT        NOT NULL,
  hashed_ip     TEXT,
  user_id       TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS word_search_sessions (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  topic         TEXT        NOT NULL,
  options_json  TEXT        NOT NULL,
  puzzles_json  TEXT        NOT NULL,
  hashed_ip     TEXT,
  user_id       TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tts_sessions (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  topic              TEXT        NOT NULL,
  difficulty         TEXT        NOT NULL,
  words_json         TEXT        NOT NULL,
  hashed_ip          TEXT,
  user_id            TEXT,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  user_session_index INT
);

CREATE TABLE IF NOT EXISTS tts_review_queue (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 TEXT        NOT NULL,
  word                    TEXT        NOT NULL,
  clue                    TEXT        NOT NULL,
  marked_at_session_count INT         NOT NULL DEFAULT 0,
  shown_count             INT         NOT NULL DEFAULT 0,
  completed               BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at              TIMESTAMPTZ DEFAULT NOW(),
  crossword_id            INT,
  due_at                  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_comparisons_user_created ON comparisons (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_context_sessions_user_created ON context_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_arithmetic_puzzle_sessions_user_created ON arithmetic_puzzle_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_word_search_sessions_user_created ON word_search_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reading_quiz_sessions_user_created ON reading_quiz_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tts_sessions_user_created ON tts_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tts_review_queue_user_created ON tts_review_queue (user_id, created_at DESC);
