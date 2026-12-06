"""Includes the demo scenario: two students miss wraparound; the modulo check decides what comes first."""


def wrap_misses(q, hist):
    return q["subtopic"] == "Wraparound"


def wrap_and_modulo_misses(q, hist):
    return q["subtopic"] == "Wraparound" or (q["subtopic"] == "Modulo operator" and q["kind"] == "prereq_check")


def test_demo_student_who_passes_modulo_gets_wraparound_practice_first(h):
    a = h.student("Student A")
    a.setup()
    log, last = a.run_quiz(wrap_misses)
    assert ("Modulo operator", "prereq_check", True) in log
    assert last["roadmap"]["steps"] == []
    a.run_topic_quiz("Modulo operator", 9)
    rm = a.run_topic_quiz("Wraparound", 3)["roadmap"]
    first, mod = rm["steps"]
    assert first["name"] == "Wraparound" and first["state"] == "weak"
    assert [p["label"] for p in first["parts"]] == ["Targeted review", "Practice", "Fresh check"]
    assert mod["name"] == "Modulo operator" and mod["state"] == "mastered"


def test_demo_student_who_misses_modulo_gets_modulo_review_first(h):
    b = h.student("Student B")
    b.setup()
    log, _ = b.run_quiz(wrap_and_modulo_misses)
    assert ("Modulo operator", "prereq_check", False) in log
    b.run_topic_quiz("Modulo operator", 4)
    steps = b.run_topic_quiz("Wraparound", 2)["roadmap"]["steps"]
    assert [steps[0]["name"], steps[1]["name"]] == ["Modulo operator", "Wraparound"]
    assert steps[0]["state"] == "foundation"
    assert steps[1]["state"] == "weak"


def test_weak_skill_gets_more_time_than_unchecked(h):
    a = h.student()
    rm0 = a.setup()
    wrap = a.node("Wraparound")
    before = rm0["cards"][wrap]["minutes"]
    last = a.run_topic_quiz("Wraparound", 3)
    assert last["roadmap"]["cards"][wrap]["minutes"] > before


def test_difficulty_rates_short_problem_above_long_recall_topic(h):
    student = h.student()
    notes = "Animals — Lion groups\n" + ("A lion group is called a pride. " * 25) + (
        "\n\nAnimals — Termite ventilation\nCombine temperature and airflow readings to solve a multi-step ventilation problem."
    )
    assert student.upload(data=notes.encode(), filename="animals.txt").status_code == 200
    initial = student.setup(upload=False)
    assert initial["difficulty_pending"] is True
    with h.db() as conn:
        conn.execute("UPDATE nodes SET source_passages='[]' WHERE student_id=?", (student.id,))

    result = student.post("/api/roadmap/analyze-difficulty")
    assert result.status_code == 200, result.text
    roadmap = result.json()
    _assert_fits(roadmap)
    assert roadmap["difficulty_analyzed"] == 2
    assert roadmap["difficulty_pending"] is False
    by_name = {card["name"]: card for card in roadmap["pending"]}
    recall, problem = by_name["Lion groups"], by_name["Termite ventilation"]
    assert recall["difficulty"]["level"] == "recall"
    assert problem["difficulty"]["level"] == "multi_step"
    assert problem["difficulty"]["sources"] == [{"ref": "animals.txt, lines 4–5", "url": None}]
    assert recall["minutes"] == problem["minutes"] == 0
    assert roadmap["steps"] == []
    from tasklens.roadmap import topic_quiz_parts

    assert sum(m for _, m in topic_quiz_parts("weak", "multi_step", 6)) > sum(m for _, m in topic_quiz_parts("weak", "recall", 6))
    h.boot()
    assert student.get("/api/roadmap").json()["cards"][problem["node_id"]]["difficulty"] == problem["difficulty"]


def test_unchecked_skill_can_fit_as_a_shorter_study_block():
    from datetime import date

    from tasklens.roadmap import Leaf, build_roadmap

    today = date(2026, 11, 21)
    skill = Leaf("skill", "Example skill", "topic", "Topic", 1, difficulty={"level": "multi_step"})
    roadmap = build_roadmap([skill], {}, today, today, 23, set(), [])

    _assert_fits(roadmap)
    assert roadmap["deferred"] == []
    card = roadmap["steps"][0]
    assert card["parts"] == [{"label": "Study", "minutes": 10}, {"label": "Practice", "minutes": 8}, {"label": "Check", "minutes": 5}]
    assert card["trimmed"] == {"minutes": 8, "parts": []}


