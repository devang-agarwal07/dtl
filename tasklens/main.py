"""FastAPI app. Run: uvicorn tasklens.main:app --port 8000"""
from __future__ import annotations

import logging
import os
from datetime import date
from pathlib import Path
from threading import Lock
from typing import Any

from fastapi import BackgroundTasks, Depends, FastAPI, File, Request, Response, UploadFile
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, SecretStr

from .catalog import Catalog
from .db import Database
from .llm import BaseLLM, make_llm
from .parsing import MAX_UPLOAD_BYTES, UploadError
from .service import SESSION_SECONDS, ServiceError, TaskLens

log = logging.getLogger("tasklens")
STATIC = Path(__file__).with_name("static")
ROOT = Path(__file__).resolve().parent.parent
SESSION_COOKIE = "tasklens_session"


class LoginIn(BaseModel):
    user_id: str = Field(min_length=1, max_length=40)
    email: str = Field(min_length=1, max_length=254)
    password: SecretStr = Field(min_length=1, max_length=128)


class RegisterIn(LoginIn):
    name: str = Field(min_length=1, max_length=60)
    academic_year: int = Field(ge=1, le=8)


class AnswerIn(BaseModel):
    attempt_id: int
    question_id: int
    choice: int
    submission_id: str | None = Field(default=None, max_length=80)


class SettingsIn(BaseModel):
    exam_date: str
    daily_minutes: int


class SessionIn(BaseModel):
    date: str
    missed: bool = True


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    context_files: list[str] = Field(default_factory=list)


def _today() -> date:
    fixed = os.environ.get("TASKLENS_TODAY")
    return date.fromisoformat(fixed) if fixed else date.today()


