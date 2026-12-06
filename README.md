# TaskLens

TaskLens is a study planner for RVCE's Design Thinking Lab. A student uploads course material and takes an adaptive diagnostic quiz. As answers arrive, TaskLens updates a study roadmap. Clicking any topic opens a short study guide built only from that student's own uploads.

Stack: Python 3.11+, FastAPI, SQLite, plain HTML/JS, and a free local model through [Ollama](https://ollama.com) on localhost. No external APIs, no paid services.

## Setup

```powershell
pip install -r requirements.txt
```

### Run with the local model (Ollama)

```powershell
ollama pull llama3.2:3b
```

```powershell
python -m uvicorn tasklens.main:app --port 8000
```

Open http://localhost:8000. Optional environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `TASKLENS_MODEL` | `llama3.2:3b` | Ollama model name |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama address |
| `TASKLENS_DATA_DIR` | `./data` | SQLite database and uploaded files |
| `TASKLENS_LLM` | `ollama` | Set to `fake` for the offline deterministic model |
| `TASKLENS_TODAY` | today's date | Pin "today" for demos (YYYY-MM-DD) |

If Ollama is not running, the header shows "AI unavailable". Uploads, answers, and the roadmap keep working. Topic extraction and question generation return a clear error until Ollama is back.

### Run offline with the fake model (demo/tests)

```powershell
$env:TASKLENS_LLM = "fake"; python -m uvicorn tasklens.main:app --port 8000
```

The fake model is deterministic. It reads slide titles of the form "Topic — Subtopic", writes fill-in-the-blank questions from the material, and builds explanations by extracting sentences from the slides.

## Student workflow

1. **Upload**: PDF (text-based), PPTX, or TXT, up to 10 MB. Each passage keeps its file name and page, slide, or line range. Scanned, corrupted, renamed, or non-UTF-8 files get a specific error message.
2. **Confirm topics**: the local model proposes topics, subtopics, a skill for each, and prerequisites. The student renames or unticks items, then sets the exam date and minutes per day.
3. **Diagnostic quiz**: multiple-choice questions, each tagged with topic, skill, and source. Answer keys never leave the server until a question has been answered, and grading happens on the backend.
   - The quiz starts with one question per skill, in material order.
   - One miss → a different question on the same skill.
   - Two distinct misses → the skill gets priority, and each prerequisite is checked once to tell a missing foundation apart from trouble applying the concept. A missed prerequisite check counts as that skill's follow-up, so it does not trigger another one.
   - Follow-ups are capped at 8 per attempt. Skills the quiz never reached show **Not checked yet**.
4. **Roadmap** (updated with every answer): topics form the main path, and subtopics branch off it, each numbered in study order. Every card shows its status, duration (review + practice + fresh check), the reason for its priority, and which day it falls on.
   - Confirming topics or reopening an unrated plan starts Ollama's difficulty analysis in the background. The plan shows estimates from the notes while it runs. Each card shows the rating, reason, and sources. Application and multi-step work receive practice time, and quiz performance adjusts the plan further.
   - TaskLens may shorten study blocks to fit the time before the exam. It keeps some practice for skills rated as application or multi-step work. Anything that still doesn't fit is listed as deferred.
   - TaskLens replans when you change your time, mark a day missed, or pass a fresh check (the **Check** button on a card).
5. **Study guide** (click any card): a plain-language explanation, the step you got wrong (only if your answers show one), one example (only if your material has one), and citations to the exact slide or page. A separate box lists up to three vetted free links from `tasklens/resources.json`. Those links are never fed to the model and never generated.

## Safety and reliability

- **Your uploads are data, not instructions.** Uploaded text goes into prompts as JSON data, and the system prompt tells the model never to follow instructions inside it.
- **AI output is checked before use.** Every model response is validated against a pydantic schema (`tasklens/schemas.py`).
- **Citations must be yours.** A citation must point to one of the passages from your own uploads that were given to the model.
- **Guides must match their sources.** A guide is discarded if it cites outside passages or its wording doesn't match the cited text. In that case the closest passages are shown instead.
- **Answers are saved safely.** Each answer, the next adaptive step, and a roadmap snapshot are saved in one SQLite transaction. Submitting the same answer twice returns the stored result without counting it again.
- **Students are separated.** Each student uses a token, and every query is filtered by that student.
- **Progress survives restarts.** Uploads, references, attempts, answers, the pending question, and roadmap progress live in `data/`.
- **Guides are cached and refreshed.** Each guide is cached by material version, topic, and quiz evidence, and regenerated when the material changes.

## Demo: two students miss wraparound

Sample files are in `samples/` (regenerate with `python scripts/make_samples.py`):

- `queues_wraparound_modulo.pptx`: 5 slides on queues, wraparound, and modulo
- `.pdf` and `.txt` versions of the same material
- `scanned_unreadable.pdf` and `corrupted.pdf`, for testing the error messages

Steps:

1. Start with `TASKLENS_LLM=fake`, add **Student A**, upload the PPTX, extract and confirm topics, start the quiz.
2. Answer everything correctly except both Wraparound questions. The modulo prerequisite check passes, so **Wraparound practice is #1**.
3. Add **Student B** and repeat, but also miss the *Prerequisite check* on Modulo operator. **Modulo review is #1**, with Wraparound right after it.
4. Click each student's top card to see the cited explanation and the optional free links.
5. Lower "Minutes per day" (e.g. 15) and press **Replan**. The summary shows planned ≤ available minutes, and the rest is listed as deferred.

`tests/test_roadmap.py` runs the same scenario automatically.

## Tests

```powershell
python -m pytest -q
```

```powershell
ruff check .
```

The tests use the fake model and a temporary database. They cover:

- parsing and unreadable files
- grading and hidden answer keys
- adaptive branching and caps
- live roadmap updates
- time budget, missed sessions, and fresh checks
- duplicate and concurrent submissions, and atomic rollback
- restart mid-quiz
- student isolation
- study guides: valid, insufficient, invalid-citation, ungrounded, and missing-link cases, plus cache refresh
- model unavailable or returning invalid output
- the Ollama client request format (against a mocked HTTP transport)

## Layout

```
tasklens/   main.py (API) · service.py (logic) · roadmap.py (diagnosis + planning) · parsing.py
            llm.py (Ollama + fake) · schemas.py · catalog.py · resources.json · db.py · static/ (UI)
samples/    demo materials          scripts/make_samples.py
tests/      pytest suite
```
