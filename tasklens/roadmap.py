"""Pure functions: diagnose skills from answers, order them, and fit them to the study budget."""
from __future__ import annotations

import heapq
from dataclasses import dataclass, field
from datetime import date, timedelta

PRIORITY = {"foundation": 100, "weak": 90, "needs_review": 70, "review": 60, "not_checked": 40, "mastered": 10, "done": 0}
LABEL = {
    "foundation": "Review prerequisite first",
    "weak": "Needs work",
    "needs_review": "Needs review",
    "review": "Quick review",
    "not_checked": "Not checked yet",
    "mastered": "Mastered",
    "done": "Done",
}
DIFFICULTY = {
    "recall": ("Recall and theory", 6, 0),
    "conceptual": ("Conceptual reasoning", 10, 0),
    "application": ("Application or calculation", 10, 8),
    "multi_step": ("Multi-step problem solving", 14, 12),
}
UNRATED = ("Difficulty not analyzed", 10, 0)
TOPIC_QUIZ_SIZE = 10


@dataclass
class Leaf:
    id: str
    name: str
    topic_id: str
    topic: str
    ord: int
    prereqs: list[str] = field(default_factory=list)
    difficulty: dict | None = None


@dataclass
class Diagnosis:
    state: str
    misses: int = 0
    correct: int = 0
    asked: int = 0
    cause: str | None = None  # foundation | application | concept
    gap_prereqs: list[str] = field(default_factory=list)
    passed_prereqs: list[str] = field(default_factory=list)
    foundation_for: list[str] = field(default_factory=list)


def diagnose(leaves: list[Leaf], answers: dict[str, list[dict]]) -> dict[str, Diagnosis]:
    """answers[node_id] = chronological list of {"correct": bool, "kind": str}."""
    out: dict[str, Diagnosis] = {}
    for leaf in leaves:
        ans = answers.get(leaf.id, [])
        if not ans:
            out[leaf.id] = Diagnosis("not_checked")
            continue
        misses = sum(1 for a in ans if not a["correct"])
        last_miss = max((i for i, a in enumerate(ans) if not a["correct"]), default=-1)
        d = Diagnosis("mastered", misses=misses, correct=len(ans) - misses, asked=len(ans))
        if any(a["kind"] == "fresh_check" and a["correct"] for a in ans[last_miss + 1:]):
            d.state = "done"
        elif any(a["kind"] == "topic_quiz" for a in ans):
            tested = [a for a in ans if a["kind"] == "topic_quiz"]
            accuracy = sum(a["correct"] for a in tested) / len(tested)
            if ans[-1]["kind"] == "fresh_check" and not ans[-1]["correct"]:
                d.state = "weak" if accuracy < 0.5 else "needs_review"
            elif accuracy >= 0.8:
                d.state = "mastered"
            elif accuracy >= 0.5:
                d.state = "needs_review"
            else:
                d.state = "weak"
        elif misses == 1:
            d.state = "review" if last_miss < len(ans) - 1 else "needs_review"
        elif misses >= 2:
            d.state = "weak"
        out[leaf.id] = d

    by_id = {lf.id: lf for lf in leaves}
    for leaf in leaves:
        d = out[leaf.id]
        if d.state != "weak":
            continue
        if not leaf.prereqs:
            d.cause = "concept"
            continue
        for pid in leaf.prereqs:
            pd = out.get(pid)
            if pd is None or pid not in by_id:
                continue
            p_ans = answers.get(pid, [])
            missed_check = any(a["kind"] == "prereq_check" and not a["correct"] for a in p_ans)
            if pd.state != "done" and (missed_check or pd.state == "weak"):
                d.gap_prereqs.append(pid)
            elif pd.state in ("done", "mastered") or any(a["kind"] == "prereq_check" and a["correct"] for a in p_ans):
                d.passed_prereqs.append(pid)
        d.cause = "foundation" if d.gap_prereqs else ("application" if d.passed_prereqs else "concept")
        for pid in d.gap_prereqs:
            pd = out[pid]
            pd.foundation_for.append(leaf.id)
            pd.state = "foundation"
    return out


