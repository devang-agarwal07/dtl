from fastapi.testclient import TestClient

from tasklens.main import SESSION_COOKIE
from tasklens.service import _sha

APP_HEADERS = {"X-TaskLens-Request": "1"}
ACCOUNT = {"name": "Amara Singh", "user_id": "amara-21", "email": "Amara@example.test",
           "academic_year": 3, "password": "secure-test-password"}


def test_account_lifecycle_and_server_side_session_revocation(h):
    r = h.client.post("/api/auth/register", json=ACCOUNT, headers=APP_HEADERS)
    assert r.status_code == 200
    profile = r.json()
    assert profile["name"] == "Amara Singh" and profile["academic_year"] == 3
    assert profile["email"] == "amara@example.test" and profile["user_id"] == ACCOUNT["user_id"]
    assert "password" not in r.text and "token" not in r.text
    assert "HttpOnly" in r.headers["set-cookie"] and "SameSite=strict" in r.headers["set-cookie"]
    old_token = r.cookies[SESSION_COOKIE]
    with h.db() as c:
        stored = c.execute("SELECT password_hash FROM student_accounts WHERE student_id=?", (profile["student_id"],)).fetchone()[0]
        assert ACCOUNT["password"] not in stored and len(stored.split(":")) == 2
        assert c.execute("SELECT token_hash FROM student_sessions").fetchone()[0] == _sha(old_token)

    h.boot()
    assert h.client.get("/api/me", headers={"Cookie": f"{SESSION_COOKIE}={old_token}"}).json() == profile
    h.client.cookies.set(SESSION_COOKIE, old_token)
    assert h.client.post("/api/auth/logout").status_code == 403
    assert h.client.post("/api/auth/logout", headers=APP_HEADERS).status_code == 204
    assert h.client.get("/api/me", headers={"Cookie": f"{SESSION_COOKIE}={old_token}"}).status_code == 401

    credentials = {"user_id": "AMARA-21", "email": "AMARA@example.test", "password": ACCOUNT["password"]}
    for mismatch in ({"password": "wrong-password"}, {"email": "other@example.test"}, {"user_id": "other-id"}):
        r = h.client.post("/api/auth/login", json=credentials | mismatch, headers=APP_HEADERS)
        assert r.status_code == 401 and SESSION_COOKIE not in r.cookies
    r = h.client.post("/api/auth/login", json=credentials, headers=APP_HEADERS)
    assert r.status_code == 200 and r.cookies[SESSION_COOKIE] != old_token
    assert h.client.get("/api/me").json() == profile


def test_registration_validation_and_private_writes(h):
    assert h.client.post("/api/auth/register", json=ACCOUNT).status_code == 403
    for invalid in ({"academic_year": 0}, {"email": "invalid-email"}, {"user_id": "two words"}, {"password": "short"}):
        assert h.client.post("/api/auth/register", json=ACCOUNT | invalid, headers=APP_HEADERS).status_code == 422
    long_password = "very-private-credential" * 8
    r = h.client.post("/api/auth/register", json=ACCOUNT | {"password": long_password}, headers=APP_HEADERS)
    assert r.status_code == 422 and long_password not in r.text
    assert h.client.post("/api/auth/register", json=ACCOUNT, headers=APP_HEADERS).status_code == 200
    assert h.client.post("/api/auth/register", json=ACCOUNT | {"email": "new@example.test"}, headers=APP_HEADERS).status_code == 409
    assert h.client.post("/api/auth/register", json=ACCOUNT | {"user_id": "new-id"}, headers=APP_HEADERS).status_code == 409
    assert h.client.post("/api/topics/extract").status_code == 403
    assert h.client.get("/api/me", headers={"X-TaskLens-Student": "previous-account"}).status_code == 401


def test_profiles_show_only_their_own_finished_progress(h):
    first, second = h.student("First Student"), h.student("Second Student")
    first.setup()
    assert first.get("/api/profile").json()["uploads"] == 1
    node = first.node("Wraparound")
    active = first.post(f"/api/quiz/topic/{node}").json()
    first.respond(active, True)
    assert first.get("/api/profile").json()["quiz_accuracy"] is None
    first.run_topic_quiz("Wraparound", 6)
    profile = first.get("/api/profile").json()
    assert profile["quizzes_completed"] == 1 and profile["quiz_accuracy"] == 60
    other = second.get("/api/profile").json()
    assert other["name"] == "Second Student" and other["uploads"] == other["quizzes_completed"] == 0
    assert other["quiz_accuracy"] is None and "password_hash" not in other
    assert second.get(f"/api/guide/{node}").status_code == 404


def test_legacy_profile_can_be_linked_once_without_losing_its_uploads(h):
    legacy = "previous-browser-proof"
    with h.db() as c:
        c.execute("INSERT INTO students(id,name,token_hash) VALUES (?,?,?)", ("previous-student", "Previous Student", _sha(legacy)))
    h.app.state.svc.upload("previous-student", "notes.txt", b"Topic notes for the previous account.")
    assert h.client.get("/api/me", headers={"X-Student-Token": legacy}).status_code == 401
    assert h.client.get("/api/me", headers={"Cookie": f"{SESSION_COOKIE}={legacy}"}).status_code == 401
    with TestClient(h.app) as browser:
        r = browser.post("/api/auth/register", json=ACCOUNT, headers=APP_HEADERS | {"X-Legacy-Token": legacy})
        assert r.status_code == 200 and r.json()["student_id"] == "previous-student"
        assert [m["filename"] for m in browser.get("/api/materials").json()] == ["notes.txt"]
    other = ACCOUNT | {"user_id": "other-user", "email": "other@example.test"}
    assert h.client.post("/api/auth/register", json=other, headers=APP_HEADERS | {"X-Legacy-Token": legacy}).status_code == 409