def create_app(data_dir: Path | str | None = None, llm: BaseLLM | None = None, catalog: Catalog | None = None,
               today=None) -> FastAPI:
    data_dir = Path(data_dir or os.environ.get("TASKLENS_DATA_DIR", ROOT / "data"))
    db = Database(data_dir / "tasklens.db")
    svc = TaskLens(db, llm or make_llm(), catalog or Catalog(), data_dir, today or _today)
    app = FastAPI(title="TaskLens")
    app.state.svc = svc
    difficulty_lock = Lock()
    difficulty_jobs: dict[str, tuple[str, str, str | None]] = {}

    @app.exception_handler(ServiceError)
    async def _svc_err(_: Request, exc: ServiceError):
        return JSONResponse({"error": exc.message, **exc.extra}, status_code=exc.status)

    @app.exception_handler(UploadError)
    async def _up_err(_: Request, exc: UploadError):
        return JSONResponse({"error": exc.message}, status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def _validation_err(request: Request, exc: RequestValidationError):
        if request.url.path.startswith("/api/auth/"):
            return JSONResponse({"error": "Check the required fields and their lengths."}, status_code=422)
        return await request_validation_exception_handler(request, exc)

    @app.exception_handler(Exception)
    async def _any_err(_: Request, exc: Exception):
        log.exception("unhandled error")
        return JSONResponse({"error": "Unexpected server error. Your saved progress is unchanged."}, status_code=500)

    def require_app_request(request: Request) -> None:
        if request.headers.get("X-TaskLens-Request") != "1":
            raise ServiceError(403, "Open TaskLens to submit this request.")

    def who(request: Request, response: Response) -> str:
        sid = svc.auth(request.cookies.get(SESSION_COOKIE))
        expected = request.headers.get("X-TaskLens-Student")
        if expected and expected != sid:
            raise ServiceError(401, "The signed-in account changed. Reload TaskLens to continue.")
        if request.method not in ("GET", "HEAD"):
            require_app_request(request)
        response.headers["Cache-Control"] = "no-store"
        return sid

    def set_session(request: Request, response: Response, token: str) -> None:
        response.set_cookie(SESSION_COOKIE, token, max_age=SESSION_SECONDS, httponly=True,
                            samesite="strict", secure=request.url.scheme == "https")
        response.headers["Cache-Control"] = "no-store"

    def run_difficulty(sid: str, revision: str, *, background: bool = False) -> dict | None:
        error = None
        try:
            return svc.analyze_difficulty(sid, expected_revision=revision)
        except ServiceError as exc:
            error = exc.message
            if not background:
                raise
        except Exception:
            error = "Difficulty analysis failed. Try again after checking that Ollama is running."
            if not background:
                raise
            log.exception("background difficulty analysis failed")
        finally:
            with difficulty_lock:
                active = difficulty_jobs.get(sid)
                if active and active[0] == revision:
                    difficulty_jobs[sid] = (revision, "failed" if error else "done", error)

    def queue_difficulty(sid: str, roadmap: dict, tasks: BackgroundTasks) -> dict:
        revision = roadmap.get("difficulty_revision")
        if not roadmap.get("difficulty_pending") or not revision:
            return roadmap
        with difficulty_lock:
            active = difficulty_jobs.get(sid)
            if not active or active[0] != revision:
                difficulty_jobs[sid] = (revision, "running", None)
                tasks.add_task(run_difficulty, sid, revision, background=True)
            elif active[2]:
                return roadmap | {"difficulty_error": active[2]}
        return roadmap

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        return {"ok": True, "model": svc.llm.health()}

    @app.post("/api/auth/register")
    def register(body: RegisterIn, request: Request, response: Response) -> dict:
        require_app_request(request)
        account, token = svc.register(body.name, body.user_id, body.email, body.password.get_secret_value(),
                                      body.academic_year, request.headers.get("X-Legacy-Token"))
        set_session(request, response, token)
        return account

    @app.post("/api/auth/login")
    def login(body: LoginIn, request: Request, response: Response) -> dict:
        require_app_request(request)
        account, token = svc.login(body.user_id, body.email, body.password.get_secret_value())
        set_session(request, response, token)
        return account

    @app.post("/api/auth/logout", status_code=204)
    def logout(request: Request, response: Response) -> None:
        require_app_request(request)
        svc.logout(request.cookies.get(SESSION_COOKIE))
        response.delete_cookie(SESSION_COOKIE, httponly=True, samesite="strict", secure=request.url.scheme == "https")

    @app.get("/api/me")
    def me(sid: str = Depends(who)) -> dict:
        return svc.account(sid)

    @app.post("/api/materials")
    async def upload(file: UploadFile = File(...), sid: str = Depends(who)) -> dict:
        data = await file.read(MAX_UPLOAD_BYTES + 1)
        return svc.upload(sid, file.filename or "upload", data)

    @app.get("/api/materials")
    def materials(sid: str = Depends(who)) -> list[dict]:
        return svc.list_materials(sid)

    @app.post("/api/topics/extract")
    def extract_topics(sid: str = Depends(who)) -> dict:
        return svc.extract_topics(sid)

    @app.post("/api/topics/confirm")
    def confirm(body: dict, tasks: BackgroundTasks, sid: str = Depends(who)) -> dict:
        return queue_difficulty(sid, svc.confirm_topics(sid, body), tasks)

    @app.post("/api/quiz/start")
    def start(sid: str = Depends(who)) -> dict:
        return svc.start_quiz(sid)

    @app.post("/api/quiz/topic/{node_id}")
    def start_topic_quiz(node_id: str, sid: str = Depends(who)) -> dict:
        return svc.start_topic_quiz(sid, node_id)

    @app.get("/api/quiz/current")
    def current(tasks: BackgroundTasks, node_id: str | None = None, sid: str = Depends(who)) -> dict:
        result = svc.current(sid, node_id=node_id)
        result["roadmap"] = queue_difficulty(sid, result["roadmap"], tasks)
        return result

    @app.post("/api/quiz/answer")
    def answer(body: AnswerIn, sid: str = Depends(who)) -> dict:
        return svc.answer(sid, body.attempt_id, body.question_id, body.choice, body.submission_id)

    @app.post("/api/checks/{node_id}")
    def check(node_id: str, sid: str = Depends(who)) -> dict:
        return svc.start_check(sid, node_id)

    @app.get("/api/roadmap")
    def roadmap(tasks: BackgroundTasks, sid: str = Depends(who)) -> dict:
        return queue_difficulty(sid, svc.roadmap(sid), tasks)

    @app.post("/api/roadmap/analyze-difficulty")
    def analyze_difficulty(sid: str = Depends(who)) -> dict:
        revision = svc.roadmap(sid).get("difficulty_revision")
        if not revision:
            raise ServiceError(409, "Confirm your topics before analyzing difficulty.")
        with difficulty_lock:
            if difficulty_jobs.get(sid) == (revision, "running", None):
                raise ServiceError(409, "Difficulty analysis is already running for this plan.")
            difficulty_jobs[sid] = (revision, "running", None)
        return run_difficulty(sid, revision)

    @app.post("/api/settings")
    def settings(body: SettingsIn, sid: str = Depends(who)) -> dict:
        return svc.update_settings(sid, body.exam_date, body.daily_minutes)

    @app.post("/api/sessions/missed")
    def missed(body: SessionIn, sid: str = Depends(who)) -> dict:
        return svc.miss_session(sid, body.date, body.missed)

    @app.get("/api/guide/{node_id}")
    def guide(node_id: str, sid: str = Depends(who)) -> dict:
        return svc.guide(sid, node_id)

    @app.post("/api/chat")
    def chat(body: ChatIn, sid: str = Depends(who)) -> dict:
        return svc.chat(sid, body.message, body.context_files)

    @app.get("/api/profile")
    def profile(sid: str = Depends(who)) -> dict:
        return svc.get_profile(sid)

    @app.get("/samples/{name}")
    def sample(name: str):
        p = (ROOT / "samples" / Path(name).name)
        if not p.is_file():
            return JSONResponse({"error": "No such sample."}, status_code=404)
        return FileResponse(p)

    @app.api_route("/", methods=["GET", "HEAD"])
    def index():
        return FileResponse(STATIC / "index.html")

    app.mount("/static", StaticFiles(directory=STATIC), name="static")
    return app


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
app = create_app() if os.environ.get("TASKLENS_NO_DEFAULT_APP") != "1" else None
