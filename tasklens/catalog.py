"""Curated guide links and evidence from public course exercises."""
from __future__ import annotations

import json
import logging
import re
from pathlib import Path

log = logging.getLogger("tasklens.catalog")
DEFAULT_PATH = Path(__file__).with_name("resources.json")


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


class Catalog:
    def __init__(self, path: Path = DEFAULT_PATH):
        self.entries: list[dict] = []
        try:
            raw = json.loads(Path(path).read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            log.error("resource catalog %s unreadable: %s", path, exc)
            raw = {"entries": []}
        self.exercise_sources = []
        for i, entry in enumerate(raw.get("difficulty_evidence", []), start=1):
            if entry["url"].startswith("https://"):
                self.exercise_sources.append({
                    "id": f"course-{i}", "ref": entry["title"], "text": entry["summary"], "url": entry["url"],
                    "aliases": [_norm(alias) for alias in entry["aliases"] if _norm(alias)],
                })
        for e in raw.get("entries", []):
            res = []
            for r in e.get("resources", []):
                url = (r.get("url") or "").strip()
                if not url.startswith("https://") or not r.get("title") or not r.get("provider"):
                    log.warning("catalog entry %r skipped: missing provider/title/https link", r.get("title"))
                    continue
                res.append({"provider": r["provider"], "title": r["title"], "url": url,
                            "timestamp": r.get("timestamp")})
            keys = [_norm(k) for k in [e.get("topic", ""), e.get("subtopic") or "", *e.get("aliases", [])] if k]
            self.entries.append({"topic": e.get("topic"), "subtopic": e.get("subtopic"), "keys": keys, "resources": res})

    def lookup(self, topic: str, subtopic: str | None, limit: int = 3) -> list[dict]:
        """Subtopic-specific matches first, then topic-level matches. Max `limit`."""
        sub_n = _norm(subtopic or "")
        top_n = _norm(topic)

        def hit(keys: list[str], text: str) -> bool:
            padded = f" {text} "
            return bool(text) and any(f" {k} " in padded for k in keys if k)

        specific, general = [], []
        for e in self.entries:
            if e["subtopic"] and hit(e["keys"], sub_n):
                specific.extend(e["resources"])
            elif not e["subtopic"] and (hit(e["keys"], top_n) or hit(e["keys"], sub_n)):
                general.extend(e["resources"])
        seen, out = set(), []
        for r in specific + general:
            if r["url"] not in seen:
                seen.add(r["url"])
                out.append(r)
        return out[:limit]

    def difficulty_evidence(self, subtopic: str) -> dict | None:
        name = f" {_norm(subtopic)} "
        return next((source for source in self.exercise_sources if any(f" {key} " in name for key in source["aliases"])), None)