def test_matching_section_distinguishes_explanation_and_worked_calculation():
    from tasklens.service import _section_workload

    assert _section_workload("Shared Pages", "Title\nShared Pages\nSeveral processes can share read-only pages.") == "conceptual"
    assert _section_workload("Shared Pages", "Title\nShared Pages") is None
    assert _section_workload("Access time", "Access time\nTime = 0.80 x 10 + 0.20 x 20 = 12 ns.") == "application"


def test_confirming_a_plan_automatically_saves_difficulty(h):
    student = h.student()
    notes = (
        "Operating Systems — Basic Concepts\nThe scheduler can pick the next ready process.\n\n"
        "Operating Systems — Scheduling Algorithms\nBuild the Gantt chart. Average waiting time = (0 + 24 + 27)/3 = 17."
    )
    assert student.upload(data=notes.encode(), filename="tasks.txt").status_code == 200
    roadmap = student.setup(upload=False)
    assert roadmap["difficulty_pending"] is True
    by_name = {card["name"]: card for card in roadmap["cards"].values()}
    assert by_name["Basic Concepts"]["difficulty"]["level"] == "conceptual"
    assert by_name["Scheduling Algorithms"]["difficulty"]["level"] == "multi_step"
    assert all(card["minutes"] == 0 for card in by_name.values())
    assert h.llm.calls.count("difficulty") == 1
    saved = student.get("/api/roadmap").json()
    assert saved["difficulty_pending"] is False
    assert h.llm.calls.count("difficulty") == 1

    tight = student.post("/api/settings", json={"exam_date": "2026-11-21", "daily_minutes": 10}).json()
    _assert_fits(tight)
    assert tight["steps"] == [] and len(tight["pending"]) == 2


def test_automatic_difficulty_failure_is_visible_and_can_be_retried(h, monkeypatch):
    from tasklens.llm import LLMUnavailable

    classify = h.llm._difficulty

    def unavailable(_):
        raise LLMUnavailable("Ollama is offline.")

    monkeypatch.setattr(h.llm, "_difficulty", unavailable)
    student = h.student()
    assert student.setup()["difficulty_pending"]
    roadmap = student.get("/api/roadmap").json()
    assert roadmap["difficulty_pending"]
    assert "Ollama is offline" in roadmap["difficulty_error"]

    monkeypatch.setattr(h.llm, "_difficulty", classify)
    result = student.post("/api/roadmap/analyze-difficulty")
    assert result.status_code == 200, result.text
    assert student.get("/api/roadmap").json()["difficulty_pending"] is False


def test_roadmap_updates_live_after_each_answer(h):
    a = h.student()
    a.setup()
    wrap = a.node("Wraparound")
    cur = a.post("/api/quiz/start").json()
    states = []
    while (q := cur.get("question") or cur.get("next")) is not None:
        cur = a.respond(cur, q["subtopic"] != "Wraparound")
        states.append(cur["roadmap"]["cards"][wrap]["state"])
        assert cur["roadmap"] == a.get("/api/roadmap").json()  # response == persisted state
    assert "needs_review" in states and states[-1] == "weak"
    assert states.index("needs_review") < states.index("weak")
    with h.db() as c:
        n_snap = c.execute("SELECT COUNT(*) FROM roadmap_snapshots WHERE reason LIKE 'answer %'").fetchone()[0]
    assert n_snap == len(states)


def _assert_fits(rm):
    b = rm["budget"]
    assert b["scheduled"] <= b["capacity"] and b["fits"]
    assert all(s["planned"] <= b["daily_minutes"] for s in b["sessions"])
    assert sum(s["planned"] for s in b["sessions"]) == b["scheduled"]
    trimmed = sum(c["trimmed"]["minutes"] for c in rm["steps"] if c.get("trimmed"))
    assert b["deferred_minutes"] == sum(c["minutes"] for c in rm["deferred"]) + trimmed


def test_reduced_budget_still_fits_and_shows_deferred(h):
    a = h.student()
    a.setup(daily=60)
    for name in ("FIFO basics", "Modulo operator", "Array implementation", "Full and empty conditions"):
        a.run_topic_quiz(name)
    last = a.run_topic_quiz("Wraparound", 4)
    full = last["roadmap"]
    _assert_fits(full)
    assert full["deferred"] == []
    r = a.post("/api/settings", json={"exam_date": "2026-11-24", "daily_minutes": 10}).json()
    _assert_fits(r)
    assert r["budget"]["capacity"] == 30
    assert r["budget"]["deferred_minutes"] > 0, "expected some work to be deferred"
    assert r["steps"][0]["name"] == "Wraparound"  # top priority kept
    assert all(c["deferred_reason"] for c in r["deferred"])
    tight = a.post("/api/settings", json={"exam_date": "2026-11-22", "daily_minutes": 20}).json()
    _assert_fits(tight)
    wrap = tight["steps"][0]
    assert wrap["name"] == "Wraparound" and wrap["trimmed"]["parts"] == ["Practice"]
    assert [p["label"] for p in wrap["parts"]] == ["Targeted review", "Fresh check"]
    assert all(c["state"] == "mastered" for c in tight["deferred"])  # only optional refreshes dropped


