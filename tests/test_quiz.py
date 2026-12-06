import threading

import pytest

from tasklens import service


def test_questions_hide_answer_keys(h):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    q = cur["question"]
    assert set(q) >= {"id", "stem", "options", "topic", "subtopic", "skill", "source"}
    assert "answer_index" not in q and "explanation" not in q
    assert q["kind"] == "broad"
    assert "slide" in q["source"]
    again = s.get("/api/quiz/current").json()["question"]
    assert "answer_index" not in again and again["id"] == q["id"]


def test_grading_is_deterministic_on_backend(h):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    k = s.key(cur["question"]["id"])
    r = s.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": cur["question"]["id"], "choice": k}).json()
    assert r["correct"] is True and r["correct_index"] == k
    q2 = r["next"]
    k2 = s.key(q2["id"])
    r2 = s.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": q2["id"], "choice": (k2 + 2) % 4}).json()
    assert r2["correct"] is False and r2["correct_index"] == k2


def test_invalid_choice_rejected(h):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    r = s.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": cur["question"]["id"], "choice": 7})
    assert r.status_code == 422
    assert s.get("/api/quiz/current").json()["answered"] == 0


def test_broad_coverage_then_done_when_all_correct(h):
    s = h.student()
    s.setup()
    log, _ = s.run_quiz(lambda q, hist: False)
    assert [k for _, k, _ in log] == ["broad"] * 5
    assert [n for n, _, _ in log] == ["FIFO basics", "Array implementation", "Modulo operator", "Wraparound",
                                      "Full and empty conditions"]


def test_one_miss_asks_different_question_same_skill(h):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    first = cur["question"]
    r = s.respond(cur, correct=False)
    nxt = r["next"]
    assert nxt["subtopic"] == first["subtopic"] and nxt["kind"] == "followup"
    assert nxt["id"] != first["id"] and nxt["stem"] != first["stem"]
    # recovered on follow-up -> "Quick review", not "Needs work"
    r2 = s.respond(r, correct=True)
    card = r2["roadmap"]["cards"][first["node_id"]]
    assert card["state"] == "review"
    assert r2["next"]["kind"] == "broad"


def test_two_misses_trigger_prerequisite_checks(h):
    s = h.student()
    s.setup()
    log, _ = s.run_quiz(lambda q, hist: q["subtopic"] == "Wraparound")
    kinds = [(n, k) for n, k, _ in log]
    i = kinds.index(("Wraparound", "followup"))
    assert kinds[i + 1:i + 3] == [("Array implementation", "prereq_check"), ("Modulo operator", "prereq_check")]
    assert kinds[-1] == ("Full and empty conditions", "broad")


def test_followups_are_capped(h, monkeypatch):
    monkeypatch.setattr(service, "MAX_FOLLOWUPS_PER_ATTEMPT", 1)
    s = h.student()
    s.setup()
    log, _ = s.run_quiz(lambda q, hist: True)  # miss everything
    assert sum(1 for _, k, _ in log if k != "broad") == 1
    assert sum(1 for _, k, _ in log if k == "broad") == 5


def test_missed_prereq_check_does_not_spawn_more_followups(h):
    s = h.student()
    s.setup()
    log, _ = s.run_quiz(lambda q, hist: q["subtopic"] == "Wraparound" or q["kind"] == "prereq_check")
    after = [(n, k) for n, k, _ in log][5:]
    assert ("Modulo operator", "followup") not in after and ("Array implementation", "followup") not in after


def test_untested_topics_labelled_not_checked(h):
    s = h.student()
    rm = s.setup()
    assert all(c["label"] == "Not checked yet" for c in rm["cards"].values())
    cur = s.post("/api/quiz/start").json()
    r = s.respond(cur, True)
    labels = {c["name"]: c["label"] for c in r["roadmap"]["cards"].values()}
    assert labels["FIFO basics"] == "Mastered"
    assert labels["Wraparound"] == "Not checked yet"