def parts_for(state: str, level: str | None) -> list[tuple[str, int]]:
    _, study, practice = DIFFICULTY.get(level, UNRATED)
    initial = [("Study", study)]
    if practice:
        initial.append(("Practice", practice))
    initial.append(("Check", 5))
    targeted = [("Targeted review", study), ("Practice", max(10, practice)), ("Fresh check", 5)]
    return {
        "foundation": targeted,
        "weak": targeted,
        "needs_review": [("Review", round(study * 0.7)), ("Practice", max(5, practice)), ("Fresh check", 5)],
        "review": [("Quick review", round(study * 0.5)), ("Fresh check", 5)],
        "not_checked": initial,
        "mastered": [("Optional refresh", 5)],
        "done": [],
    }[state]


def topic_quiz_parts(state: str, level: str | None, missed: int) -> list[tuple[str, int]]:
    if state in ("done", "mastered"):
        return parts_for(state, level)
    _, study, practice = DIFFICULTY.get(level, UNRATED)
    return [("Targeted review", round(study * (0.5 + missed / TOPIC_QUIZ_SIZE))),
            ("Practice", max(5, practice) + missed), ("Fresh check", 5)]


def shortened(parts: list[tuple[str, int]], level: str | None) -> list[tuple[str, int]] | None:
    """Reduce study or review time while keeping the check."""
    labels = {label for label, _ in parts}
    if labels == {"Study", "Check"}:
        study = next(minutes for label, minutes in parts if label == "Study")
        return [("Study", min(5, round(study * 0.7))), ("Check", 5)]
    if "Study" in labels or ("Practice" in labels and level in ("application", "multi_step")):
        return [(label, max(4, round(minutes * 0.7)) if label in ("Study", "Practice") or "review" in label.lower() else minutes)
                for label, minutes in parts]
    if "Practice" in labels:
        return [(label, max(5, round(minutes * 0.7)) if "review" in label.lower() else minutes)
                for label, minutes in parts if label != "Practice"]
    return None


def _names(ids: list[str], by_id: dict[str, Leaf]) -> str:
    return ", ".join(by_id[i].name for i in ids if i in by_id)


def reason_for(leaf: Leaf, d: Diagnosis, by_id: dict[str, Leaf]) -> str:
    if d.state == "foundation":
        return (f"Prerequisite for {_names(d.foundation_for, by_id)}: you missed the {leaf.name} check, so the "
                f"mistakes there likely come from a missing foundation. Review this first.")
    if d.state == "weak":
        if d.cause == "application":
            checks = _names(d.passed_prereqs, by_id).replace(", ", " and ")
            return (f"Missed {d.misses} different questions on this skill but passed the check on {checks}, "
                    f"so the foundation is there and the gap is in applying the concept. "
                    f"Targeted practice comes first.")
        if d.cause == "foundation":
            return (f"Missed {d.misses} different questions. It builds on {_names(d.gap_prereqs, by_id)}, which "
                    f"needs work, so it is scheduled right after that review.")
        return f"Missed {d.misses} different questions on this skill, so it gets targeted review and practice."
    if d.state == "needs_review":
        return "Missed 1 question and no follow-up confirmed it yet."
    if d.state == "review":
        return "Missed one question, then answered a follow-up correctly. A short review should do."
    if d.state == "not_checked":
        return "Not checked yet: the quiz has not tested this skill."
    if d.state == "mastered":
        n = "the question" if d.correct == 1 else f"all {d.correct} questions"
        return f"Answered {n} correctly. Optional refresh, scheduled last."
    return "Fresh check passed."


