"use strict";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const state = { studentId: null, quiz: null, draft: null, roadmap: null, prevStates: {} };
let difficultyPoll;
let difficultyRetry;

function toast(msg, isError = false) {
  const el = document.createElement("div");
  el.className = "msg" + (isError ? " error" : "");
  el.textContent = msg;
  $("#toast").appendChild(el);
  setTimeout(() => el.remove(), isError ? 9000 : 4000);
}

async function api(path, opts = {}) {
  const headers = { "X-TaskLens-Request": "1", ...opts.headers };
  if (state.studentId) headers["X-TaskLens-Student"] = state.studentId;
  if (opts.json !== undefined) { headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(opts.json); }
  let res;
  try {
    res = await fetch(path, { method: opts.method || "GET", headers, body: opts.body });
  } catch (e) {
    throw new Error("Cannot reach the TaskLens server. Is it running?");
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) {
    if (res.status === 401 && state.studentId && !path.startsWith("/api/auth/")) location.reload();
    const err = new Error((data && (data.error || (data.detail && JSON.stringify(data.detail)))) || `HTTP ${res.status}`);
    err.status = res.status; err.data = data;
    throw err;
  }
  return data;
}

function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "Working…"; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}

// ---------------------------------------------------------------- students
let registering = false;
const legacyToken = () => localStorage.getItem("tasklens.current");

function toggleRegistration() {
  registering = !registering;
  $("#auth-form").reset();
  $("#auth-heading").textContent = registering ? "Create a student account" : "Student sign-in";
  $("#auth-submit").textContent = registering ? "Create account" : "Sign in";
  $("#auth-toggle").textContent = registering ? "Back to sign-in" : "Create a student account";
  $("#register-fields").hidden = !registering;
  $("#register-fields").disabled = !registering;
  $("#import-profile").hidden = !legacyToken();
  $("#auth-password").minLength = registering ? 8 : 1;
  $("#auth-password").autocomplete = registering ? "new-password" : "current-password";
  $("#auth-error").hidden = true;
}

async function submitAuth(event) {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  const json = { user_id: fields.get("user_id"), email: fields.get("email"), password: fields.get("password") };
  if (registering) {
    json.name = fields.get("name");
    json.academic_year = Number(fields.get("academic_year"));
  }
  const legacy = registering && fields.has("import_profile") ? legacyToken() : null;
  const error = $("#auth-error");
  error.hidden = true;
  busy($("#auth-submit"), true, "Please wait…");
  $("#auth-toggle").disabled = true;
  try {
    await api(registering ? "/api/auth/register" : "/api/auth/login", {
      method: "POST", json, headers: legacy ? { "X-Legacy-Token": legacy } : {},
    });
    if (legacy) localStorage.removeItem("tasklens.current");
    location.reload();
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
    busy($("#auth-submit"), false);
    $("#auth-toggle").disabled = false;
  }
}

async function signOut() {
  busy($("#sign-out"), true, "Signing out…");
  try {
    await api("/api/auth/logout", { method: "POST" });
    location.reload();
  } catch (e) {
    toast(e.message, true);
    busy($("#sign-out"), false);
  }
}

async function loadStudent() {
  try {
    const me = await api("/api/me");
    state.studentId = me.student_id;
    $("#student-name").textContent = me.name;
    $("#student-bar").hidden = false;
    $("#app").hidden = false;
    await refreshMaterials();
    if (me.topics_confirmed) {
      $("#quiz-section").hidden = false;
      $("#roadmap-section").hidden = false;
      const cur = await api("/api/quiz/current");
      if (cur.attempt_id) { state.quiz = cur; renderQuestion(cur.question, null); }
      renderRoadmap(cur.roadmap, false);
    }
  } catch (e) {
    if (e.status === 401) {
      state.studentId = null;
      $("#app").hidden = true;
      $("#student-bar").hidden = true;
      $("#auth-panel").hidden = false;
    } else {
      if (!state.studentId) $("#auth-panel").hidden = false;
      toast(e.message, true);
    }
  }
}

