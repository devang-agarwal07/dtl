"""Text extraction for PDF / PPTX / TXT with page, slide, or line references."""
from __future__ import annotations

import io
import re
import zipfile
from dataclasses import dataclass

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
ALLOWED = {".pdf": "pdf", ".pptx": "pptx", ".txt": "txt"}
TXT_CHUNK_LINES = 12


class UploadError(Exception):
    """A user-facing problem with an uploaded file."""

    def __init__(self, message: str, status: int = 422):
        super().__init__(message)
        self.message = message
        self.status = status


@dataclass
class Passage:
    loc_type: str  # page | slide | lines
    loc_start: int
    loc_end: int
    text: str

    @property
    def words(self) -> int:
        return len(self.text.split())


_CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def clean(text: str) -> str:
    text = _CTRL.sub(" ", text.replace("\r\n", "\n").replace("\r", "\n"))
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")]
    out: list[str] = []
    for ln in lines:
        if ln or (out and out[-1]):
            out.append(ln)
    return "\n".join(out).strip()


def detect_kind(filename: str, data: bytes) -> str:
    name = filename.lower()
    ext = name[name.rfind("."):] if "." in name else ""
    if ext not in ALLOWED:
        raise UploadError(
            f"'{filename}': unsupported file type '{ext or 'none'}'. Upload a text-based PDF, PPTX, or TXT file.",
            415,
        )
    if len(data) == 0:
        raise UploadError(f"'{filename}' is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise UploadError(
            f"'{filename}' is {len(data) / 1_048_576:.1f} MB; the limit is {MAX_UPLOAD_BYTES // 1_048_576} MB.", 413
        )
    kind = ALLOWED[ext]
    if kind == "pdf" and not data[:1024].lstrip().startswith(b"%PDF"):
        raise UploadError(f"'{filename}' does not look like a PDF (missing %PDF header). It may be corrupted or renamed.")
    if kind == "pptx" and not data.startswith(b"PK"):
        raise UploadError(f"'{filename}' does not look like a PPTX file. Old .ppt files are not supported; save as .pptx.")
    return kind


def _pdf(filename: str, data: bytes) -> list[Passage]:
    from pypdf import PdfReader
    from pypdf.errors import PdfReadError

    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception as exc:  # noqa: BLE001
                raise UploadError(f"'{filename}' is password-protected; upload an unlocked copy.") from exc
        pages = list(reader.pages)
    except UploadError:
        raise
    except (PdfReadError, Exception) as exc:  # noqa: BLE001
        raise UploadError(f"'{filename}' could not be read as a PDF ({type(exc).__name__}). It may be corrupted.") from exc
    out = []
    for i, page in enumerate(pages, start=1):
        try:
            text = clean(page.extract_text() or "")
        except Exception:  # noqa: BLE001
            text = ""
        if text:
            out.append(Passage("page", i, i, text))
    if not out:
        raise UploadError(
            f"'{filename}' has no extractable text. It may be a scanned/image-only PDF; upload a text-based version."
        )
    return out


def _pptx(filename: str, data: bytes) -> list[Passage]:
    from pptx import Presentation

    try:
        prs = Presentation(io.BytesIO(data))
    except (zipfile.BadZipFile, KeyError, ValueError, Exception) as exc:  # noqa: BLE001
        raise UploadError(f"'{filename}' could not be opened as a PowerPoint file ({type(exc).__name__}).") from exc
    out = []
    for i, slide in enumerate(prs.slides, start=1):
        parts: list[str] = []
        title_shape = slide.shapes.title
        if title_shape is not None and title_shape.has_text_frame and title_shape.text_frame.text.strip():
            parts.append(title_shape.text_frame.text.strip())
        for shape in slide.shapes:
            if title_shape is not None and shape.shape_id == title_shape.shape_id:
                continue
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    t = "".join(r.text for r in para.runs).strip()
                    if t:
                        parts.append(t)
            if getattr(shape, "has_table", False) and shape.has_table:
                for row in shape.table.rows:
                    parts.append(" | ".join(c.text.strip() for c in row.cells))
        if slide.has_notes_slide:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                parts.append(notes)
        text = clean("\n".join(parts))
        if text:
            out.append(Passage("slide", i, i, text))
    if not out:
        raise UploadError(f"'{filename}' has no readable text on any slide (images only?).")
    return out


def _txt(filename: str, data: bytes) -> list[Passage]:
    raw = data[3:] if data.startswith(b"\xef\xbb\xbf") else data
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise UploadError(f"'{filename}' is not valid UTF-8 text. Re-save it as UTF-8.") from exc
    if "\x00" in text:
        raise UploadError(f"'{filename}' looks like a binary file, not plain text.")
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[Passage] = []
    # Chunk on blank lines / headings, capped at TXT_CHUNK_LINES, keeping 1-based line numbers.
    start = None
    buf: list[str] = []

    def flush(end_line: int) -> None:
        nonlocal start, buf
        body = clean("\n".join(buf))
        if body and start is not None:
            out.append(Passage("lines", start, end_line, body))
        start, buf = None, []

    for n, line in enumerate(lines, start=1):
        is_heading = line.lstrip().startswith("#")
        if not line.strip():
            if buf:
                flush(n - 1)
            continue
        if is_heading and buf:
            flush(n - 1)
        if start is None:
            start = n
        buf.append(line)
        if len(buf) >= TXT_CHUNK_LINES:
            flush(n)
    if buf:
        flush(len(lines))
    if not out:
        raise UploadError(f"'{filename}' contains no text.")
    return out


def extract(filename: str, data: bytes) -> tuple[str, list[Passage]]:
    kind = detect_kind(filename, data)
    parser = {"pdf": _pdf, "pptx": _pptx, "txt": _txt}[kind]
    return kind, parser(filename, data)


def format_ref(filename: str, loc_type: str, start: int, end: int) -> str:
    if loc_type == "lines":
        return f"{filename}, lines {start}–{end}" if end != start else f"{filename}, line {start}"
    return f"{filename}, {loc_type} {start}"
