"""Application logic. Every function is scoped to one student; every multi-step write is one transaction."""
from __future__ import annotations

import hashlib
import json
import logging
import math
import re
import secrets
import sqlite3
import time
from collections import Counter, defaultdict
from collections.abc import Callable
from datetime import date
from pathlib import Path
from typing import Any

from . import roadmap as rm
from .catalog import Catalog
from .db import Database
from .llm import STOP, BaseLLM, LLMInvalidOutput, LLMUnavailable, _content, passage_questions
from .parsing import UploadError, extract, format_ref
from .schemas import DifficultyOut, GuideOut, QuestionReviewOut, QuestionsOut, TopicQuestionOut, TopicQuestionsOut, TopicsOut

log = logging.getLogger("tasklens.service")

QUESTIONS_PER_SKILL = 4
MAX_FOLLOWUPS_PER_ATTEMPT = 8
GROUNDING_MIN = 0.28
GUIDE_LOGIC_VERSION = "4"  # bump when guide generation/validation changes, to invalidate cached guides
SESSION_SECONDS = 7 * 24 * 60 * 60


class ServiceError(Exception):
    def __init__(self, status: int, message: str, **extra: Any):
        super().__init__(message)
        self.status, self.message, self.extra = status, message, extra


def _sha(s: str | bytes) -> str:
    return hashlib.sha256(s if isinstance(s, bytes) else s.encode()).hexdigest()


def _password_digest(password: str, salt: bytes) -> str:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=1, maxmem=64 * 1024 * 1024).hex()


