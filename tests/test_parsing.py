import io

import pytest
from pptx import Presentation

from tasklens.parsing import MAX_UPLOAD_BYTES, UploadError, extract, format_ref

from .conftest import SAMPLES


def test_pptx_slides_keep_slide_numbers_and_no_duplicate_title():
    kind, ps = extract("q.pptx", (SAMPLES / "queues_wraparound_modulo.pptx").read_bytes())
    assert kind == "pptx"
    assert [p.loc_start for p in ps] == [1, 2, 3, 4, 5]
    assert ps[3].text.startswith("Circular Queues — Wraparound\n")
    assert ps[3].text.count("Circular Queues — Wraparound") == 1
    assert "rear = (rear + 1) mod capacity" in ps[3].text


def test_pdf_pages_keep_page_numbers():
    kind, ps = extract("q.pdf", (SAMPLES / "queues_wraparound_modulo.pdf").read_bytes())
    assert kind == "pdf"
    assert [p.loc_type for p in ps] == ["page"] * 5
    assert "Modulo operator" in ps[2].text and ps[2].loc_start == 3


def test_txt_line_ranges():
    data = (SAMPLES / "modulo_and_wraparound_notes.txt").read_bytes()
    kind, ps = extract("notes.txt", data)
    lines = data.decode().split("\n")
    assert kind == "txt" and len(ps) == 2
    for p in ps:
        assert lines[p.loc_start - 1].startswith("#")
        assert p.text.split("\n")[-1] == lines[p.loc_end - 1].strip()
    assert format_ref("notes.txt", "lines", ps[1].loc_start, ps[1].loc_end) == f"notes.txt, lines {ps[1].loc_start}–{ps[1].loc_end}"


@pytest.mark.parametrize("name,data,needle", [
    ("scan.pdf", (SAMPLES / "scanned_unreadable.pdf").read_bytes(), "no extractable text"),
    ("bad.pdf", (SAMPLES / "corrupted.pdf").read_bytes(), "could not be read as a PDF"),
    ("fake.pdf", b"hello there", "does not look like a PDF"),
    ("fake.pptx", b"not a zip", "does not look like a PPTX"),
    ("zip.pptx", b"PK\x03\x04garbage", "could not be opened as a PowerPoint"),
    ("latin.txt", "café".encode("latin-1"), "not valid UTF-8"),
    ("empty.txt", b"", "is empty"),
    ("blank.txt", b"\n\n   \n", "contains no text"),
    ("notes.docx", b"PK..", "unsupported file type"),
    ("noext", b"abc", "unsupported file type"),
])
def test_unreadable_files_have_clear_messages(name, data, needle):
    with pytest.raises(UploadError) as e:
        extract(name, data)
    assert needle in e.value.message and name in e.value.message


def test_size_limit():
    with pytest.raises(UploadError) as e:
        extract("big.txt", b"a" * (MAX_UPLOAD_BYTES + 1))
    assert e.value.status == 413


def test_image_only_pptx_rejected():
    prs = Presentation()
    prs.slides.add_slide(prs.slide_layouts[6])
    buf = io.BytesIO()
    prs.save(buf)
    with pytest.raises(UploadError, match="no readable text"):
        extract("pics.pptx", buf.getvalue())


def test_upload_endpoint_reports_errors_and_keeps_good_files(h):
    s = h.student()
    assert s.upload().status_code == 200
    bad = s.upload("scanned_unreadable.pdf")
    assert bad.status_code == 422 and "scanned" in bad.json()["error"]
    wrong = s.upload(data=b"x", filename="slides.ppt")
    assert wrong.status_code == 415
    mats = s.get("/api/materials").json()
    assert [m["filename"] for m in mats] == ["queues_wraparound_modulo.pptx"]
    again = s.upload()
    assert again.json()["unchanged"] is True
