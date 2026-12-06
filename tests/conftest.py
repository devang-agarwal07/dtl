import os
import secrets
import sqlite3
import sys
from datetime import date
from pathlib import Path

import pytest

os.environ["TASKLENS_NO_DEFAULT_APP"] = "1"
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient  # noqa: E402

from tasklens.llm import FakeLLM  # noqa: E402
from tasklens.main import create_app  # noqa: E402

SAMPLES = ROOT / "samples"
TODAY = date(2026, 11, 21)
EXAM = "2026-11-24"  # 3 study sessions: 21, 22, 23


class Harness:
    def __init__(self, tmp: Path, llm=None):
        self.tmp, self.llm = tmp, llm or FakeLLM()
        self.boot()

    def boot(self):
        """(Re)create the app over the same data dir — simulates a server restart."""
        self.app = create_app(self.tmp, llm=self.llm, today=lambda: TODAY)
        self.client = TestClient(self.app, raise_server_exceptions=False)

    def db(self):
        conn = sqlite3.connect(self.tmp / "tasklens.db")
        conn.row_factory = sqlite3.Row
        return conn

    def student(self, name="Asha"):
        user_id = f"student-{secrets.token_hex(5)}"
        with TestClient(self.app, raise_server_exceptions=False) as browser:
            r = browser.post("/api/auth/register", headers={"X-TaskLens-Request": "1"},
                             json={"name": name, "user_id": user_id, "email": f"{user_id}@example.test",
                                   "academic_year": 2, "password": "sample-password"})
        assert r.status_code == 200, r.text
        return Student(self, r.json(), r.cookies["tasklens_session"])


class Student:
    def __init__(self, h: Harness, info: dict, token: str):
        self.h, self.info = h, info
        self.headers = {"Cookie": f"tasklens_session={token}", "X-TaskLens-Request": "1"}
        self.id = info["student_id"]

    def get(self, path, **kw):
        return self.h.client.get(path, headers=self.headers, **kw)

    def post(self, path, **kw):
        return self.h.client.post(path, headers=self.headers, **kw)

    def upload(self, name="queues_wraparound_modulo.pptx", data=None, filename=None):
        data = data if data is not None else (SAMPLES / name).read_bytes()
        return self.post("/api/materials", files={"file": (filename or name, data)})

    def setup(self, daily=60, exam=EXAM, upload=True):
        if upload:
            assert self.upload().status_code == 200
        draft = self.post("/api/topics/extract")
        assert draft.status_code == 200, draft.text
        body = {"topics": draft.json()["topics"], "exam_date": exam, "daily_minutes": daily}
        r = self.post("/api/topics/confirm", json=body)
        assert r.status_code == 200, r.text
        return r.json()

    def node(self, name):
        rm = self.get("/api/roadmap").json()
        for c in list(rm["cards"].values()) + rm["topics"]:
            if c["name"] == name:
                return c["node_id"]
        raise KeyError(name)

    def key(self, qid):
        with self.h.db() as c:
            return c.execute("SELECT answer_index FROM questions WHERE id=?", (qid,)).fetchone()[0]

    def respond(self, cur, correct: bool, submission_id=None):
        q = cur["question"] if "question" in cur else cur["next"]
        k = self.key(q["id"])
        choice = k if correct else (k + 1) % 4
        r = self.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": q["id"], "choice": choice,
                                                "submission_id": submission_id})
        assert r.status_code == 200, r.text
        out = r.json()
        out["attempt_id"] = cur["attempt_id"]
        return out

    def run_quiz(self, wrong_for):
        """Answer the diagnostic, getting a question wrong when wrong_for(question, history) is True."""
        cur = self.post("/api/quiz/start").json()
        log = []
        while True:
            q = cur.get("question") if "question" in cur else cur.get("next")
            if q is None:
                return log, cur
            miss = wrong_for(q, log)
            cur = self.respond(cur, not miss)
            log.append((q["subtopic"], q["kind"], not miss))

    def run_topic_quiz(self, name, correct=10):
        node_id = self.node(name)
        response = self.post(f"/api/quiz/topic/{node_id}")
        assert response.status_code == 200, response.text
        quiz = response.json()
        for i in range(quiz["answered"], quiz["total_questions"]):
            quiz = self.respond(quiz, i < correct)
        return quiz


@pytest.fixture
def h(tmp_path):
    return Harness(tmp_path)