// ---------------------------------------------------------------- materials
async function refreshMaterials(errors = []) {
  const list = await api("/api/materials");
  const ul = $("#materials");
  ul.innerHTML = "";
  for (const m of list) {
    const li = document.createElement("li");
    li.textContent = `✓ ${m.filename} — ${m.passages} ${m.unit === "lines" ? "text blocks" : m.unit + "s"} read`;
    ul.appendChild(li);
  }
  for (const e of errors) {
    const li = document.createElement("li"); li.className = "err"; li.textContent = "✗ " + e; ul.appendChild(li);
  }
  $("#extract-btn").disabled = list.length === 0;
}
async function upload(ev) {
  ev.preventDefault();
  const files = [...$("#file-input").files];
  if (!files.length) return toast("Choose a file first.", true);
  const btn = ev.submitter || $("#upload-form button");
  busy(btn, true, "Uploading…");
  const errors = [];
  for (const f of files) {
    const fd = new FormData(); fd.append("file", f, f.name);
    try {
      const r = await api("/api/materials", { method: "POST", body: fd });
      toast(r.unchanged ? `${f.name} was already uploaded.` : r.replaced_previous_version ? `${f.name} updated (new version).` : `${f.name} uploaded.`);
    } catch (e) { errors.push(e.message); }
  }
  busy(btn, false);
  $("#file-input").value = "";
  await refreshMaterials(errors);
}

// ---------------------------------------------------------------- topics
async function extractTopics() {
  const btn = $("#extract-btn"); busy(btn, true, "Reading your materials…");
  try {
    state.draft = await api("/api/topics/extract", { method: "POST" });
    renderTopicEditor();
    $("#topics-section").hidden = false;
    $("#topics-section").scrollIntoView({ behavior: "smooth" });
  } catch (e) { toast(e.message, true); } finally { busy(btn, false); }
}
function renderTopicEditor() {
  const box = $("#topic-editor"); box.innerHTML = "";
  state.draft.topics.forEach((t, ti) => {
    const div = document.createElement("div"); div.className = "topic-edit";
    div.innerHTML = `<input type="text" data-t="${ti}" value="${esc(t.name)}" aria-label="Topic name">`;
    t.subtopics.forEach((s, si) => {
      const row = document.createElement("div"); row.className = "sub-edit";
      row.innerHTML = `<input type="checkbox" data-inc="${ti}.${si}" checked aria-label="Include">
        <input type="text" data-s="${ti}.${si}" value="${esc(s.name)}" aria-label="Subtopic name">
        <span class="src">${esc(s.skill)}${s.source_refs.length ? " · " + esc(s.source_refs.join("; ")) : ""}${s.prerequisites.length ? " · needs: " + esc(s.prerequisites.map(k => findSub(k)?.name || k).join(", ")) : ""}</span>`;
      div.appendChild(row);
    });
    box.appendChild(div);
  });
  const d = new Date(); d.setDate(d.getDate() + 3);
  if (!$("#exam-date").value) $("#exam-date").value = d.toISOString().slice(0, 10);
}
function findSub(key) {
  for (const t of state.draft.topics) for (const s of t.subtopics) if (s.key === key) return s;
  return null;
}
async function confirmTopics() {
  const topics = state.draft.topics.map((t, ti) => ({
    name: $(`[data-t="${ti}"]`).value,
    subtopics: t.subtopics.map((s, si) => ({
      key: s.key, name: $(`[data-s="${ti}.${si}"]`).value, skill: s.skill, include: $(`[data-inc="${ti}.${si}"]`).checked,
    })),
  }));
  const btn = $("#confirm-btn"); busy(btn, true);
  try {
    const rm = await api("/api/topics/confirm", { method: "POST", json: { topics, exam_date: $("#exam-date").value, daily_minutes: Number($("#daily-minutes").value) } });
    $("#topics-section").hidden = true;
    $("#quiz-section").hidden = false; $("#roadmap-section").hidden = false;
    $("#start-quiz-btn").hidden = false; $("#quiz").innerHTML = "";
    state.prevStates = {};
    renderRoadmap(rm, false);
    toast("Topics confirmed. Start the diagnostic quiz.");
  } catch (e) { toast(e.message, true); } finally { busy(btn, false); }
}