def test_duplicate_submission_is_idempotent(h):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    q = cur["question"]
    k = s.key(q["id"])
    body = {"attempt_id": cur["attempt_id"], "question_id": q["id"], "choice": (k + 1) % 4, "submission_id": "abc"}
    r1 = s.post("/api/quiz/answer", json=body).json()
    r2 = s.post("/api/quiz/answer", json=body).json()
    r3 = s.post("/api/quiz/answer", json=body | {"choice": k, "submission_id": "other"}).json()  # resubmit, changed answer
    assert r1["duplicate"] is False and r2["duplicate"] is True and r3["duplicate"] is True
    assert r2["correct"] is False and r3["correct"] is False  # first answer stands
    assert r1["next"]["id"] == r2["next"]["id"] == r3["next"]["id"]
    with h.db() as c:
        assert c.execute("SELECT COUNT(*) FROM answers").fetchone()[0] == 1
        assert c.execute("SELECT followups_used FROM attempts").fetchone()[0] == 1
    assert r2["roadmap"]["cards"][q["node_id"]]["misses"] == 1


def test_stale_question_rejected(h):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    r = s.respond(cur, True)
    with h.db() as c:
        other = c.execute("SELECT id FROM questions WHERE used_attempt IS NULL LIMIT 1").fetchone()[0]
    bad = s.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": other, "choice": 0})
    assert bad.status_code == 409 and bad.json()["current_question_id"] == r["next"]["id"]


def test_answer_and_roadmap_update_are_atomic(h, monkeypatch):
    s = h.student()
    s.setup()
    cur = s.post("/api/quiz/start").json()
    import tasklens.roadmap as rm

    def boom(*a, **k):
        raise RuntimeError("roadmap failure")

    monkeypatch.setattr(rm, "build_roadmap", boom)
    r = s.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": cur["question"]["id"], "choice": 0})
    assert r.status_code == 500
    monkeypatch.undo()
    with h.db() as c:
        assert c.execute("SELECT COUNT(*) FROM answers").fetchone()[0] == 0
    now = s.get("/api/quiz/current").json()
    assert now["question"]["id"] == cur["question"]["id"] and now["answered"] == 0
    ok = s.post("/api/quiz/answer", json={"attempt_id": cur["attempt_id"], "question_id": cur["question"]["id"], "choice": 0})
    assert ok.status_code == 200


@pytest.mark.parametrize("mode", ["invalid", "bad_citation"])
def test_invalid_model_questions_are_rejected(h, mode):
    s = h.student()
    s.setup()
    h.llm.mode = mode
    r = s.post("/api/quiz/start")
    assert r.status_code == 502
    assert "No valid questions" in r.json()["error"]
    with h.db() as c:
        assert c.execute("SELECT COUNT(*) FROM questions").fetchone()[0] == 0
    h.llm.mode = "normal"
    assert s.post("/api/quiz/start").status_code == 200


def test_topic_quiz_schedules_time_only_after_ten_answers(h):
    s = h.student()
    roadmap = s.setup()
    target = s.node("Wraparound")
    other = s.node("FIFO basics")
    assert roadmap["budget"]["scheduled"] == 0 and len(roadmap["pending"]) == len(roadmap["cards"])
    before = s.get(f"/api/guide/{target}").json()
    assert before["status"] == "ok" and before["struggle"] is None
    assert s.get("/api/roadmap").json()["cards"][target]["minutes"] == 0
    assert s.post(f"/api/checks/{target}").status_code == 409
    cur = s.post(f"/api/quiz/topic/{target}").json()
    assert cur["total_questions"] == 10 and cur["answered"] == 0
    stems = set()
    for index in range(10):
        q = cur.get("question") or cur["next"]
        assert q["node_id"] == target and q["stem"] not in stems
        assert len(set(q["options"])) == 4 and "answer_index" not in q
        stems.add(q["stem"])
        cur = s.respond(cur, index < 7)
        assert "correct" not in cur and "correct_index" not in cur
        assert cur["answered"] == index + 1 and cur["done"] == (index == 9)
        assert cur["roadmap"]["cards"][target]["quiz_required"] == (index < 9)
        assert cur["roadmap"]["cards"][other]["minutes"] == 0
        if index < 9:
            assert cur["roadmap"]["cards"][target]["minutes"] == 0
            assert cur["roadmap"]["cards"][target]["parts"] == []
            assert cur["roadmap"]["cards"][target]["sessions"] == []
        if index == 8:
            during = s.get(f"/api/guide/{target}").json()
            assert during["status"] == "ok" and during["cached"] and during["struggle"] is None
    assert cur["roadmap"]["cards"][target]["minutes"] > 0

    assert cur["topic_quiz"] == {"correct": 7, "total": 10}
    assert s.get(f"/api/guide/{target}").json()["status"] == "ok"
    assert s.get(f"/api/guide/{other}").json()["status"] == "ok"
    assert s.get(f"/api/guide/{s.node('Circular Queues')}").json()["status"] == "ok"
    assert s.post(f"/api/quiz/topic/{target}").json()["topic_quiz"] == cur["topic_quiz"]