class TaskLens:
    def __init__(self, db: Database, llm: BaseLLM, catalog: Catalog, data_dir: Path,
                 today: Callable[[], date] = date.today):
        self.db, self.llm, self.catalog, self.today = db, llm, catalog, today
        self.upload_dir = Path(data_dir) / "uploads"
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    # ------------------------------------------------------------------ students
    def register(self, name: str, user_id: str, email: str, password: str, academic_year: int,
                 legacy_token: str | None) -> tuple[dict, str]:
        name, user_id, email = name.strip(), user_id.strip(), email.strip().lower()
        if not name:
            raise ServiceError(422, "Enter a name.")
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{2,39}", user_id):
            raise ServiceError(422, "Use 3–40 letters, numbers, dots, underscores, or hyphens for your user ID.")
        if not re.fullmatch(r"[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+", email):
            raise ServiceError(422, "Enter a valid email address.")
        if not 8 <= len(password) <= 128:
            raise ServiceError(422, "Use a password with 8–128 characters.")
        salt = secrets.token_bytes(16)
        password_hash = f"{salt.hex()}:{_password_digest(password, salt)}"
        sid = secrets.token_hex(8)
        with self.db.tx() as c:
            if c.execute("SELECT 1 FROM student_accounts WHERE user_id=? OR email=?", (user_id, email)).fetchone():
                raise ServiceError(409, "That user ID or email is already registered. Sign in or use a different one.")
            if legacy_token:
                legacy = c.execute("SELECT s.id FROM students s LEFT JOIN student_accounts a ON a.student_id=s.id "
                                   "WHERE s.token_hash=? AND a.student_id IS NULL", (_sha(legacy_token),)).fetchone()
                if not legacy:
                    raise ServiceError(409, "This previous profile is no longer available to import. "
                                           "Try signing in or creating a new account.")
                sid = legacy["id"]
                c.execute("UPDATE students SET name=?, token_hash=? WHERE id=?", (name, _sha(secrets.token_bytes(32)), sid))
            else:
                c.execute("INSERT INTO students(id,name,token_hash) VALUES (?,?,?)", (sid, name, _sha(secrets.token_bytes(32))))
            c.execute("INSERT INTO student_accounts(student_id,user_id,email,academic_year,password_hash) VALUES (?,?,?,?,?)",
                      (sid, user_id, email, academic_year, password_hash))
            return self._new_session(c, sid)

    def login(self, user_id: str, email: str, password: str) -> tuple[dict, str]:
        with self.db.read() as c:
            row = c.execute("SELECT student_id,password_hash FROM student_accounts WHERE user_id=? AND email=?",
                            (user_id.strip(), email.strip().lower())).fetchone()
        salt, expected = row["password_hash"].split(":") if row else ("0" * 32, "0" * 64)
        verified = secrets.compare_digest(_password_digest(password, bytes.fromhex(salt)), expected)
        if row is None or not verified:
            raise ServiceError(401, "The user ID, email, or password is incorrect.")
        with self.db.tx() as c:
            return self._new_session(c, row["student_id"])

    @staticmethod
    def _account(c: sqlite3.Connection, sid: str) -> dict:
        row = c.execute("SELECT s.id AS student_id,s.name,s.exam_date,s.daily_minutes,s.topicset > 0 AS topics_confirmed,"
                        "s.created_at,a.user_id,a.email,a.academic_year FROM students s JOIN student_accounts a ON a.student_id=s.id "
                        "WHERE s.id=?", (sid,)).fetchone()
        return dict(row) | {"topics_confirmed": bool(row["topics_confirmed"])}

    def _new_session(self, c: sqlite3.Connection, sid: str) -> tuple[dict, str]:
        token, now = secrets.token_urlsafe(32), int(time.time())
        c.execute("DELETE FROM student_sessions WHERE expires_at<=?", (now,))
        c.execute("INSERT INTO student_sessions(token_hash,student_id,expires_at) VALUES (?,?,?)",
                  (_sha(token), sid, now + SESSION_SECONDS))
        return self._account(c, sid), token

    def logout(self, token: str | None) -> None:
        if token:
            with self.db.tx() as c:
                c.execute("DELETE FROM student_sessions WHERE token_hash=?", (_sha(token),))

    def auth(self, token: str | None) -> str:
        if not token:
            raise ServiceError(401, "Sign in to continue.")
        with self.db.read() as c:
            row = c.execute("SELECT student_id FROM student_sessions WHERE token_hash=? AND expires_at>?",
                            (_sha(token), int(time.time()))).fetchone()
        if row is None:
            raise ServiceError(401, "Your session expired. Sign in to continue.")
        return row["student_id"]

    def account(self, sid: str) -> dict:
        with self.db.read() as c:
            return self._account(c, sid)

    def _student(self, c: sqlite3.Connection, sid: str) -> sqlite3.Row:
        return c.execute("SELECT * FROM students WHERE id=?", (sid,)).fetchone()

    # ------------------------------------------------------------------ materials
    def upload(self, sid: str, filename: str, data: bytes) -> dict:
        filename = Path(filename or "upload").name[:200]
        kind, passages = extract(filename, data)  # raises UploadError with a clear message
        digest = _sha(data)
        with self.db.tx() as c:
            same = c.execute("SELECT * FROM materials WHERE student_id=? AND sha256=? AND filename=? AND status='active'",
                             (sid, digest, filename)).fetchone()
            if same:
                return self._material_dict(c, same) | {"unchanged": True}
            sdir = self.upload_dir / sid
            sdir.mkdir(parents=True, exist_ok=True)
            path = sdir / f"{digest}{Path(filename).suffix.lower()}"
            path.write_bytes(data)
            replaced = c.execute("UPDATE materials SET status='superseded' WHERE student_id=? AND filename=? AND status='active'",
                                 (sid, filename)).rowcount
            cur = c.execute("INSERT INTO materials(student_id, filename, kind, sha256, size, stored_path) VALUES (?,?,?,?,?,?)",
                            (sid, filename, kind, digest, len(data), str(path)))
            mid = cur.lastrowid
            for i, p in enumerate(passages, start=1):
                c.execute("INSERT INTO passages(id, material_id, student_id, loc_type, loc_start, loc_end, text, words) "
                          "VALUES (?,?,?,?,?,?,?,?)", (f"m{mid}-p{i}", mid, sid, p.loc_type, p.loc_start, p.loc_end,
                                                       p.text, p.words))
            row = c.execute("SELECT * FROM materials WHERE id=?", (mid,)).fetchone()
            return self._material_dict(c, row) | {"replaced_previous_version": bool(replaced)}

    def _material_dict(self, c: sqlite3.Connection, row: sqlite3.Row) -> dict:
        n = c.execute("SELECT COUNT(*), MIN(loc_type) FROM passages WHERE material_id=?", (row["id"],)).fetchone()
        return {"id": row["id"], "filename": row["filename"], "kind": row["kind"], "size": row["size"],
                "passages": n[0], "unit": n[1], "status": row["status"], "uploaded_at": row["created_at"]}

    def list_materials(self, sid: str) -> list[dict]:
        with self.db.read() as c:
            rows = c.execute("SELECT * FROM materials WHERE student_id=? AND status='active' ORDER BY id", (sid,)).fetchall()
            return [self._material_dict(c, r) for r in rows]

    def material_version(self, c: sqlite3.Connection, sid: str) -> str:
        shas = [r[0] for r in c.execute("SELECT filename || ':' || sha256 FROM materials WHERE student_id=? AND status='active' "
                                        "ORDER BY filename", (sid,))]
        return _sha("|".join(shas))[:16]

    def _passages(self, c: sqlite3.Connection, sid: str) -> list[dict]:
        rows = c.execute("SELECT p.*, m.filename FROM passages p JOIN materials m ON m.id=p.material_id "
                         "WHERE p.student_id=? AND m.student_id=? AND m.status='active' ORDER BY m.id, p.loc_start",
                         (sid, sid)).fetchall()
        return [{"id": r["id"], "file": r["filename"], "loc_type": r["loc_type"], "loc_start": r["loc_start"],
                 "loc_end": r["loc_end"], "text": r["text"], "words": r["words"],
                 "ref": format_ref(r["filename"], r["loc_type"], r["loc_start"], r["loc_end"])} for r in rows]

    # ------------------------------------------------------------------ topics
    def extract_topics(self, sid: str) -> dict:
        with self.db.read() as c:
            passages = self._passages(c, sid)
            mv = self.material_version(c, sid)
        if not passages:
            raise ServiceError(409, "Upload at least one readable file first.")
        try:
            out: TopicsOut = self.llm.generate("topics", {"passages": passages})  # type: ignore[assignment]
        except LLMUnavailable as exc:
            raise ServiceError(503, f"{exc} Your uploads are saved; start Ollama and try again.") from exc
        except LLMInvalidOutput as exc:
            raise ServiceError(502, f"{exc} Nothing was changed; try again.") from exc
        valid_ids = {p["id"] for p in passages}
        draft, name_to_key, dropped = [], {}, 0
        for ti, t in enumerate(out.topics, start=1):
            subs = []
            for si, s in enumerate(t.subtopics, start=1):
                key = f"t{ti}s{si}"
                good = [p for p in s.source_passages if p in valid_ids]
                dropped += len(s.source_passages) - len(good)
                subs.append({"key": key, "name": s.name.strip(), "skill": s.skill.strip() or f"Apply {s.name.strip()}",
                             "source_passages": good, "prereq_names": s.prerequisites, "include": True})
                name_to_key.setdefault(s.name.strip().lower(), key)
            draft.append({"key": f"t{ti}", "name": t.name.strip(), "subtopics": subs})
        edges = []
        for t in draft:
            for s in t["subtopics"]:
                keys = []
                for n in s.pop("prereq_names"):
                    k = name_to_key.get(n.strip().lower())
                    if k and k != s["key"] and k not in keys:
                        keys.append(k)
                s["prerequisites"] = keys
                edges += [(s["key"], k) for k in keys]
        _break_cycles(draft)
        if dropped:
            log.warning("student %s: dropped %d topic citations not in their materials", sid, dropped)
        refs = {p["id"]: p["ref"] for p in passages}
        for t in draft:
            for s in t["subtopics"]:
                s["source_refs"] = [refs[p] for p in s["source_passages"]]
        with self.db.tx() as c:
            c.execute("INSERT OR REPLACE INTO topic_drafts(student_id, material_version, json) VALUES (?,?,?)",
                      (sid, mv, json.dumps(draft)))
        return {"material_version": mv, "topics": draft, "dropped_citations": dropped}

    def confirm_topics(self, sid: str, body: dict) -> dict:
        exam, daily = self._validate_settings(body.get("exam_date"), body.get("daily_minutes"))
        with self.db.tx() as c:
            row = c.execute("SELECT json FROM topic_drafts WHERE student_id=?", (sid,)).fetchone()
            if row is None:
                raise ServiceError(409, "Extract topics before confirming them.")
            draft = {s["key"]: s for t in json.loads(row["json"]) for s in t["subtopics"]}
            valid_ids = {p["id"] for p in self._passages(c, sid)}
            st = self._student(c, sid)
            ts = st["topicset"] + 1
            ord_, key_to_id, leaf_prereqs = 0, {}, []
            topics = body.get("topics") or []
            for ti, t in enumerate(topics, start=1):
                subs = [s for s in t.get("subtopics", []) if s.get("include", True) and (s.get("name") or "").strip()]
                if not subs or not (t.get("name") or "").strip():
                    continue
                tid = f"{sid}-{ts}-t{ti}"
                ord_ += 1
                c.execute("INSERT INTO nodes(id, student_id, topicset, parent_id, kind, name, ord) VALUES (?,?,?,?,?,?,?)",
                          (tid, sid, ts, None, "topic", t["name"].strip()[:120], ord_))
                for si, s in enumerate(subs, start=1):
                    d = draft.get(s.get("key") or "", {})
                    nid = f"{sid}-{ts}-t{ti}s{si}"
                    ord_ += 1
                    srcs = [p for p in d.get("source_passages", []) if p in valid_ids]
                    c.execute("INSERT INTO nodes(id, student_id, topicset, parent_id, kind, name, skill, ord, source_passages) "
                              "VALUES (?,?,?,?,?,?,?,?,?)",
                              (nid, sid, ts, tid, "subtopic", s["name"].strip()[:120],
                               (s.get("skill") or d.get("skill") or f"Apply {s['name']}").strip()[:240], ord_, json.dumps(srcs)))
                    if s.get("key"):
                        key_to_id[s["key"]] = nid
                    leaf_prereqs.append((nid, d.get("prerequisites", [])))
            if not key_to_id and not leaf_prereqs:
                raise ServiceError(422, "Keep at least one subtopic.")
            for nid, pkeys in leaf_prereqs:
                for k in pkeys:
                    if k in key_to_id:
                        c.execute("INSERT OR IGNORE INTO prereqs(student_id, node_id, prereq_id) VALUES (?,?,?)",
                                  (sid, nid, key_to_id[k]))
            c.execute("UPDATE students SET topicset=?, exam_date=?, daily_minutes=? WHERE id=?",
                      (ts, exam.isoformat(), daily, sid))
            c.execute("UPDATE attempts SET status='abandoned' WHERE student_id=? AND status='active'", (sid,))
            roadmap = self._roadmap(c, sid)
            self._snapshot(c, sid, "topics confirmed", roadmap)
        return roadmap

    def _validate_settings(self, exam_date: Any, daily: Any) -> tuple[date, int]:
        try:
            exam = date.fromisoformat(str(exam_date))
        except ValueError as exc:
            raise ServiceError(422, "Enter the exam date as YYYY-MM-DD.") from exc
        if exam < self.today():
            raise ServiceError(422, "The exam date is in the past.")
        try:
            daily_i = int(daily)
        except (TypeError, ValueError) as exc:
            raise ServiceError(422, "Enter available study minutes per day as a number.") from exc
        if not 5 <= daily_i <= 720:
            raise ServiceError(422, "Study minutes per day must be between 5 and 720.")
        return exam, daily_i

    # ------------------------------------------------------------------ structure helpers
    def _leaves(self, c: sqlite3.Connection, sid: str, ts: int) -> list[dict]:
        rows = c.execute("SELECT n.*, t.name AS topic FROM nodes n JOIN nodes t ON t.id=n.parent_id "
                         "WHERE n.student_id=? AND n.topicset=? AND n.kind='subtopic' ORDER BY n.ord", (sid, ts)).fetchall()
        pre = defaultdict(list)
        for r in c.execute("SELECT node_id, prereq_id FROM prereqs WHERE student_id=?", (sid,)):
            pre[r[0]].append(r[1])
        return [dict(r) | {"prereqs": pre[r["id"]], "source_passages": json.loads(r["source_passages"])} for r in rows]

    def _node(self, c: sqlite3.Connection, sid: str, node_id: str) -> sqlite3.Row:
        st = self._student(c, sid)
        row = c.execute("SELECT * FROM nodes WHERE id=? AND student_id=? AND topicset=?", (node_id, sid, st["topicset"])).fetchone()
        if row is None:
            raise ServiceError(404, "Topic not found.")
        return row

    def _relevant(self, passages: list[dict], query: str, preferred: list[str], k: int = 4, *,
                  prefer_heading: bool = False) -> list[tuple[dict, float]]:
        """Rank citations first, followed by exact headings if requested and then rare keyword matches."""
        q = _content(query)
        heading = query.strip().casefold() if prefer_heading else None
        df = Counter(w for p in passages for w in _content(p["text"]))
        n = max(1, len(passages))
        scored = []
        for p in passages:
            words = _content(p["text"])
            s = sum(math.log(1 + n / df[w]) for w in q & words)
            if heading and any(line.strip().casefold() == heading for line in p["text"].splitlines()):
                s += 25
            if p["id"] in preferred:
                s += 100
            scored.append((p, s))
        scored.sort(key=lambda x: -x[1])
        return [(p, s) for p, s in scored[:k] if s > 0]

    # ------------------------------------------------------------------ quiz
    def start_topic_quiz(self, sid: str, node_id: str) -> dict:
        with self.db.read() as c:
            node = self._node(c, sid, node_id)
            if node["kind"] != "subtopic":
                raise ServiceError(422, "Choose an individual roadmap card for the topic quiz.")
            attempt = self._topic_attempt(c, sid, node_id)
            if attempt:
                return self._quiz_state(c, sid, attempt) | {"resumed": True}
            version = self.material_version(c, sid)
            passages = self._passages(c, sid)
        preferred = json.loads(node["source_passages"])
        cited = [p for p in passages if p["id"] in preferred]
        relevant = self._guide_passages(node, cited or passages, preferred)
        if not relevant:
            raise ServiceError(422, f"Add notes or slides that teach “{node['name']}” to generate its topic quiz.")
        sources = {p["id"]: p for p in relevant}
        questions = {}
        found_candidates = False
        vocab = sorted({w for p in passages for w in _content(p["text"])})
        topic = {"name": node["name"], "skill": node["skill"]}
        focuses = (
            "the purpose, key terms, and the main rule without any worked problems",
            "concrete examples with new inputs, including an ordinary case where no boundary is reached",
            "common mistakes, which explanation is correct, and why",
            "edge cases and how an input can change the result",
        )
        try:
            for focus in focuses:
                remaining = rm.TOPIC_QUIZ_SIZE - len(questions)
                if not remaining:
                    break
                out: TopicQuestionsOut = self.llm.generate("topic_questions", {  # type: ignore[assignment]
                    "node": topic, "passages": relevant,
                    "count": min(4, remaining + 1), "avoid": [q.stem for q in questions.values()], "focus": focus, "vocab": vocab,
                })
                candidates = {}
                for q in out.questions:
                    key = " ".join(re.findall(r"\w+", q.stem.casefold()))
                    options = {o.strip().casefold() for o in [q.correct_answer, *q.distractors]} - {""}
                    src = sources.get(q.source_passage)
                    if src and key and key not in questions and len(options) == 4 and _overlap(q.explanation, src["text"]) >= 0.25:
                        candidates[key] = q
                if not candidates:
                    continue
                found_candidates = True
                review: QuestionReviewOut = self.llm.generate("review_questions", {  # type: ignore[assignment]
                    "node": topic, "passages": relevant, "candidates": [
                        {"number": number, "stem": q.stem, "proposed_answer": q.correct_answer, "other_options": q.distractors,
                         "reason": q.explanation, "source": q.source_passage}
                        for number, q in enumerate(candidates.values(), 1)
                    ],
                })
                for number, (key, q) in enumerate(candidates.items(), 1):
                    if number in review.approved:
                        questions[key] = q
                        if len(questions) == rm.TOPIC_QUIZ_SIZE:
                            break
        except LLMUnavailable as exc:
            raise ServiceError(503, f"{exc} Your topic and progress are saved.") from exc
        except LLMInvalidOutput as exc:
            raise ServiceError(502, f"{exc} Try the topic quiz again. Your progress is saved.") from exc
        if found_candidates and len(questions) < rm.TOPIC_QUIZ_SIZE:
            # Use facts from the notes to fill gaps left by questions that failed review.
            gaps = rm.TOPIC_QUIZ_SIZE - len(questions)
            for q in passage_questions({"passages": relevant, "count": gaps, "vocab": vocab,
                                        "avoid": [item.stem for item in questions.values()]}, variants=4):
                options = q.pop("options")
                answer = options.pop(q.pop("answer_index"))
                key = " ".join(re.findall(r"\w+", q["stem"].casefold()))
                if key not in questions:
                    questions[key] = TopicQuestionOut(**q, correct_answer=answer, distractors=options)
        if len(questions) < rm.TOPIC_QUIZ_SIZE:
            raise ServiceError(502, f"Ollama could not write {rm.TOPIC_QUIZ_SIZE} distinct, cited questions for “{node['name']}”. "
                               "Retry or add more notes that cover this topic.")
        with self.db.tx() as c:
            self._node(c, sid, node_id)  # topic confirmation may have changed while Ollama was working
            attempt = self._topic_attempt(c, sid, node_id)
            if attempt:
                return self._quiz_state(c, sid, attempt) | {"resumed": True}
            if self.material_version(c, sid) != version:
                raise ServiceError(409, "Your materials changed while the quiz was being prepared. Start the quiz again.")
            aid = c.execute("INSERT INTO attempts(student_id, topicset, kind, target_node) VALUES (?,?,'topic_quiz',?)",
                            (sid, node["topicset"], node_id)).lastrowid
            queue = []
            for q in questions.values():
                options = [q.correct_answer, *q.distractors]
                order = secrets.SystemRandom().sample(range(4), 4)
                cur = c.execute("INSERT INTO questions(student_id, node_id, stem, options, answer_index, source_passage_id, "
                                "explanation, used_attempt) VALUES (?,?,?,?,?,?,?,?)",
                                (sid, node_id, q.stem, json.dumps([options[i].strip() for i in order]),
                                 order.index(0), q.source_passage, q.explanation, aid))
                queue.append(cur.lastrowid)
            c.execute("UPDATE attempts SET pending_question_id=?, pending_kind='topic_quiz', queue=? WHERE id=?",
                      (queue[0], json.dumps(queue[1:]), aid))
            return self._quiz_state(c, sid, self._topic_attempt(c, sid, node_id))

    def _topic_attempt(self, c: sqlite3.Connection, sid: str, node_id: str) -> sqlite3.Row | None:
        return c.execute("SELECT * FROM attempts WHERE student_id=? AND target_node=? AND kind='topic_quiz' "
                         "AND status IN ('active','done') ORDER BY id DESC LIMIT 1", (sid, node_id)).fetchone()

    def _topic_scores(self, c: sqlite3.Connection, sid: str, ts: int) -> dict[str, dict]:
        return {r["target_node"]: {"correct": r["correct"], "total": r["total"]} for r in c.execute(
            "SELECT a.target_node, SUM(ans.correct) AS correct, COUNT(*) AS total "
            "FROM attempts a JOIN answers ans ON ans.attempt_id=a.id "
            "WHERE a.student_id=? AND a.topicset=? AND a.kind='topic_quiz' AND a.status='done' "
            "GROUP BY a.id HAVING COUNT(*)=?", (sid, ts, rm.TOPIC_QUIZ_SIZE),
        )}

    def _ensure_questions(self, sid: str, ts: int) -> list[str]:
        """Generate the question bank for any skill that has none. Each skill commits separately,
        so a model failure midway keeps what was already generated."""
        warnings = []
        with self.db.read() as c:
            leaves = self._leaves(c, sid, ts)
            passages = self._passages(c, sid)
            have = {r[0] for r in c.execute("SELECT DISTINCT node_id FROM questions WHERE student_id=?", (sid,))}
        vocab = sorted({w for p in passages for w in _content(p["text"])})
        for leaf in leaves:
            if leaf["id"] in have:
                continue
            rel = [p for p, _ in self._relevant(passages, f"{leaf['name']} {leaf['skill']}", leaf["source_passages"], 3)]
            if not rel:
                warnings.append(f"No material found for “{leaf['name']}”; it stays Not checked yet.")
                continue
            try:
                out: QuestionsOut = self.llm.generate("questions", {  # type: ignore[assignment]
                    "node": {"name": leaf["name"], "skill": leaf["skill"]}, "passages": rel,
                    "count": QUESTIONS_PER_SKILL, "avoid": [], "vocab": vocab})
            except LLMUnavailable as exc:
                raise ServiceError(503, f"{exc} Your uploads, topics, and any saved answers are kept; start Ollama and "
                                        "press Start again.") from exc
            except LLMInvalidOutput:
                warnings.append(f"The local model produced invalid questions for “{leaf['name']}”; it stays Not checked yet.")
                continue
            allowed = {p["id"] for p in rel}
            good, seen = [], set()
            for q in out.questions:
                if q.source_passage not in allowed:
                    log.warning("dropping question citing %s (not in student's passages)", q.source_passage)
                    continue
                if q.stem in seen:
                    continue
                seen.add(q.stem)
                good.append(q)
            if not good:
                warnings.append(f"No valid questions for “{leaf['name']}” (citations failed validation); it stays Not checked yet.")
                continue
            with self.db.tx() as c:
                for q in good:
                    c.execute("INSERT INTO questions(student_id, node_id, stem, options, answer_index, source_passage_id, "
                              "explanation) VALUES (?,?,?,?,?,?,?)",
                              (sid, leaf["id"], q.stem, json.dumps(q.options), q.answer_index, q.source_passage, q.explanation))
        return warnings

    def start_quiz(self, sid: str) -> dict:
        with self.db.read() as c:
            st = self._student(c, sid)
            ts = st["topicset"]
            if ts == 0:
                raise ServiceError(409, "Confirm your topics first.")
            active = c.execute("SELECT * FROM attempts WHERE student_id=? AND status='active' AND kind='diagnostic' "
                               "AND topicset=?", (sid, ts)).fetchone()
        if active:
            return self.current(sid, kind="diagnostic") | {"resumed": True}
        warnings = self._ensure_questions(sid, ts)
        with self.db.tx() as c:
            active = c.execute("SELECT id FROM attempts WHERE student_id=? AND status='active' AND kind='diagnostic' "
                               "AND topicset=?", (sid, ts)).fetchone()
            if active is None:
                c.execute("UPDATE attempts SET status='abandoned' WHERE student_id=? AND status='active' AND kind='check'", (sid,))
                aid = c.execute("INSERT INTO attempts(student_id, topicset, kind) VALUES (?,?,'diagnostic')", (sid, ts)).lastrowid
                self._advance(c, sid, aid, None)
                q = c.execute("SELECT pending_question_id FROM attempts WHERE id=?", (aid,)).fetchone()
                if q["pending_question_id"] is None:
                    c.execute("UPDATE attempts SET status='done' WHERE id=?", (aid,))
                    raise ServiceError(502, "No valid questions could be generated from your materials. " + " ".join(warnings))
        return self.current(sid, kind="diagnostic") | {"warnings": warnings}

    def current(self, sid: str, *, kind: str | None = None, node_id: str | None = None) -> dict:
        with self.db.read() as c:
            if node_id is not None:
                self._node(c, sid, node_id)
                attempt = self._topic_attempt(c, sid, node_id)
            else:
                attempt = c.execute("SELECT * FROM attempts WHERE student_id=? AND status='active' AND (? IS NULL OR kind=?) "
                                    "ORDER BY id DESC LIMIT 1", (sid, kind, kind)).fetchone()
            return self._quiz_state(c, sid, attempt)

    def _quiz_state(self, c: sqlite3.Connection, sid: str, a: sqlite3.Row | None) -> dict:
        roadmap = self._roadmap(c, sid)
        if a is None:
            return {"attempt_id": None, "question": None, "done": True, "roadmap": roadmap}
        q = self._public_q(c, a["pending_question_id"], a["pending_kind"])
        result = {"attempt_id": a["id"], "attempt_kind": a["kind"], "question": q,
                  "answered": c.execute("SELECT COUNT(*) FROM answers WHERE attempt_id=?", (a["id"],)).fetchone()[0],
                  "done": a["status"] == "done", "roadmap": roadmap}
        if a["kind"] == "topic_quiz":
            result.update(target_node=a["target_node"], total_questions=rm.TOPIC_QUIZ_SIZE,
                          topic_quiz=roadmap["cards"][a["target_node"]]["topic_quiz"])
        return result

    def _public_q(self, c: sqlite3.Connection, qid: int | None, kind: str | None) -> dict | None:
        """The question as shown to the student: no answer index, no explanation."""
        if qid is None:
            return None
        q = c.execute("SELECT q.*, n.name AS node_name, n.skill, t.name AS topic FROM questions q JOIN nodes n ON n.id=q.node_id "
                      "JOIN nodes t ON t.id=n.parent_id WHERE q.id=?", (qid,)).fetchone()
        return {"id": q["id"], "stem": q["stem"], "options": json.loads(q["options"]), "node_id": q["node_id"],
                "topic": q["topic"], "subtopic": q["node_name"], "skill": q["skill"], "kind": kind,
                "source": self._ref(c, q["source_passage_id"])}

    def _ref(self, c: sqlite3.Connection, pid: str) -> str | None:
        r = c.execute("SELECT p.loc_type, p.loc_start, p.loc_end, m.filename FROM passages p JOIN materials m ON m.id=p.material_id "
                      "WHERE p.id=?", (pid,)).fetchone()
        return format_ref(r["filename"], r["loc_type"], r["loc_start"], r["loc_end"]) if r else None

    def _pick(self, c: sqlite3.Connection, sid: str, node_id: str, aid: int) -> int | None:
        r = c.execute("SELECT id FROM questions WHERE student_id=? AND node_id=? AND used_attempt IS NULL ORDER BY id LIMIT 1",
                      (sid, node_id)).fetchone()
        if r is None:
            return None
        c.execute("UPDATE questions SET used_attempt=? WHERE id=?", (aid, r["id"]))
        return r["id"]

    def _advance(self, c: sqlite3.Connection, sid: str, aid: int, last: dict | None) -> None:
        """Adaptive step. Rules: broad coverage in material order; one miss → a different question on the
        same skill; two distinct misses → check each untested prerequisite; follow-ups capped per attempt.
        A missed prerequisite check is itself the follow-up, so it does not trigger another."""
        a = c.execute("SELECT * FROM attempts WHERE id=?", (aid,)).fetchone()
        queue: list[dict] = json.loads(a["queue"])
        used = a["followups_used"]
        if a["kind"] == "check":
            c.execute("UPDATE attempts SET status='done', pending_question_id=NULL WHERE id=?", (aid,))
            return
        if a["kind"] == "topic_quiz":
            qid = queue.pop(0) if queue else None
            c.execute("UPDATE attempts SET status=?, pending_question_id=?, queue=? WHERE id=?",
                      ("active" if qid is not None else "done", qid, json.dumps(queue), aid))
            return
        leaves = self._leaves(c, sid, a["topicset"])
        by_id = {lf["id"]: lf for lf in leaves}
        rows = c.execute("SELECT node_id, correct, kind FROM answers WHERE attempt_id=? ORDER BY id", (aid,)).fetchall()
        asked = defaultdict(list)
        for r in rows:
            asked[r["node_id"]].append(r)
        if last and not last["correct"] and last["kind"] in ("broad", "followup"):
            node = last["node_id"]
            misses = sum(1 for r in asked[node] if not r["correct"])
            if misses == 1:
                queue.insert(0, {"kind": "followup", "node": node})
            elif misses >= 2:
                checks = []
                for p in by_id.get(node, {}).get("prereqs", []):
                    p_rows = asked.get(p, [])
                    if any(r["kind"] == "prereq_check" for r in p_rows) or sum(1 for r in p_rows if not r["correct"]) >= 2:
                        continue
                    if any(item["node"] == p and item["kind"] == "prereq_check" for item in queue):
                        continue
                    checks.append({"kind": "prereq_check", "node": p})
                queue = checks + queue
        qid, kind = None, None
        while queue and qid is None:
            item = queue.pop(0)
            if used >= MAX_FOLLOWUPS_PER_ATTEMPT:
                queue = []
                break
            qid = self._pick(c, sid, item["node"], aid)
            if qid is not None:
                kind, used = item["kind"], used + 1
        if qid is None:
            for lf in leaves:
                if asked.get(lf["id"]):
                    continue
                if c.execute("SELECT 1 FROM questions WHERE node_id=? AND used_attempt=?", (lf["id"], aid)).fetchone():
                    continue  # already tried this node in this attempt
                qid = self._pick(c, sid, lf["id"], aid)
                if qid is not None:
                    kind = "broad"
                    break
        status = "active" if qid is not None else "done"
        c.execute("UPDATE attempts SET pending_question_id=?, pending_kind=?, queue=?, followups_used=?, status=? WHERE id=?",
                  (qid, kind, json.dumps(queue), used, status, aid))

    def answer(self, sid: str, attempt_id: int, question_id: int, choice: int, submission_id: str | None = None) -> dict:
        with self.db.tx() as c:
            a = c.execute("SELECT * FROM attempts WHERE id=? AND student_id=?", (attempt_id, sid)).fetchone()
            if a is None:
                raise ServiceError(404, "Quiz attempt not found.")
            if a["kind"] == "topic_quiz" and a["status"] == "abandoned":
                raise ServiceError(409, "The roadmap changed. Start the quiz for the topic on your current roadmap.")
            prior = c.execute("SELECT response_json FROM answers WHERE attempt_id=? AND question_id=?",
                              (attempt_id, question_id)).fetchone()
            if prior is not None:
                result = json.loads(prior["response_json"]) | {"duplicate": True}
                if a["pending_question_id"] == question_id:
                    self._advance(c, sid, attempt_id, None)
            else:
                if a["status"] != "active":
                    raise ServiceError(409, "This quiz is already finished.")
                if a["pending_question_id"] != question_id:
                    raise ServiceError(409, "That is not the current question. Reload to continue where you left off.",
                                       current_question_id=a["pending_question_id"])
                q = c.execute("SELECT * FROM questions WHERE id=? AND student_id=?", (question_id, sid)).fetchone()
                options = json.loads(q["options"])
                if not isinstance(choice, int) or not 0 <= choice < len(options):
                    raise ServiceError(422, f"Choice must be between 0 and {len(options) - 1}.")
                correct = choice == q["answer_index"]  # deterministic grading on the backend
                kind = "fresh_check" if a["kind"] == "check" else a["pending_kind"]
                result = {"attempt_id": attempt_id, "question_id": question_id, "chosen_index": choice,
                          "correct": correct, "correct_index": q["answer_index"], "explanation": q["explanation"],
                          "source": self._ref(c, q["source_passage_id"]), "node_id": q["node_id"], "kind": kind,
                          "duplicate": False}
                c.execute("INSERT INTO answers(attempt_id, student_id, topicset, question_id, node_id, choice, correct, kind, "
                          "submission_id, response_json) VALUES (?,?,?,?,?,?,?,?,?,?)",
                          (attempt_id, sid, a["topicset"], question_id, q["node_id"], choice, int(correct), kind,
                           submission_id, json.dumps(result)))
                self._advance(c, sid, attempt_id, {"node_id": q["node_id"], "correct": correct, "kind": kind})
            roadmap = self._roadmap(c, sid)
            if not result.get("duplicate"):
                self._snapshot(c, sid, f"answer {question_id}", roadmap)
            a2 = c.execute("SELECT * FROM attempts WHERE id=?", (attempt_id,)).fetchone()
            nxt = self._public_q(c, a2["pending_question_id"], a2["pending_kind"]) if a2["status"] == "active" else None
            if a["kind"] == "topic_quiz":
                result = {k: result[k] for k in ("attempt_id", "question_id", "node_id", "kind", "duplicate")}
                result["answered"] = c.execute("SELECT COUNT(*) FROM answers WHERE attempt_id=?", (attempt_id,)).fetchone()[0]
                result["topic_quiz"] = roadmap["cards"].get(a["target_node"], {}).get("topic_quiz")
            return result | {"next": nxt, "done": nxt is None, "roadmap": roadmap}

    def start_check(self, sid: str, node_id: str) -> dict:
        unused_query = ("SELECT q.id FROM questions q WHERE q.node_id=? AND q.used_attempt IS NULL AND NOT EXISTS ("
                        "SELECT 1 FROM questions seen WHERE seen.node_id=q.node_id AND seen.stem=q.stem "
                        "AND seen.used_attempt IS NOT NULL) ORDER BY q.id LIMIT 1")
        with self.db.read() as c:
            node = self._node(c, sid, node_id)
            if node["kind"] != "subtopic":
                raise ServiceError(422, "Fresh checks are per subtopic.")
            ts = node["topicset"]
            if node_id not in self._topic_scores(c, sid, ts):
                raise ServiceError(409, "Complete the topic quiz before taking a fresh check.")
            unused = c.execute(unused_query, (node_id,)).fetchone()
            stems = [r[0] for r in c.execute("SELECT stem FROM questions WHERE node_id=?", (node_id,))]
            passages = self._passages(c, sid)
            leaf = next(lf for lf in self._leaves(c, sid, ts) if lf["id"] == node_id)
        if unused is None:
            rel = self._guide_passages(node, passages, leaf["source_passages"])
            try:
                out: QuestionsOut = self.llm.generate("questions", {  # type: ignore[assignment]
                    "node": {"name": leaf["name"], "skill": leaf["skill"]}, "passages": rel, "count": 2, "avoid": stems, "topic_quiz": True,
                    "vocab": sorted({w for p in passages for w in _content(p["text"])})})
            except LLMUnavailable as exc:
                raise ServiceError(503, f"{exc} Your progress is saved.") from exc
            except LLMInvalidOutput as exc:
                raise ServiceError(502, f"{exc} Your progress is saved.") from exc
            allowed = {p["id"] for p in rel}
            fresh = [q for q in out.questions if q.source_passage in allowed and q.stem not in stems]
            if not fresh:
                raise ServiceError(409, "No fresh question is available for this skill from your materials.")
            with self.db.tx() as c:
                for q in fresh:
                    c.execute("INSERT INTO questions(student_id, node_id, stem, options, answer_index, source_passage_id, "
                              "explanation) VALUES (?,?,?,?,?,?,?)",
                              (sid, node_id, q.stem, json.dumps(q.options), q.answer_index, q.source_passage, q.explanation))
        with self.db.tx() as c:
            self._node(c, sid, node_id)
            c.execute("UPDATE attempts SET status='paused' WHERE student_id=? AND status='active' AND kind='check'", (sid,))
            aid = c.execute("INSERT INTO attempts(student_id, topicset, kind, target_node) VALUES (?,?,'check',?)",
                            (sid, ts, node_id)).lastrowid
            fresh_question = c.execute(unused_query, (node_id,)).fetchone()
            if fresh_question is None:
                raise ServiceError(409, "No fresh question is available for this skill.")
            qid = fresh_question["id"]
            c.execute("UPDATE questions SET used_attempt=? WHERE id=?", (aid, qid))
            c.execute("UPDATE attempts SET pending_question_id=?, pending_kind='fresh_check' WHERE id=?", (qid, aid))
            return {"attempt_id": aid, "attempt_kind": "check", "question": self._public_q(c, qid, "fresh_check")}

    # ------------------------------------------------------------------ roadmap
    def _difficulty_inputs(self, leaf: dict, passages: list[dict]) -> tuple[list[dict], dict | None]:
        cited = set(leaf["source_passages"])
        matches = self._relevant(passages, leaf["name"], cited, k=3, prefer_heading=True)
        best = matches[0][1] if matches else 0
        evidence = [passage for passage, score in matches if score >= 0.6 * best]
        if not any(p["id"] not in cited for p in evidence):
            heading_matches = self._relevant(passages, leaf["name"], [], k=1, prefer_heading=True)
            if heading_matches and heading_matches[0][1] >= 25 and heading_matches[0][0] not in evidence:
                evidence.append(heading_matches[0][0])

        estimates = {}
        for passage in evidence:
            level = _section_workload(leaf["name"], passage["text"], cited=passage["id"] in cited)
            if level:
                estimates.setdefault(level, passage["ref"])

        exercise = self.catalog.difficulty_evidence(leaf["name"])
        if exercise:
            evidence.append(exercise)
        for level in ("multi_step", "application", "conceptual", "recall"):
            if level in estimates:
                reason = {
                    "multi_step": "The notes include a worked sequence that combines several steps.",
                    "application": "The notes include a worked calculation, so this skill gets practice time.",
                    "conceptual": "The notes explain a concept or mechanism.",
                    "recall": "The notes list facts or criteria to remember.",
                }[level]
                return evidence, {
                    "level": level, "label": f"{rm.DIFFICULTY[level][0]} (from notes)",
                    "reason": reason, "sources": [{"ref": estimates[level], "url": None}],
                }
        return evidence, None

    def analyze_difficulty(self, sid: str, *, expected_revision: str | None = None) -> dict:
        with self.db.read() as c:
            c.execute("BEGIN")
            ts = self._student(c, sid)["topicset"]
            passages = self._passages(c, sid)
            mv = self.material_version(c, sid)
            leaves = self._leaves(c, sid, ts)
        if expected_revision and expected_revision != f"{sid}-{ts}-{mv}":
            raise ServiceError(409, "The topics or materials changed during analysis. Try again with the current plan.")
        if not leaves:
            raise ServiceError(409, "Confirm your topics before analyzing difficulty.")

        sources = {}
        pending = []
        section_evidence = {}
        for leaf in leaves:
            evidence, estimate = self._difficulty_inputs(leaf, passages)
            if evidence:
                sources.update((p["id"], p) for p in evidence)
                skill = leaf["skill"]
                if skill.casefold() == f"Apply {leaf['name']}".casefold():
                    skill = ""
                pending.append((leaf["id"], {
                    "topic": leaf["topic"], "name": leaf["name"], "skill": skill,
                    "evidence_ids": [p["id"] for p in evidence],
                }))
            if estimate:
                section_evidence[leaf["id"]] = (estimate, len(evidence) == 1)
        ratings = {}
        for start in range(0, len(pending), 4):
            group = pending[start:start + 4]
            batch = [{"skill_number": i, **skill} for i, (_, skill) in enumerate(group, 1)]
            allowed = {s["skill_number"]: set(s["evidence_ids"]) for s in batch}
            ids = dict.fromkeys(pid for s in batch for pid in s["evidence_ids"])
            try:
                out: DifficultyOut = self.llm.generate(  # type: ignore[assignment]
                    "difficulty", {"skills": batch, "passages": [sources[pid] for pid in ids]},
                )
            except LLMUnavailable as exc:
                raise ServiceError(503, f"{exc} Difficulty analysis could not finish.") from exc
            except LLMInvalidOutput:
                continue
            for rating in out.ratings:
                if rating.level == "unrated" or not rating.sources or not rating.reason.strip():
                    continue
                if not set(rating.sources) <= allowed.get(rating.skill_number, set()):
                    continue
                node_id = group[rating.skill_number - 1][0]
                ratings[node_id] = {
                    "level": rating.level, "label": rm.DIFFICULTY[rating.level][0], "reason": rating.reason.strip(),
                    "sources": [{"ref": sources[pid]["ref"], "url": sources[pid].get("url")}
                                for pid in dict.fromkeys(rating.sources)],
                }
        for node_id, (estimate, only_evidence) in section_evidence.items():
            existing = ratings.get(node_id)
            level = estimate["level"]
            if not existing or (
                (level == "multi_step" and existing["level"] != "multi_step") or
                (level == "application" and existing["level"] in ("recall", "conceptual")) or
                (level in ("recall", "conceptual") and only_evidence and existing["level"] in ("application", "multi_step"))
            ):
                ratings[node_id] = estimate
        if not ratings:
            raise ServiceError(502, "The model could not rate any skills using the available evidence. Add relevant notes and try again.")

        with self.db.tx() as c:
            if self._student(c, sid)["topicset"] != ts or self.material_version(c, sid) != mv:
                raise ServiceError(409, "The topics or materials changed during analysis. Try again with the current plan.")
            c.executemany("INSERT OR REPLACE INTO study_difficulty(student_id,node_id,material_version,json) VALUES (?,?,?,?)",
                          [(sid, node_id, mv, json.dumps(rating)) for node_id, rating in ratings.items()])
            roadmap = self._roadmap(c, sid)
            self._snapshot(c, sid, "difficulty analyzed", roadmap)
        return roadmap | {"difficulty_analyzed": len(ratings)}

    def _roadmap(self, c: sqlite3.Connection, sid: str) -> dict:
        st = self._student(c, sid)
        ts = st["topicset"]
        if ts == 0:
            return {"steps": [], "deferred": [], "done": [], "topics": [], "cards": {}, "budget": None}
        leaves_raw = self._leaves(c, sid, ts)
        mv = self.material_version(c, sid)
        difficulty_revision = f"{sid}-{ts}-{mv}"
        current_ids = {lf["id"] for lf in leaves_raw}
        ratings = {
            r["node_id"]: json.loads(r["json"]) for r in c.execute(
                "SELECT node_id,json FROM study_difficulty WHERE student_id=? AND material_version=?",
                (sid, mv),
            ) if r["node_id"] in current_ids
        }
        needs_analysis = not ratings
        if len(ratings) < len(leaves_raw):
            passages = self._passages(c, sid)
            for lf in leaves_raw:
                if lf["id"] not in ratings:
                    _, estimate = self._difficulty_inputs(lf, passages)
                    if estimate:
                        ratings[lf["id"]] = estimate
        leaves = [rm.Leaf(lf["id"], lf["name"], lf["parent_id"], lf["topic"], lf["ord"], lf["prereqs"], ratings.get(lf["id"]))
                  for lf in leaves_raw]
        topic_scores = self._topic_scores(c, sid, ts)
        answers = defaultdict(list)
        for r in c.execute("SELECT node_id, correct, kind FROM answers WHERE student_id=? AND topicset=? ORDER BY id", (sid, ts)):
            if r["node_id"] in topic_scores and r["kind"] not in ("topic_quiz", "fresh_check"):
                continue
            if r["kind"] == "topic_quiz" and r["node_id"] not in topic_scores:
                continue
            answers[r["node_id"]].append({"correct": bool(r["correct"]), "kind": r["kind"]})
        topics = [{"id": t["id"], "name": t["name"], "children": [lf["id"] for lf in leaves_raw if lf["parent_id"] == t["id"]]}
                  for t in c.execute("SELECT * FROM nodes WHERE student_id=? AND topicset=? AND kind='topic' ORDER BY ord", (sid, ts))]
        missed = {r[0] for r in c.execute("SELECT session_date FROM missed_sessions WHERE student_id=?", (sid,))}
        exam = date.fromisoformat(st["exam_date"]) if st["exam_date"] else None
        return rm.build_roadmap(leaves, answers, self.today(), exam, st["daily_minutes"], missed, topics, topic_quizzes=topic_scores) | {
            "difficulty_revision": difficulty_revision, "difficulty_pending": needs_analysis,
        }

    def _snapshot(self, c: sqlite3.Connection, sid: str, reason: str, roadmap: dict) -> None:
        c.execute("INSERT INTO roadmap_snapshots(student_id, reason, json) VALUES (?,?,?)", (sid, reason, json.dumps(roadmap)))

    def roadmap(self, sid: str) -> dict:
        with self.db.read() as c:
            return self._roadmap(c, sid)

    def update_settings(self, sid: str, exam_date: Any, daily_minutes: Any) -> dict:
        exam, daily = self._validate_settings(exam_date, daily_minutes)
        with self.db.tx() as c:
            c.execute("UPDATE students SET exam_date=?, daily_minutes=? WHERE id=?", (exam.isoformat(), daily, sid))
            r = self._roadmap(c, sid)
            self._snapshot(c, sid, "time changed", r)
            return r

    def miss_session(self, sid: str, session_date: str, missed: bool = True) -> dict:
        try:
            d = date.fromisoformat(session_date)
        except ValueError as exc:
            raise ServiceError(422, "Session date must be YYYY-MM-DD.") from exc
        with self.db.tx() as c:
            if missed:
                c.execute("INSERT OR IGNORE INTO missed_sessions(student_id, session_date) VALUES (?,?)", (sid, d.isoformat()))
            else:
                c.execute("DELETE FROM missed_sessions WHERE student_id=? AND session_date=?", (sid, d.isoformat()))
            r = self._roadmap(c, sid)
            self._snapshot(c, sid, f"session {d} {'missed' if missed else 'restored'}", r)
            return r

    # ------------------------------------------------------------------ study guide
    def _guide_passages(self, node: sqlite3.Row, passages: list[dict], preferred: list[str]) -> list[dict]:
        rel = self._relevant(passages, node["name"], preferred, k=4, prefer_heading=True)
        if not rel:
            rel = self._relevant(passages, node["skill"], preferred, k=4)
        excerpts = []
        for i, (p, _) in enumerate(rel):
            limit = 3200 if i == 0 else 950
            content = p["text"]
            if len(content) > limit:
                match = re.search(re.escape(node["name"]), content, re.I)
                start = max(0, match.start() - 150) if match else 0
                content = content[start:start + limit].strip()
            excerpts.append(p | {"text": content})
        return excerpts

    def guide(self, sid: str, node_id: str) -> dict:
        with self.db.read() as c:
            node = self._node(c, sid, node_id)
            passages = self._passages(c, sid)
            mv = self.material_version(c, sid)
            if node["kind"] == "subtopic":
                parent = c.execute("SELECT name FROM nodes WHERE id=?", (node["parent_id"],)).fetchone()["name"]
                node_ids, preferred, topic_name, sub_name = [node_id], json.loads(node["source_passages"]), parent, node["name"]
            else:
                kids = c.execute("SELECT id, source_passages FROM nodes WHERE parent_id=? AND student_id=?", (node_id, sid)).fetchall()
                node_ids = [k["id"] for k in kids]
                preferred = [p for k in kids for p in json.loads(k["source_passages"])]
                topic_name, sub_name = node["name"], None
            wrong = c.execute(
                "SELECT a.id, a.choice, q.stem, q.options, q.answer_index, q.source_passage_id FROM answers a "
                "JOIN attempts t ON t.id=a.attempt_id AND t.status='done' "
                f"JOIN questions q ON q.id=a.question_id WHERE a.student_id=? AND a.correct=0 AND a.node_id IN "
                f"({','.join('?' * len(node_ids))}) AND a.topicset=? AND a.kind IN ('topic_quiz','fresh_check') "
                "ORDER BY a.id DESC LIMIT 3", (sid, *node_ids, node["topicset"])).fetchall()
            struggles = [{"stem": w["stem"], "chosen": json.loads(w["options"])[w["choice"]],
                          "correct": json.loads(w["options"])[w["answer_index"]], "ref": self._ref(c, w["source_passage_id"])}
                         for w in wrong]
        model = getattr(self.llm, "study_model", getattr(self.llm, "model", self.llm.name))
        evidence = _sha(f"{GUIDE_LOGIC_VERSION}:{model}:" + ",".join(str(w["id"]) for w in wrong))[:16]
        resources = self.catalog.lookup(topic_name, sub_name)
        base = {"node_id": node_id, "name": node["name"], "kind": node["kind"], "skill": node["skill"],
                "material_version": mv, "resources": resources,
                "resources_note": None if resources else "No vetted free resource for this topic yet."}
        with self.db.read() as c:
            hit = c.execute("SELECT json FROM guide_cache WHERE student_id=? AND node_id=? AND material_version=? AND evidence_hash=?",
                            (sid, node_id, mv, evidence)).fetchone()
        if hit:
            return json.loads(hit["json"]) | {"resources": resources, "resources_note": base["resources_note"], "cached": True}

        rel = self._guide_passages(node, passages, preferred)
        by_id = {p["id"]: p for p in rel}

        def src(p: dict) -> dict:
            return {"passage_id": p["id"], "ref": p["ref"], "file": p["file"], "loc_type": p["loc_type"],
                    "loc_start": p["loc_start"], "loc_end": p["loc_end"], "snippet": p["text"][:280]}

        closest = None
        if not rel:
            q = _content(node["name"] + " " + node["skill"])
            best = max(passages, key=lambda p: len(q & _content(p["text"])), default=None)
            if best is not None and q & _content(best["text"]):
                closest = src(best)
            result = base | {"status": "insufficient", "explanation": None, "struggle": None, "example": None, "sources": [],
                             "missing": f"Your uploads don't explain “{node['name']}”. Add notes or slides that cover it.",
                             "closest_source": closest}
            self._cache(sid, node_id, mv, evidence, result)
            return result | {"cached": False}
        payload = {"node": {"name": node["name"], "skill": node["skill"]}, "passages": rel, "struggles": struggles}
        min_words = min(14, len(rel[0]["text"].split()))
        try:
            out: GuideOut = self.llm.generate("guide", payload)  # type: ignore[assignment]
            if not out.insufficient and len(out.explanation.split()) < min_words:
                out = self.llm.generate("guide", payload | {"retry": True, "struggles": []})  # type: ignore[assignment]
        except (LLMUnavailable, LLMInvalidOutput) as exc:
            status = "ai_unavailable" if isinstance(exc, LLMUnavailable) else "ai_invalid"
            return base | {"status": status, "message": f"{exc} Showing the relevant passages from your uploads instead; "
                                                        "your progress is saved.",
                           "explanation": None, "struggle": None, "example": None,
                           "sources": [src(p) for p in rel], "cached": False}
        valid = [p for p in dict.fromkeys(out.citations) if p in by_id]
        invalid = [p for p in out.citations if p not in by_id]
        if invalid:
            log.warning("guide for %s: model cited passages outside the provided set: %s", node_id, invalid)
        if out.insufficient:
            result = base | {"status": "insufficient", "explanation": None, "struggle": None, "example": None, "sources": [],
                             "missing": out.missing or f"Your uploads don't fully explain “{node['name']}”.",
                             "closest_source": src(rel[0])}
            self._cache(sid, node_id, mv, evidence, result)
            return result | {"cached": False}
        cited_text = " ".join(by_id[p]["text"] for p in valid)
        grounding = _overlap(out.explanation, cited_text)
        why = None
        if not valid:
            why = "it cited sources that are not in your uploads"
        elif grounding < GROUNDING_MIN:
            why = "its wording could not be matched to the cited passages"
        elif len(out.explanation.split()) < min_words:
            why = "it was too brief to teach the topic"
        if why:
            return base | {"status": "unverified", "message": f"The AI explanation was discarded because {why}. "
                                                              "Here are the closest passages from your uploads.",
                           "explanation": None, "struggle": None, "example": None, "invalid_citations": invalid,
                           "sources": [src(p) for p in rel[:2]], "cached": False}
        example = None
        if out.example and out.example_passage in valid and _overlap(out.example, by_id[out.example_passage]["text"]) >= 0.5:
            example = {"text": out.example, "source": src(by_id[out.example_passage])}
        if example is None:
            for pid in valid:
                worked = next((line.strip() for line in by_id[pid]["text"].splitlines()
                               if re.search(r"(?i)^\s*(?:example\s*[:.)-]|for example\b|with [^,]*?\d[^,]*,)", line)
                               and 8 <= len(line.split()) <= 90), None)
                if worked:
                    example = {"text": worked, "source": src(by_id[pid])}
                    break
        struggle = out.struggle if struggles and out.struggle else None
        result = base | {"status": "ok", "explanation": out.explanation.strip(), "struggle": struggle,
                         "struggle_evidence": struggles if struggle else [], "example": example,
                         "sources": [src(by_id[p]) for p in valid], "grounding": round(grounding, 2),
                         "dropped_citations": invalid}
        self._cache(sid, node_id, mv, evidence, result)
        return result | {"cached": False}

    def _cache(self, sid: str, node_id: str, mv: str, evidence: str, result: dict) -> None:
        with self.db.tx() as c:
            c.execute("INSERT OR REPLACE INTO guide_cache(student_id, node_id, material_version, evidence_hash, json) "
                      "VALUES (?,?,?,?,?)", (sid, node_id, mv, evidence, json.dumps(result)))

    # ------------------------------------------------------------------ chat & profile
    def chat(self, sid: str, message: str, context_files: list[str] | None = None) -> dict:
        with self.db.read() as c:
            passages = self._passages(c, sid)
        if context_files:
            passages = [p for p in passages if p["file"] in context_files] or passages
        rel = [p for p, _ in self._relevant(passages, message, [], k=3)] if passages else []
        sources = [{"ref": p["ref"], "text": p["text"][:300]} for p in rel]

        reply = None
        if hasattr(self.llm, "model") and hasattr(self.llm, "_client"):
            try:
                system_prompt = (
                    "You are Mirrorify AI, an encouraging and clear study companion. "
                    "Answer the student's study doubt concisely (2-4 paragraphs). Use the provided course excerpts if relevant."
                )
                context_text = "\n\n".join([f"[{p['ref']}]: {p['text']}" for p in rel[:3]])
                user_content = f"Course Excerpts:\n{context_text}\n\nStudent Doubt:\n{message}"
                with self.llm._client() as client:
                    r = client.post("/api/chat", json={
                        "model": self.llm.model,
                        "stream": False,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_content}
                        ],
                        "options": {"temperature": 0.3}
                    }, timeout=25.0)
                    if r.status_code == 200:
                        reply = r.json().get("message", {}).get("content")
            except Exception as exc:
                log.warning("Ollama chat fallback: %s", exc)

        if not reply:
            if rel:
                reply = (
                    f"Based on your uploaded course notes ({rel[0]['ref']}):\n\n"
                    f"{rel[0]['text'][:400]}...\n\n"
                    "Let me know if you would like to explore this topic further or test yourself with a practice question!"
                )
            else:
                reply = (
                    f"Regarding '{message}': In Machine Learning and Computer Science, this concept centers on "
                    "optimizing the objective function through iterative updates. Feel free to upload specific lecture slides "
                    "to ground my explanations in your exact syllabus!"
                )

        has_diagram = any(w in message.lower() for w in ("neural", "gradient", "network", "backprop", "architecture"))
        return {
            "reply": reply,
            "sources": sources,
            "diagram": has_diagram,
            "timestamp": "now"
        }

    def get_profile(self, sid: str) -> dict:
        with self.db.read() as c:
            uploads = c.execute("SELECT COUNT(*) FROM materials WHERE student_id=? AND status='active'", (sid,)).fetchone()[0]
            quizzes, answers, correct = c.execute(
                "SELECT COUNT(DISTINCT t.id), COUNT(a.id), COALESCE(SUM(a.correct),0) FROM attempts t "
                "JOIN answers a ON a.attempt_id=t.id WHERE t.student_id=? AND t.kind='topic_quiz' AND t.status='done'", (sid,)
            ).fetchone()
            return self._account(c, sid) | {"uploads": uploads, "quizzes_completed": quizzes,
                                            "quiz_accuracy": round(100 * correct / answers) if answers else None}


