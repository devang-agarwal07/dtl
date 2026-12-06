"""SQLite persistence. One file, WAL mode, every multi-step write in a single transaction."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    exam_date TEXT,
    daily_minutes INTEGER,
    topicset INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS student_accounts (
    student_id TEXT PRIMARY KEY REFERENCES students(id),
    user_id TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    academic_year INTEGER NOT NULL CHECK (academic_year BETWEEN 1 AND 8),
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS student_sessions (
    token_hash TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES student_accounts(student_id),
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL REFERENCES students(id),
    filename TEXT NOT NULL,
    kind TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    size INTEGER NOT NULL,
    stored_path TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_materials_student ON materials(student_id, status);
CREATE TABLE IF NOT EXISTS passages (
    id TEXT PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES materials(id),
    student_id TEXT NOT NULL REFERENCES students(id),
    loc_type TEXT NOT NULL,
    loc_start INTEGER NOT NULL,
    loc_end INTEGER NOT NULL,
    text TEXT NOT NULL,
    words INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_passages_student ON passages(student_id);
CREATE TABLE IF NOT EXISTS topic_drafts (
    student_id TEXT PRIMARY KEY REFERENCES students(id),
    material_version TEXT NOT NULL,
    json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS nodes (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id),
    topicset INTEGER NOT NULL,
    parent_id TEXT,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    skill TEXT NOT NULL DEFAULT '',
    ord INTEGER NOT NULL,
    source_passages TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS ix_nodes_student ON nodes(student_id, topicset);
CREATE TABLE IF NOT EXISTS prereqs (
    student_id TEXT NOT NULL,
    node_id TEXT NOT NULL,
    prereq_id TEXT NOT NULL,
    PRIMARY KEY (node_id, prereq_id)
);
CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL,
    node_id TEXT NOT NULL,
    stem TEXT NOT NULL,
    options TEXT NOT NULL,
    answer_index INTEGER NOT NULL,
    source_passage_id TEXT NOT NULL,
    explanation TEXT NOT NULL DEFAULT '',
    used_attempt INTEGER
);
CREATE INDEX IF NOT EXISTS ix_questions_node ON questions(student_id, node_id);
CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL,
    topicset INTEGER NOT NULL,
    kind TEXT NOT NULL,
    target_node TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    pending_question_id INTEGER,
    pending_kind TEXT,
    queue TEXT NOT NULL DEFAULT '[]',
    followups_used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL REFERENCES attempts(id),
    student_id TEXT NOT NULL,
    topicset INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    node_id TEXT NOT NULL,
    choice INTEGER NOT NULL,
    correct INTEGER NOT NULL,
    kind TEXT NOT NULL,
    submission_id TEXT,
    response_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (attempt_id, question_id)
);
CREATE INDEX IF NOT EXISTS ix_answers_student ON answers(student_id, topicset);
CREATE TABLE IF NOT EXISTS missed_sessions (
    student_id TEXT NOT NULL,
    session_date TEXT NOT NULL,
    PRIMARY KEY (student_id, session_date)
);
CREATE TABLE IF NOT EXISTS roadmap_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS study_difficulty (
    student_id TEXT NOT NULL REFERENCES students(id),
    node_id TEXT NOT NULL REFERENCES nodes(id),
    material_version TEXT NOT NULL,
    json TEXT NOT NULL,
    PRIMARY KEY (student_id, node_id)
);
CREATE TABLE IF NOT EXISTS guide_cache (
    student_id TEXT NOT NULL,
    node_id TEXT NOT NULL,
    material_version TEXT NOT NULL,
    evidence_hash TEXT NOT NULL,
    json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (student_id, node_id, material_version, evidence_hash)
);
"""


class Database:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as conn:
            conn.executescript(SCHEMA)

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path, timeout=30, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=30000")
        return conn

    @contextmanager
    def read(self) -> Iterator[sqlite3.Connection]:
        conn = self.connect()
        try:
            yield conn
        finally:
            conn.close()

    @contextmanager
    def tx(self) -> Iterator[sqlite3.Connection]:
        """BEGIN IMMEDIATE transaction: takes the write lock up front so concurrent
        submissions are serialised; everything inside commits or rolls back together."""
        conn = self.connect()
        try:
            conn.execute("BEGIN IMMEDIATE")
            try:
                yield conn
            except BaseException:
                conn.execute("ROLLBACK")
                raise
            else:
                conn.execute("COMMIT")
        finally:
            conn.close()
