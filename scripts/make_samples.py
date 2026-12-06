"""Generate the sample study materials in samples/. Run: python scripts/make_samples.py"""
from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.util import Pt
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

OUT = Path(__file__).resolve().parent.parent / "samples"

SLIDES = [
    ("Queues — FIFO basics", [
        "A queue is a First-In-First-Out (FIFO) collection.",
        "Enqueue adds an item at the rear of the queue.",
        "Dequeue removes the item at the front of the queue.",
        "After enqueuing 3, 5 and 8 and then one dequeue, the front item is 5.",
        "Peek returns the front item without removing it.",
    ]),
    ("Queues — Array implementation", [
        "A simple array queue stores items in an array of fixed capacity.",
        "Two indices track the queue: front points to the first item and rear to the last item.",
        "In a linear array queue of capacity 5, rear stops at index 4.",
        "Dequeue moves front forward, so cells before front become wasted space.",
        "This wasted space is why a linear queue can report that it has no room while cells are still free.",
    ]),
    ("Modular Arithmetic — Modulo operator", [
        "The modulo operator gives the remainder after integer division.",
        "In Python and C the modulo operator is written with the percent sign.",
        "Example: 7 mod 5 = 2 because 7 = 1 × 5 + 2.",
        "Likewise 10 mod 5 = 0 because 5 divides 10 exactly.",
        "Another case: 13 mod 4 = 1.",
        "For any positive n, the result of x mod n is always between 0 and n minus 1.",
    ]),
    ("Circular Queues — Wraparound", [
        "A circular queue reuses freed cells by letting the rear index wrap around to the start of the array.",
        "The next rear index is computed as rear = (rear + 1) mod capacity, using the modulo operator.",
        "With capacity 5, if rear is at index 4, the next enqueue places the item at index 0.",
        "With capacity 8 and rear at index 7, the next rear index is 0.",
        "With capacity 6 and front at index 5, one dequeue moves front to index 0.",
        "Front wraps the same way: front = (front + 1) mod capacity.",
    ]),
    ("Circular Queues — Full and empty conditions", [
        "A circular queue is empty when its count of items is 0.",
        "Keeping a count of items is the simplest way to tell full from empty after wraparound.",
        "With capacity 5, the queue is full when the count reaches 5.",
        "Without a count, the queue is full when (rear + 1) mod capacity equals front, leaving 1 cell unused.",
    ]),
]


def make_pptx(path: Path) -> None:
    prs = Presentation()
    for title, bullets in SLIDES:
        s = prs.slides.add_slide(prs.slide_layouts[1])
        s.shapes.title.text = title
        body = s.placeholders[1].text_frame
        body.text = bullets[0]
        for b in bullets[1:]:
            body.add_paragraph().text = b
        for p in body.paragraphs:
            for r in p.runs:
                r.font.size = Pt(18)
    prs.save(path)


def make_pdf(path: Path, slides=SLIDES) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    for title, bullets in slides:
        y = 800
        c.setFont("Helvetica-Bold", 16)
        c.drawString(60, y, title.replace("—", "-"))
        c.setFont("Helvetica", 11)
        for b in bullets:
            y -= 24
            c.drawString(60, y, b.replace("×", "x"))
        c.showPage()
    c.save()


def make_blank_pdf(path: Path) -> None:
    """Image-only style PDF: pages with drawings but no text layer (simulates a scan)."""
    c = canvas.Canvas(str(path), pagesize=A4)
    c.rect(100, 400, 300, 200, fill=1)
    c.showPage()
    c.save()


def make_txt(path: Path) -> None:
    lines = []
    for title, bullets in SLIDES[2:4]:
        lines.append(f"# {title}")
        lines.extend(bullets)
        lines.append("")
    path.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    make_pptx(OUT / "queues_wraparound_modulo.pptx")
    make_pdf(OUT / "queues_wraparound_modulo.pdf")
    make_txt(OUT / "modulo_and_wraparound_notes.txt")
    make_blank_pdf(OUT / "scanned_unreadable.pdf")
    (OUT / "corrupted.pdf").write_bytes(b"%PDF-1.4\n%garbage that is not a real pdf body\n")
    print("wrote", sorted(p.name for p in OUT.iterdir()))