// ---------------------------------------------------------------- quiz
async function startQuiz() {
  const next = state.roadmap?.pending?.[0];
  if (next) await startCheck(next.node_id, true, $("#start-quiz-btn"));
}
const KIND = { broad: "Coverage question", followup: "Follow-up on the same skill", prereq_check: "Prerequisite check", fresh_check: "Fresh check", topic_quiz: "Topic quiz" };
function renderQuestion(q, feedback) {
  const box = $("#quiz");
  let html = "";
  if (feedback && feedback.kind !== "topic_quiz") {
    const right = feedback.correct;
    html += `<div class="feedback ${right ? "right" : "wrong"}">${right ? "Correct." : `Not quite. Answer: <b>${esc(feedback.correct_option)}</b>.`}
      <div class="src">${esc(feedback.explanation)} (${esc(feedback.source)})</div></div>`;
  }
  if (!q) {
    const score = feedback?.topic_quiz || state.quiz?.topic_quiz;
    const card = state.roadmap?.cards[feedback?.node_id || state.quiz?.target_node];
    if (score && card) {
      html += `<p><b>${esc(card.name)} · ${score.correct}/${score.total} correct.</b> ${card.minutes} min allocated.</p>
        <button class="secondary" data-node="${esc(card.node_id)}">Open study guide</button>`;
    } else {
      html += `<p><b>${state.quiz?.attempt_kind === "check" ? "Fresh check finished." : "Diagnostic finished."}</b> Your roadmap is up to date.</p>`;
    }
    box.innerHTML = html; state.quiz = null; updateQuizButton(); return;
  }
  const progress = state.quiz?.total_questions ? ` · Question ${state.quiz.answered + 1} of ${state.quiz.total_questions}` : "";
  html += `<form class="question" id="q-form" data-qid="${q.id}">
    <div class="meta">${esc(KIND[q.kind] || q.kind)}${progress} · ${esc(q.topic)} › ${esc(q.subtopic)} · skill: ${esc(q.skill)} · from ${esc(q.source)}</div>
    <div class="stem">${esc(q.stem)}</div>
    ${q.options.map((o, i) => `<label class="option"><input type="radio" name="choice" value="${i}">${esc(o)}</label>`).join("")}
    <button type="submit">Submit answer</button></form>`;
  box.innerHTML = html;
  $("#q-form").addEventListener("submit", submitAnswer);
  state.quiz.current = q;
  updateQuizButton();
}
async function submitAnswer(ev) {
  ev.preventDefault();
  const form = ev.target;
  const picked = form.querySelector("input[name=choice]:checked");
  if (!picked) return toast("Pick an answer.", true);
  const q = state.quiz.current;
  const quiz = state.quiz;
  const token = state.studentId;
  const btn = form.querySelector("button"); busy(btn, true, "Saving…");
  const submission_id = `${state.quiz.attempt_id}-${q.id}-${Date.now()}`;
  const body = { attempt_id: state.quiz.attempt_id, question_id: q.id, choice: Number(picked.value), submission_id };
  try {
    let r;
    try { r = await api("/api/quiz/answer", { method: "POST", json: body }); }
    catch (e) { if (e.status) throw e; r = await api("/api/quiz/answer", { method: "POST", json: body }); } // network retry is safe: same submission_id
    if (state.quiz !== quiz || state.studentId !== token) return;
    if (r.kind === "topic_quiz") quiz.answered = r.answered;
    else r.correct_option = q.options[r.correct_index];
    renderRoadmap(r.roadmap, true);
    renderQuestion(r.next, r);
  } catch (e) {
    if (state.quiz !== quiz || state.studentId !== token) return;
    toast(e.message, true);
    if (e.status === 409) {
      const target = state.quiz?.target_node;
      const cur = await api(`/api/quiz/current${target ? `?node_id=${encodeURIComponent(target)}` : ""}`);
      state.quiz = cur.attempt_id ? cur : null;
      renderRoadmap(cur.roadmap, false);
      renderQuestion(cur.question, null);
    }
    else busy(btn, false);
  }
}
async function startCheck(nodeId, topicQuiz, btn) {
  const token = state.studentId;
  busy(btn, true, topicQuiz ? "Preparing quiz…" : "Preparing check…");
  try {
    const r = await api(`/api/${topicQuiz ? "quiz/topic" : "checks"}/${encodeURIComponent(nodeId)}`, { method: "POST" });
    if (state.studentId !== token) return;
    state.quiz = r;
    if (r.roadmap) renderRoadmap(r.roadmap, false);
    $("#quiz-section").scrollIntoView({ behavior: "smooth" });
    renderQuestion(r.question, null);
  } catch (e) { if (state.studentId === token) toast(e.message, true); }
  finally { busy(btn, false); }
}