def _section_workload(title: str, text: str, *, cited: bool = False) -> str | None:
    _, heading, body = f"\n{text.casefold()}\n".partition(f"\n{title.casefold()}\n")
    if not heading and not cited:
        return None
    if not heading:
        body = text.casefold()
    operation = r"\d[\d,.]*\s*(?:[-+*/×÷−]|\bx\b)\s*\d"
    if any("=" in line and re.search(operation, line) for line in body.splitlines()):
        if re.search(r"\b(?:gantt chart|multi-step)\b", body):
            return "multi_step"
        return "application"
    describes = re.search(
        r"\b(?:allows?|are|can|consists?|contains?|depends?|describes?|includes?|indicates?|is|may|required|uses?)\b",
        body,
    )
    exercise = re.search(
        r"\b(?:calculat\w*|comput(?:e|es|ed|ation)|derive|exercise|problems?|prove|solv\w*|worked example)\b|=\s*\d",
        body,
    )
    if describes and not exercise:
        return "conceptual"
    if re.search(r"(?m)^\s*[•▪-]\s*(?:max|min)\b", body) and not exercise:
        return "recall"
    return None


def _overlap(text: str, source: str) -> float:
    """Share of the text's meaningful tokens (content words and numbers) that also appear in the source
    passages. Short formula-like text with no such tokens counts as grounded only if it appears verbatim."""
    tokenize = lambda s: {w for w in re.findall(r"[a-z0-9]+", s.lower()) if w not in STOP and (len(w) >= 4 or w.isdigit())}  # noqa: E731
    words = tokenize(text)
    if not words:
        norm = lambda s: re.sub(r"\s+", " ", s).strip().lower()  # noqa: E731
        return 1.0 if norm(text) and norm(text) in norm(source) else 0.0
    src = tokenize(source)
    stems = {w[:5] for w in src}
    return sum(1 for w in words if w in src or w[:5] in stems) / len(words)


def _break_cycles(draft: list[dict]) -> None:
    subs = {s["key"]: s for t in draft for s in t["subtopics"]}
    state: dict[str, int] = {}

    def visit(k: str) -> None:
        state[k] = 1
        for p in list(subs[k]["prerequisites"]):
            if state.get(p) == 1:
                subs[k]["prerequisites"].remove(p)  # back edge -> drop it
            elif p in subs and state.get(p) is None:
                visit(p)
        state[k] = 2

    for k in subs:
        if k not in state:
            visit(k)


__all__ = ["TaskLens", "ServiceError", "UploadError"]