def order_leaves(leaves: list[Leaf], diag: dict[str, Diagnosis]) -> list[Leaf]:
    """Priority-aware topological order. A prerequisite constrains a dependent only while the
    prerequisite still needs study (not mastered/done). Prerequisites inherit the priority of the
    dependents that wait on them."""
    by_id = {lf.id: lf for lf in leaves}
    needs_work = {i for i, d in diag.items() if d.state not in ("mastered", "done")}
    edges: dict[str, list[str]] = {lf.id: [] for lf in leaves}  # prereq -> dependents
    indeg = {lf.id: 0 for lf in leaves}
    for lf in leaves:
        for p in lf.prereqs:
            if p in by_id and p in needs_work and lf.id in needs_work:
                edges[p].append(lf.id)
                indeg[lf.id] += 1

    eff: dict[str, int] = {}

    def effective(nid: str, seen: frozenset = frozenset()) -> int:
        if nid in eff:
            return eff[nid]
        val = PRIORITY[diag[nid].state]
        for dep in edges[nid]:
            if dep not in seen:
                val = max(val, effective(dep, seen | {nid}))
        eff[nid] = val
        return val

    def queue_entry(nid: str) -> tuple[int, int, int, str]:
        leaf = by_id[nid]
        level = leaf.difficulty["level"] if leaf.difficulty else None
        _, study, practice = DIFFICULTY.get(level, UNRATED)
        return -effective(nid), -(study + practice), leaf.ord, nid

    heap = [queue_entry(i) for i, n in indeg.items() if n == 0]
    heapq.heapify(heap)
    out: list[Leaf] = []
    while heap:
        _, _, _, nid = heapq.heappop(heap)
        out.append(by_id[nid])
        for dep in edges[nid]:
            indeg[dep] -= 1
            if indeg[dep] == 0:
                heapq.heappush(heap, queue_entry(dep))
    if len(out) < len(leaves):  # cycle safety net: append the rest in material order
        rest = sorted((lf for lf in leaves if lf not in out), key=lambda lf: lf.ord)
        out.extend(rest)
    return out


def study_dates(today: date, exam: date | None, missed: set[str]) -> list[date]:
    if exam is None:
        return []
    last = max(today, exam - timedelta(days=1))
    days = []
    d = today
    while d <= last:
        if d.isoformat() not in missed:
            days.append(d)
        d += timedelta(days=1)
    return days


def _pack(need: int, cursor: int, left: list[int], daily: int) -> tuple[int, list[int], list[int]] | None:
    """Place `need` minutes into sessions from `cursor`. Blocks that fit in one day are never split
    (they move to the next day instead); longer blocks continue across consecutive days."""
    left = list(left)
    while cursor < len(left) and left[cursor] == 0:
        cursor += 1
    if need <= daily:
        while cursor < len(left) and left[cursor] < need:
            cursor += 1
        if cursor >= len(left):
            return None
        left[cursor] -= need
        return cursor, left, [cursor]
    used = []
    while need > 0 and cursor < len(left):
        take = min(need, left[cursor])
        if take:
            left[cursor] -= take
            need -= take
            used.append(cursor)
        if left[cursor] == 0:
            cursor += 1
    return (cursor, left, used) if need == 0 else None