// ---------------------------------------------------------------- roadmap
function updateQuizButton() {
  const button = $("#start-quiz-btn"), next = state.roadmap?.pending?.[0];
  button.hidden = Boolean(state.quiz?.current) || !next;
  if (!button.hidden && !button.disabled) button.textContent = `Start topic quiz: ${next.name}`;
}
function fmtDate(iso) { return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }); }
function cardHTML(c, extraClass = "") {
  const when = c.scheduled ? (c.sessions.length ? `${c.sessions.map(fmtDate).join(" → ")}` : "") : (c.deferred_reason ? `Deferred: ${c.deferred_reason}` : "");
  const parts = c.parts.map((p) => `${p.label} ${p.minutes}m`).join(" + ");
  const difficulty = c.difficulty;
  const timePending = c.quiz_required;
  const level = difficulty
    ? `<div class="src"><b>${esc(difficulty.label)}</b> · ${esc(difficulty.reason)} · ${esc(difficulty.sources.map(s => s.ref).join(" · "))}</div>`
    : c.difficulty === null ? `<div class="src">Difficulty not analyzed · provisional estimate</div>` : "";
  return `<button class="card s-${c.state} ${extraClass}" data-node="${esc(c.node_id)}">
    <div class="title">${c.step ? `<span class="step">#${c.step}</span>` : ""}${esc(c.name)} <span class="chip s-${c.state}">${esc(timePending ? "Time pending" : c.label)}</span> <span class="when">${c.minutes ? c.minutes + " min" : ""}</span></div>
    <div class="reason">${esc(c.reason)}</div>
    ${level}
    ${parts ? `<div class="when">${esc(parts)}${when ? " · " + esc(when) : ""}</div>` : when ? `<div class="when">${esc(when)}</div>` : ""}
  </button>`;
}
function renderRoadmap(rm, live) {
  clearTimeout(difficultyPoll);
  state.roadmap = rm;
  const box = $("#roadmap");
  if (!rm || !rm.budget) { box.innerHTML = "<p class='hint'>Confirm topics to see your roadmap.</p>"; $("#budget").innerHTML = ""; return; }
  updateQuizButton();
  const b = rm.budget;
  $("#budget-minutes").value = b.daily_minutes; $("#budget-exam").value = b.exam_date;
  $("#budget").innerHTML = `<div class="budget-box ${b.fits ? "" : "over"}" id="budget-box">
      Planned <b>${b.scheduled}</b> of <b>${b.capacity}</b> available minutes (${b.daily_minutes} min/day × ${b.sessions.length} session${b.sessions.length === 1 ? "" : "s"} before ${esc(b.exam_date)}).
      ${b.deferred_minutes ? `<b>${b.deferred_minutes} min deferred.</b>` : ""}
      ${rm.pending?.length ? `${rm.pending.length} topics awaiting a study-time estimate.` : ""}
      <div class="sessions">${b.sessions.map((s) => `<span class="session">${fmtDate(s.date)}: ${s.planned}m<button class="secondary" data-miss="${s.date}" title="I can't study this day">missed</button></span>`).join("")}
      ${b.missed.map((d) => `<span class="session">${fmtDate(d)}: missed<button class="secondary" data-unmiss="${d}">undo</button></span>`).join("")}</div></div>`;
  let html = `<div class="path">`;
  for (const t of rm.topics) {
    const tc = { ...t, parts: [], scheduled: true, sessions: [] };
    html += `<div class="topic-node">${cardHTML(tc)}<div class="branches">`;
    for (const id of t.children) {
      const c = rm.cards[id];
      const changed = live && state.prevStates[id] && state.prevStates[id] !== c.state;
      html += `<div class="branch">${cardHTML(c, (c.deferred_reason ? "deferred-card " : "") + (changed ? "flash" : ""))}
        ${c.quiz_required ? `<button class="secondary" data-topic-quiz="${esc(id)}">Start or resume quiz</button>` :
          c.state !== "done" ? `<button class="secondary" data-check="${esc(id)}" title="Take a fresh check on this skill">Check</button>` : ""}</div>`;
    }
    html += `</div></div>`;
  }
  html += `</div>`;
  box.innerHTML = html;
  const trimmed = rm.steps.filter((c) => c.trimmed);
  $("#deferred").innerHTML = rm.deferred.length || trimmed.length
    ? `<h3>Deferred (doesn't fit your time)</h3>${rm.deferred.map((c) => `<div class="src">• ${esc(c.name)} — ${c.minutes} min — ${esc(c.deferred_reason)}</div>`).join("")}
       ${trimmed.map((c) => `<div class="src">• ${esc(c.name)} — ${c.trimmed.minutes} min deferred to fit your time</div>`).join("")}` : "";
  state.prevStates = Object.fromEntries(Object.entries(rm.cards).map(([k, v]) => [k, v.state]));
  showDifficultyStatus();
}
async function replan(path, json, msg) {
  try { const rm = await api(path, { method: "POST", json }); renderRoadmap(rm, true); toast(msg); }
  catch (e) { toast(e.message, true); }
}

function showDifficultyStatus() {
  const { roadmap: rm, studentId } = state;
  const revision = rm?.difficulty_revision;
  const retrying = Boolean(revision && difficultyRetry === revision);
  const pending = Boolean(rm?.difficulty_pending && !rm.difficulty_error);
  const btn = $("#difficulty-btn");
  btn.disabled = !revision || retrying || pending;
  btn.textContent = rm?.difficulty_error ? "Retry difficulty analysis" : "Analyze difficulty";
  const status = $("#difficulty-status");
  status.textContent = retrying || pending ? "Ollama is analyzing this plan…"
    : rm?.difficulty_error || "";
  if (pending && !retrying) {
    difficultyPoll = setTimeout(async () => {
      const stillCurrent = () => studentId === state.studentId && revision === state.roadmap?.difficulty_revision;
      if (!stillCurrent()) return;
      try {
        const next = await api("/api/roadmap");
        if (stillCurrent()) renderRoadmap(next, true);
      } catch (e) {
        if (stillCurrent()) {
          status.textContent = e.message;
          btn.disabled = false;
          btn.textContent = "Retry difficulty analysis";
        }
      }
    }, 2000);
  }
}

async function analyzeDifficulty() {
  const { studentId } = state;
  const revision = state.roadmap?.difficulty_revision;
  if (!revision || difficultyRetry === revision) return;
  const stillCurrent = () => studentId === state.studentId && revision === state.roadmap?.difficulty_revision;
  difficultyRetry = revision;
  showDifficultyStatus();
  try {
    const rm = await api("/api/roadmap/analyze-difficulty", { method: "POST" });
    if (!stillCurrent()) return;
    renderRoadmap(rm, true);
    const unrated = Object.values(rm.cards).filter(c => !c.difficulty).length;
    toast(`Updated ${rm.difficulty_analyzed} difficulty ratings.${unrated ? ` ${unrated} still unrated.` : ""}`);
  } catch (e) {
    if (stillCurrent()) toast(e.message, true);
  } finally {
    if (difficultyRetry === revision) difficultyRetry = null;
    if (stillCurrent()) showDifficultyStatus();
  }
}

// ---------------------------------------------------------------- study guide
async function openGuide(nodeId) {
  const dlg = $("#guide-dialog"), art = $("#guide");
  art.innerHTML = "<p>Preparing your study guide from your uploads…</p>";
  if (!dlg.open) dlg.showModal();
  try {
    const g = await api(`/api/guide/${encodeURIComponent(nodeId)}`);
    art.innerHTML = guideHTML(g);
  } catch (e) { art.innerHTML = `<p class="notice">${esc(e.message)}</p>`; }
}
function srcHTML(s) { return `<div class="cite"><b>${esc(s.ref)}</b><br>${esc(s.snippet)}</div>`; }
function guideHTML(g) {
  let h = `<h3>${esc(g.name)}</h3>${g.skill ? `<div class="src">Skill: ${esc(g.skill)}</div>` : ""}`;
  const difficulty = state.roadmap?.cards[g.node_id]?.difficulty;
  if (difficulty) {
    const sources = difficulty.sources.map(s => s.url
      ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.ref)}</a></li>`
      : `<li>${esc(s.ref)}</li>`);
    h += `<h4>Difficulty · ${esc(difficulty.label)}</h4><p>${esc(difficulty.reason)}</p><ul>${sources.join("")}</ul>`;
  }
  if (g.status === "ok") {
    h += `<h4>What you need to know</h4><p style="white-space: pre-line">${esc(g.explanation)}</p>`;
    if (g.struggle) h += `<h4>Where you got stuck</h4><p>${esc(g.struggle)}</p>`;
    if (g.example) h += `<h4>Example</h4><p style="white-space: pre-line">${esc(g.example.text)}</p><div class="src">From ${esc(g.example.source.ref)}</div>`;
    h += `<h4>Sources from your uploads</h4>${g.sources.map(srcHTML).join("")}`;
  } else if (g.status === "insufficient") {
    h += `<p class="notice"><b>Not enough in your uploads.</b> ${esc(g.missing)}</p>`;
    h += g.closest_source ? `<h4>Closest available source</h4>${srcHTML(g.closest_source)}` : `<p class="src">No related passage was found in your uploads.</p>`;
  } else {
    h += `<p class="notice">${esc(g.message)}</p>${(g.sources || []).map(srcHTML).join("")}`;
  }
  h += `<div class="external"><h4>Optional free resources (not used for the explanation)</h4>`;
  h += g.resources.length
    ? `<ul>${g.resources.map((r) => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a> — ${esc(r.provider)}${r.timestamp ? ` (from ${esc(r.timestamp)})` : ""}</li>`).join("")}</ul>`
    : `<p class="src">${esc(g.resources_note || "No vetted free resource for this topic yet.")}</p>`;
  return h + `</div>`;
}

// ---------------------------------------------------------------- wiring
async function checkHealth() {
  try {
    const h = await api("/api/health");
    const m = h.model, el = $("#model-status");
    el.textContent = m.available ? `AI: ${m.backend} (${m.model || ""})` : `AI unavailable — ${m.detail || ""}`;
    el.className = "pill " + (m.available ? "ok" : "bad");
  } catch (e) { $("#model-status").textContent = e.message; $("#model-status").className = "pill bad"; }
}
document.addEventListener("click", (ev) => {
  const t = ev.target.closest("[data-miss],[data-unmiss],[data-check],[data-node],[data-topic-quiz]");
  if (!t) return;
  if (t.dataset.miss) return replan("/api/sessions/missed", { date: t.dataset.miss, missed: true }, "Session marked missed; plan updated.");
  if (t.dataset.unmiss) return replan("/api/sessions/missed", { date: t.dataset.unmiss, missed: false }, "Session restored; plan updated.");
  if (t.dataset.topicQuiz) return startCheck(t.dataset.topicQuiz, true, t);
  if (t.dataset.check) return startCheck(t.dataset.check, false, t);
  if (t.dataset.node) return openGuide(t.dataset.node);
});
$("#auth-form").addEventListener("submit", submitAuth);
$("#auth-toggle").addEventListener("click", toggleRegistration);
$("#sign-out").addEventListener("click", signOut);
$("#upload-form").addEventListener("submit", upload);
$("#extract-btn").addEventListener("click", extractTopics);
$("#confirm-btn").addEventListener("click", confirmTopics);
$("#start-quiz-btn").addEventListener("click", startQuiz);
$("#difficulty-btn").addEventListener("click", analyzeDifficulty);
$("#budget-btn").addEventListener("click", () => replan("/api/settings", { exam_date: $("#budget-exam").value, daily_minutes: Number($("#budget-minutes").value) }, "Plan updated for your new time budget."));

checkHealth(); loadStudent();