def test_more_topic_mistakes_get_more_study_time(h):
    plans = []
    for correct in (3, 6, 9):
        s = h.student(str(correct))
        s.setup(daily=120)
        data = s.run_topic_quiz("Wraparound", correct)
        node = s.node("Wraparound")
        card = data["roadmap"]["cards"][node]
        assert card["topic_quiz"] == {"correct": correct, "total": 10}
        changed = s.post("/api/settings", json={"exam_date": "2026-11-25", "daily_minutes": 120}).json()
        assert changed["cards"][node]["topic_quiz"] == card["topic_quiz"]
        plans.append(card)
    assert [p["state"] for p in plans] == ["weak", "needs_review", "mastered"]
    assert plans[0]["minutes"] > plans[1]["minutes"] > plans[2]["minutes"] == 5


def test_topic_quiz_resumes_after_restart_and_keeps_other_topics_separate(h):
    s = h.student()
    s.setup()
    first, second = s.node("Wraparound"), s.node("FIFO basics")
    start = s.post(f"/api/quiz/topic/{first}").json()
    result = s.respond(start, False, submission_id="save-1")
    duplicate = s.respond(start, True, submission_id="save-1")
    assert duplicate["duplicate"] and duplicate["answered"] == 1 and duplicate["next"] == result["next"]
    another = s.post(f"/api/quiz/topic/{second}").json()
    assert another["attempt_id"] != start["attempt_id"] and another["question"]["node_id"] == second
    h.boot()
    resume = s.post(f"/api/quiz/topic/{first}").json()
    assert resume["resumed"] and resume["attempt_id"] == start["attempt_id"]
    assert resume["question"] == result["next"] and resume["answered"] == 1
    stranger = h.student("Other student")
    assert stranger.post(f"/api/quiz/topic/{first}").status_code == 404
    assert stranger.get(f"/api/quiz/current?node_id={first}").status_code == 404


def test_invalid_topic_citations_leave_no_partial_quiz_and_can_retry(h):
    s = h.student()
    s.setup()
    node = s.node("Wraparound")
    h.llm.mode = "bad_citation"
    assert s.post(f"/api/quiz/topic/{node}").status_code == 502
    assert s.get(f"/api/quiz/current?node_id={node}").json()["attempt_id"] is None
    assert s.get(f"/api/guide/{node}").status_code == 200
    h.llm.mode = "normal"
    assert s.post(f"/api/quiz/topic/{node}").json()["total_questions"] == 10


def test_rejected_topic_questions_are_replaced_with_cited_exercises(h, monkeypatch):
    s = h.student()
    s.setup()
    monkeypatch.setattr(h.llm, "_review_questions", lambda _: {"approved": []})
    result = s.run_topic_quiz("Wraparound", 6)
    assert result["topic_quiz"] == {"correct": 6, "total": 10}
    with h.db() as c:
        rows = c.execute("SELECT stem, source_passage_id FROM questions WHERE used_attempt=?", (result["attempt_id"],)).fetchall()
    assert len({row["stem"] for row in rows}) == 10
    assert all(row["stem"].startswith("Fill in the blank") and row["source_passage_id"].endswith("-p4") for row in rows)


def test_concurrent_topic_starts_share_the_same_question_set(h):
    s = h.student()
    s.setup()
    node = s.node("Wraparound")
    barrier = threading.Barrier(2)
    results = []

    def start():
        barrier.wait()
        results.append(s.post(f"/api/quiz/topic/{node}"))

    threads = [threading.Thread(target=start) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert [r.status_code for r in results] == [200, 200]
    first, second = (r.json() for r in results)
    assert first["attempt_id"] == second["attempt_id"] and first["question"] == second["question"]
    with h.db() as c:
        assert c.execute("SELECT COUNT(*) FROM questions WHERE node_id=?", (node,)).fetchone()[0] == 10