def build_roadmap(leaves: list[Leaf], answers: dict[str, list[dict]], today: date, exam: date | None,
                  daily_minutes: int | None, missed: set[str], topics: list[dict], *,
                  topic_quizzes: dict[str, dict] | None = None) -> dict:
    diag = diagnose(leaves, answers)
    by_id = {lf.id: lf for lf in leaves}
    ordered = order_leaves(leaves, diag)
    dates = study_dates(today, exam, missed)
    daily = daily_minutes or 0
    capacity = daily * len(dates)
    session_left = [daily for _ in dates]
    steps, deferred, done = [], [], []
    pending = []
    deferred_ids: set[str] = set()
    cursor = 0
    for lf in ordered:
        d = diag[lf.id]
        level = lf.difficulty["level"] if lf.difficulty else None
        quiz = topic_quizzes.get(lf.id) if topic_quizzes is not None else None
        quiz_required = topic_quizzes is not None and quiz is None
        if quiz_required:
            parts = []
        elif quiz:
            parts = topic_quiz_parts(d.state, level, quiz["total"] - quiz["correct"])
        else:
            parts = parts_for(d.state, level)
        minutes = sum(m for _, m in parts)
        card = {
            "node_id": lf.id, "name": lf.name, "topic_id": lf.topic_id, "topic": lf.topic,
            "state": d.state, "label": LABEL[d.state], "minutes": minutes,
            "parts": [{"label": p, "minutes": m} for p, m in parts],
            "reason": reason_for(lf, d, by_id), "misses": d.misses, "asked": d.asked,
            "prereqs": [p for p in lf.prereqs if p in by_id], "sessions": [], "scheduled": False,
            "deferred_reason": None,
            "difficulty": lf.difficulty,
        }
        if topic_quizzes is not None:
            card.update(quiz_required=quiz_required, topic_quiz=quiz)
        if quiz_required:
            card["reason"] = f"Complete the {TOPIC_QUIZ_SIZE}-question topic quiz for a personalized study-time estimate."
            pending.append(card)
            continue
        if quiz:
            review = {
                "mastered": "A short refresh is enough.", "needs_review": "Review the questions you missed and practice the skill.",
                "weak": "Spend extra time on the concepts and practice questions you missed.",
                "foundation": "Review this prerequisite first.", "done": "Fresh check passed.",
            }
            card["reason"] = f"Topic quiz score {quiz['correct']}/{quiz['total']}. {review[d.state]}"
        if d.state == "done":
            done.append(card)
            continue
        blocked = [] if d.state == "mastered" else [
            p for p in lf.prereqs if p in deferred_ids and diag[p].state not in ("mastered", "done")]
        packed = None if blocked else _pack(minutes, cursor, session_left, daily)
        short = shortened(parts, level) if packed is None and not blocked else None
        if short:
            s_min = sum(m for _, m in short)
            packed = _pack(s_min, cursor, session_left, daily)
            if packed is not None:
                card["trimmed"] = {"minutes": minutes - s_min,
                                   "parts": [p for p, _ in parts if p not in {q for q, _ in short}]}
                card["minutes"], minutes = s_min, s_min
                card["parts"] = [{"label": p, "minutes": m} for p, m in short]
                if card["trimmed"]["parts"]:
                    card["reason"] += " Shortened to fit your time. Separate practice is deferred."
                else:
                    card["reason"] += " Shortened to fit your time, including a check."
        if blocked:
            card["deferred_reason"] = f"Depends on {_names(blocked, by_id)}, which did not fit."
        elif packed is None:
            left = sum(session_left[cursor:])
            if not capacity:
                card["deferred_reason"] = "No study time is set before the exam."
            elif left < minutes:
                card["deferred_reason"] = f"Needs {minutes} min but only {left} min are available in the remaining sessions."
            else:
                card["deferred_reason"] = f"Needs a {minutes}-minute block. The remaining time is split across study days."
        if card["deferred_reason"]:
            deferred_ids.add(lf.id)
            deferred.append(card)
            continue
        cursor, session_left, used = packed
        card["sessions"] = [dates[i].isoformat() for i in used]
        card["scheduled"] = True
        card["step"] = len(steps) + 1
        steps.append(card)

    scheduled = sum(c["minutes"] for c in steps)
    sessions = [{"date": dt.isoformat(), "planned": daily - session_left[i]} for i, dt in enumerate(dates)]
    topic_cards = []
    all_cards = {c["node_id"]: c for c in steps + deferred + done + pending}
    for t in topics:
        kids = [all_cards[k] for k in t["children"] if k in all_cards]
        kids.sort(key=lambda c: (0, c["step"]) if c.get("step") else (1, 0))
        worst = max((PRIORITY[c["state"]] for c in kids), default=0)
        state = next((s for s, v in PRIORITY.items() if v == worst), "done")
        need = sum(1 for c in kids if c["state"] in ("foundation", "weak", "needs_review"))
        locked = [c["node_id"] for c in kids if c.get("quiz_required")]
        topic_cards.append({
            "node_id": t["id"], "name": t["name"], "state": state, "label": LABEL[state],
            "minutes": sum(c["minutes"] for c in kids if c["scheduled"]),
            "first_step": min((c["step"] for c in kids if c.get("step")), default=None),
            "reason": (f"{len(locked)} of {len(kids)} subtopics need a topic quiz." if locked else
                       f"{need} of {len(kids)} subtopics need work." if need else
                       f"{sum(1 for c in kids if c['state'] == 'not_checked')} of {len(kids)} subtopics not checked yet."
                       if any(c["state"] == "not_checked" for c in kids) else "No gaps found so far."),
            "children": [c["node_id"] for c in kids],
            "pending_quizzes": locked,
        })
    topic_cards.sort(key=lambda t: (t["first_step"] is None, t["first_step"] or 0))
    return {
        "budget": {
            "today": today.isoformat(), "exam_date": exam.isoformat() if exam else None, "daily_minutes": daily,
            "sessions": sessions, "missed": sorted(missed), "capacity": capacity, "scheduled": scheduled,
            "deferred_minutes": sum(c["minutes"] for c in deferred) + sum(c["trimmed"]["minutes"] for c in steps if c.get("trimmed")),
            "fits": scheduled <= capacity,
        },
        "steps": steps, "deferred": deferred, "done": done, "pending": pending, "topics": topic_cards,
        "cards": all_cards,
    }