def test_deferred_prereq_defers_dependents(h):
    b = h.student()
    b.setup()
    b.run_topic_quiz("Modulo operator", 4)
    b.run_topic_quiz("Wraparound", 3)
    r = b.post("/api/settings", json={"exam_date": "2026-11-22", "daily_minutes": 25}).json()  # one session
    _assert_fits(r)
    steps = [c["name"] for c in r["steps"]]
    assert steps[0] == "Modulo operator" and r["steps"][0].get("trimmed")  # shortened to fit, still first
    names = {c["name"]: c for c in r["deferred"]}
    assert "Wraparound" in names
    r2 = b.post("/api/settings", json={"exam_date": "2026-11-22", "daily_minutes": 10}).json()  # too little even for short version
    _assert_fits(r2)
    d2 = {c["name"]: c for c in r2["deferred"]}
    assert "Modulo operator" in d2 and "Depends on Modulo operator" in d2["Wraparound"]["deferred_reason"]
    assert "Full and empty conditions" not in d2 or d2["Full and empty conditions"]["state"] == "mastered"


def test_missed_session_replans(h):
    a = h.student()
    a.setup(daily=30)
    _, last = a.run_quiz(wrap_misses)
    before = last["roadmap"]["budget"]
    r = a.post("/api/sessions/missed", json={"date": "2026-11-21"}).json()
    assert r["budget"]["capacity"] == before["capacity"] - 30
    assert "2026-11-21" not in [s["date"] for s in r["budget"]["sessions"]]
    _assert_fits(r)
    back = a.post("/api/sessions/missed", json={"date": "2026-11-21", "missed": False}).json()
    assert back["budget"]["capacity"] == before["capacity"]


def test_completed_fresh_check_replans(h):
    a = h.student()
    a.setup()
    a.run_topic_quiz("Modulo operator")
    last = a.run_topic_quiz("Wraparound", 4)
    wrap = a.node("Wraparound")
    chk = a.post(f"/api/checks/{wrap}").json()
    assert chk["question"]["kind"] == "fresh_check" and "answer_index" not in chk["question"]
    r = a.respond(chk, True)
    assert r["done"] is True
    card = r["roadmap"]["cards"][wrap]
    assert card["state"] == "done" and not card["scheduled"]
    assert r["roadmap"]["steps"][0]["name"] != "Wraparound"
    assert r["roadmap"]["budget"]["scheduled"] < last["roadmap"]["budget"]["scheduled"]


def test_failed_fresh_check_keeps_skill_weak(h):
    a = h.student()
    a.setup()
    a.run_topic_quiz("Wraparound", 4)
    wrap = a.node("Wraparound")
    r = a.respond(a.post(f"/api/checks/{wrap}").json(), False)
    assert r["roadmap"]["cards"][wrap]["state"] == "weak" and r["roadmap"]["cards"][wrap]["misses"] == 7


def test_fresh_check_blocked_during_diagnostic(h):
    a = h.student()
    a.setup()
    a.post("/api/quiz/start")
    r = a.post(f"/api/checks/{a.node('Wraparound')}")
    assert r.status_code == 409


def test_topic_cards_form_main_path_with_branches(h):
    a = h.student()
    a.setup()
    _, last = a.run_quiz(wrap_misses)
    rm = last["roadmap"]
    assert {t["name"] for t in rm["topics"]} >= {"Circular Queues"}
    for t in rm["topics"]:
        assert t["children"] and all(k in rm["cards"] for k in t["children"])
        assert t["reason"]


def test_settings_validation(h):
    a = h.student()
    a.setup()
    assert a.post("/api/settings", json={"exam_date": "2020-01-01", "daily_minutes": 30}).status_code == 422
    assert a.post("/api/settings", json={"exam_date": "2026-11-30", "daily_minutes": 0}).status_code == 422


def test_short_blocks_are_not_split_across_days():
    from tasklens.roadmap import _pack

    assert _pack(10, 0, [5, 30], 30) == (1, [5, 20], [1])  # moves to next day instead of splitting
    assert _pack(50, 0, [30, 30], 30) == (1, [0, 10], [0, 1])  # longer than a day: continues next day
    assert _pack(40, 0, [30], 30) is None
