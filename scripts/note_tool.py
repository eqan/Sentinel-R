#!/usr/bin/env python3
"""Create or import exercise notes, render PDFs, and rebuild the guide index."""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import quote


ROOT = Path(__file__).resolve().parents[1]
NOTES_DIR = ROOT / "notes"
INDEX_PATH = ROOT / "docs" / "data" / "notes-index.json"
CHAPTER_DATA = ROOT / "docs" / "data" / "chapters"
COMMENT_METADATA = re.compile(r"\A<!-- note-meta\s*\n(.*?)\n-->\s*(?:\n|$)", re.DOTALL)
LEGACY_FRONTMATTER = re.compile(r"\A---\s*\n(.*?)\n---\s*(?:\n|$)", re.DOTALL)
REQUIRED = ("id", "title", "owner", "exerciseId", "chapter", "pass", "kind", "created")
MERMAID_BLOCK = re.compile(r"```mermaid\s*\n(.*?)\n```", re.DOTALL | re.IGNORECASE)
PDF_PAGE_BREAK = re.compile(r"<!--\s*pdf:pagebreak\s*-->", re.IGNORECASE)
KIND_LABELS = {
    "first-pass": "First pass",
    "second-pass": "Second pass",
    "concept-guide": "Concepts & math",
    "sketch-review": "Sketch feedback",
    "reference": "Reference",
}
PASS_ORDER = {"reference": 0, "first-pass": 1, "review": 2, "second-pass": 3}


def created_timestamp(value: str) -> float:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.timestamp()


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "note"


def guide_exercise_ids() -> set[str]:
    exercise_ids: set[str] = set()

    def collect(value: object) -> None:
        if isinstance(value, dict):
            for key, child in value.items():
                if key in {"exerciseId", "firstPassExerciseId"} and isinstance(child, str):
                    exercise_ids.add(child)
                collect(child)
        elif isinstance(value, list):
            for child in value:
                collect(child)

    for path in sorted(CHAPTER_DATA.glob("*.json")):
        collect(json.loads(path.read_text(encoding="utf-8")))
    return exercise_ids


def validate_exercise_id(exercise_id: str) -> None:
    if exercise_id not in guide_exercise_ids():
        raise ValueError(
            f"unknown exercise ID '{exercise_id}'; choose an exerciseId or firstPassExerciseId "
            "from docs/data/chapters/*.json"
        )


def note_metadata(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    match = COMMENT_METADATA.match(text) or LEGACY_FRONTMATTER.match(text)
    if not match:
        raise ValueError(f"{path.relative_to(ROOT)} has no note metadata block")
    data = json.loads(match.group(1))
    missing = [key for key in REQUIRED if not data.get(key)]
    if missing:
        raise ValueError(f"{path.relative_to(ROOT)} is missing metadata: {', '.join(missing)}")
    if data["kind"] not in KIND_LABELS:
        raise ValueError(
            f"{path.relative_to(ROOT)} has unsupported kind '{data['kind']}'; "
            f"choose one of: {', '.join(KIND_LABELS)}"
        )
    return data


def markdown_body(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    match = COMMENT_METADATA.match(text) or LEGACY_FRONTMATTER.match(text)
    return text[match.end():].lstrip() if match else text


def find_executable(name: str, fallbacks: tuple[str, ...] = ()) -> str:
    executable = shutil.which(name)
    if executable:
        return executable
    for candidate in fallbacks:
        if Path(candidate).is_file():
            return candidate
    raise FileNotFoundError(f"Required program '{name}' was not found in PATH")


def render_note_pdf(args: argparse.Namespace) -> Path:
    note_path = Path(args.note).expanduser().resolve()
    try:
        note_path.relative_to(NOTES_DIR.resolve())
    except ValueError as error:
        raise ValueError("PDF export only accepts Markdown notes inside the notes/ directory") from error
    if note_path.suffix.lower() != ".md" or not note_path.is_file():
        raise ValueError(f"Markdown note not found: {note_path}")

    metadata = note_metadata(note_path)
    cmark = find_executable("cmark-gfm")
    chromium = find_executable(
        "chromium", ("/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome")
    )
    body = markdown_body(note_path)
    body = PDF_PAGE_BREAK.sub('<div class="pdf-page-break"></div>', body)
    diagrams: list[str] = []

    def mark_diagram(match: re.Match[str]) -> str:
        diagrams.append(match.group(1))
        return f"\n\nSENTINEL_MERMAID_DIAGRAM_{len(diagrams) - 1}\n\n"

    body = MERMAID_BLOCK.sub(mark_diagram, body)
    converted = subprocess.run(
        [cmark, "--to", "html", "--unsafe", "--extension", "table", "--extension", "strikethrough"],
        input=body,
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    ).stdout
    for index, diagram in enumerate(diagrams):
        token = f"<p>SENTINEL_MERMAID_DIAGRAM_{index}</p>"
        replacement = f'<pre class="mermaid">{html.escape(diagram)}</pre>'
        if token not in converted:
            raise ValueError(f"Could not place Mermaid diagram {index + 1} in rendered note")
        converted = converted.replace(token, replacement, 1)

    title = html.escape(str(metadata["title"]))
    kind = html.escape(KIND_LABELS[metadata["kind"]])
    document = f'''<!doctype html>
<html><head><meta charset="utf-8"><title>{title}</title>
<style>
@page {{ size:A4; margin:13mm 16mm 15mm; @bottom-right {{ content:counter(page); color:#666; font:8.5pt sans-serif; }} }}
* {{ box-sizing:border-box; }}
body {{ color:#20252b; font-family:Arial,"DejaVu Sans",sans-serif; font-size:9.7pt; line-height:1.36; }}
h1 {{ font-size:21pt; line-height:1.12; margin:0 0 8pt; }}
h2 {{ font-size:14pt; margin:15pt 0 5pt; color:#263b32; break-after:avoid; }}
h3 {{ font-size:11pt; margin:10pt 0 3pt; color:#263b32; break-after:avoid; }}
p {{ margin:4pt 0 6pt; }}
ul,ol {{ padding-left:20pt; margin:4pt 0 7pt; }}
li {{ margin:2pt 0; }}
blockquote {{ border-left:3px solid #9bae75; margin:8pt 0; padding:3pt 9pt; color:#4e5b54; }}
code {{ font-family:"DejaVu Sans Mono",monospace; font-size:8.4pt; overflow-wrap:anywhere; }}
pre:not(.mermaid) {{ white-space:pre-wrap; overflow-wrap:anywhere; background:#f3f4f2; border:1px solid #ddd; padding:7pt; font-size:8pt; }}
a {{ color:#155b48; overflow-wrap:anywhere; }}
hr {{ border:0; border-top:1px solid #ccd2cc; margin:12pt 0; }}
.mermaid {{ text-align:center; margin:7pt 0; break-inside:avoid; }}
.mermaid svg {{ max-width:100%; height:auto; }}
.mermaid .label,.mermaid foreignObject {{ font-family:Arial,"DejaVu Sans",sans-serif; }}
.pdf-page-break {{ break-before:page; page-break-before:always; height:0; }}
.note-kicker {{ margin:0 0 4pt; color:#65716b; font:700 8pt "DejaVu Sans Mono",monospace; letter-spacing:.06em; text-transform:uppercase; }}
</style>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
<script>window.addEventListener('load',async()=>{{try{{mermaid.initialize({{startOnLoad:false,theme:'neutral',flowchart:{{htmlLabels:true,curve:'linear',useMaxWidth:true,nodeSpacing:24,rankSpacing:28}}}});await mermaid.run({{querySelector:'.mermaid'}});document.body.dataset.mermaid='ready'}}catch(e){{document.body.dataset.mermaid='failed';document.body.dataset.mermaidError=String(e)}}}});</script>
</head><body><div class="note-kicker">{kind}</div>{converted}</body></html>'''

    destination = Path(args.output).expanduser().resolve() if args.output else note_path.with_suffix(".pdf")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="sentinel-note-pdf-") as temp_name:
        temp_dir = Path(temp_name)
        html_path = temp_dir / "note.html"
        check_pdf = temp_dir / "check.pdf"
        html_path.write_text(document, encoding="utf-8")
        url = "file://" + quote(str(html_path))
        common = [
            chromium, "--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
            "--allow-file-access-from-files", "--virtual-time-budget=15000", "--no-pdf-header-footer",
        ]
        dom = subprocess.run(
            [*common, "--dump-dom", url], check=True, capture_output=True, text=True, encoding="utf-8", timeout=90
        ).stdout
        if diagrams and 'data-mermaid="ready"' not in dom:
            raise RuntimeError("Mermaid did not render. Check the network connection and Mermaid CDN access, then retry.")
        subprocess.run(
            [*common, f"--print-to-pdf={check_pdf}", url],
            check=True,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=90,
        )
        if not check_pdf.is_file() or check_pdf.stat().st_size < 1000:
            raise RuntimeError("Chromium did not produce a valid PDF")
        with tempfile.NamedTemporaryFile(
            prefix=f".{destination.stem}-", suffix=".pdf", dir=destination.parent, delete=False
        ) as staged_file:
            staged_path = Path(staged_file.name)
        try:
            shutil.copyfile(check_pdf, staged_path)
            os.replace(staged_path, destination)
        finally:
            staged_path.unlink(missing_ok=True)

    rebuild_index()
    return destination


def rebuild_index() -> int:
    notes = []
    errors = []
    exercise_ids = guide_exercise_ids()
    for path in sorted(NOTES_DIR.glob("*.md")):
        try:
            metadata = note_metadata(path)
        except (OSError, ValueError, json.JSONDecodeError) as error:
            errors.append(str(error))
            continue
        if metadata["exerciseId"] not in exercise_ids:
            errors.append(f"{path.relative_to(ROOT)} references unknown exercise ID '{metadata['exerciseId']}'")
            continue
        entry = {
            "id": metadata["id"],
            "title": metadata["title"],
            "owner": metadata["owner"].lower(),
            "exerciseId": metadata["exerciseId"],
            "chapter": str(metadata["chapter"]).zfill(2),
            "pass": metadata["pass"],
            "kind": KIND_LABELS[metadata["kind"]],
            "created": metadata["created"],
            "path": path.relative_to(ROOT).as_posix(),
        }
        if metadata.get("createdAt"):
            entry["createdAt"] = metadata["createdAt"]
        pdf_path = path.with_suffix(".pdf")
        if pdf_path.exists():
            entry["pdf"] = pdf_path.relative_to(ROOT).as_posix()
        notes.append(entry)

    if errors:
        raise ValueError("Cannot build note index:\n- " + "\n- ".join(errors))
    notes.sort(key=lambda item: (
        item["chapter"],
        item["exerciseId"],
        -created_timestamp(item.get("createdAt", item["created"])),
        -PASS_ORDER.get(item["pass"], 0),
        item["title"].casefold(),
    ))
    INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)
    INDEX_PATH.write_text(json.dumps({"version": 1, "notes": notes}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return len(notes)


def add_note(args: argparse.Namespace) -> Path:
    chapter = str(args.chapter).zfill(2)
    if not re.fullmatch(r"\d{2}", chapter):
        raise ValueError("chapter must be a two-digit chapter number, such as 01")
    validate_exercise_id(args.exercise)
    slug = slugify(args.slug or args.title)
    note_id = f"ch{chapter}-{slug}"
    path = NOTES_DIR / f"{note_id}.md"
    if path.exists():
        raise FileExistsError(f"Refusing to overwrite existing note: {path.relative_to(ROOT)}")
    metadata = {
        "id": note_id,
        "title": args.title,
        "owner": args.owner.lower(),
        "exerciseId": args.exercise,
        "chapter": chapter,
        "pass": args.pass_name,
        "kind": args.kind,
        "created": date.today().isoformat(),
        "createdAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    template = (
        "<!-- note-meta\n" + json.dumps(metadata, ensure_ascii=False, indent=2) + "\n-->\n\n"
        f"# {args.title}\n\n"
        f"**Exercise ID:** `{args.exercise}`  \n"
        f"**Note type:** {KIND_LABELS[args.kind]}  \n"
        f"**Exercise pass:** {args.pass_name}\n\n"
        "## My notes\n\n"
        "Add observations, diagrams, calculations, uncertainties, and questions here.\n\n"
        "## Revisit after studying\n\n"
        "Record what changed in your model and what remains unresolved.\n"
    )
    NOTES_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(template, encoding="utf-8")
    rebuild_index()
    return path


def import_note(args: argparse.Namespace) -> tuple[Path, Path | None]:
    chapter = str(args.chapter).zfill(2)
    if not re.fullmatch(r"\d{2}", chapter):
        raise ValueError("chapter must be a two-digit chapter number, such as 01")
    if not args.title.strip():
        raise ValueError("title cannot be empty")
    validate_exercise_id(args.exercise)

    if args.source == "-":
        source = sys.stdin.read()
    else:
        source_path = Path(args.source).expanduser().resolve()
        source = source_path.read_text(encoding="utf-8")
    match = COMMENT_METADATA.match(source) or LEGACY_FRONTMATTER.match(source)
    body = source[match.end():].strip() if match else source.strip()
    if not body:
        raise ValueError("note content is empty")

    first_heading = re.match(r"\A#\s+(.+?)\s*\n+", body)
    if first_heading:
        heading = first_heading.group(1).strip()
        normalized_heading = re.sub(r"\s+", " ", heading).casefold()
        normalized_title = re.sub(r"\s+", " ", args.title.strip()).casefold()
        if normalized_heading == normalized_title:
            body = body[first_heading.end():].lstrip()
        else:
            body = "## " + heading + "\n\n" + body[first_heading.end():].lstrip()

    slug = slugify(args.slug or args.title)
    note_id = f"ch{chapter}-{slug}"
    path = NOTES_DIR / f"{note_id}.md"
    if path.exists():
        raise FileExistsError(f"Refusing to overwrite existing note: {path.relative_to(ROOT)}")
    metadata = {
        "id": note_id,
        "title": args.title.strip(),
        "kind": args.kind,
        "owner": args.owner.lower(),
        "exerciseId": args.exercise,
        "chapter": chapter,
        "pass": args.pass_name,
        "created": date.today().isoformat(),
        "createdAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    document = (
        "<!-- note-meta\n" + json.dumps(metadata, ensure_ascii=False, indent=2) + "\n-->\n\n"
        f"# {metadata['title']}\n\n"
        f"**Note type:** {KIND_LABELS[args.kind]}  \n"
        f"**Exercise pass:** {args.pass_name}\n\n"
        + body.rstrip() + "\n"
    )
    NOTES_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(document, encoding="utf-8")
    rebuild_index()
    if args.no_pdf:
        return path, None
    pdf_path = render_note_pdf(argparse.Namespace(note=str(path), output=None))
    return path, pdf_path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    add = subparsers.add_parser("add", help="create a note and link it to an exercise")
    add.add_argument("--chapter", required=True, help="chapter number, e.g. 01")
    add.add_argument("--exercise", required=True, help="stable exercise ID from the guide")
    add.add_argument("--title", required=True)
    add.add_argument("--owner", default="eqan", help="note author's GitHub username recorded in its public metadata")
    add.add_argument("--pass", dest="pass_name", choices=("first-pass", "second-pass", "review", "reference"), default="review")
    add.add_argument("--kind", choices=KIND_LABELS, required=True, help="consistent note category displayed by the guide")
    add.add_argument("--slug", help="optional filename slug")
    importer = subparsers.add_parser("import", help="standardize pasted or AI-prepared Markdown, then index and render it")
    importer.add_argument("--source", required=True, help="Markdown file to import, or '-' to read pasted Markdown from stdin")
    importer.add_argument("--chapter", required=True, help="chapter number, e.g. 01")
    importer.add_argument("--exercise", required=True, help="stable exercise ID from the guide")
    importer.add_argument("--title", required=True)
    importer.add_argument("--owner", default="eqan", help="note author's GitHub username recorded in its public metadata")
    importer.add_argument("--pass", dest="pass_name", choices=("first-pass", "second-pass", "review", "reference"), default="review")
    importer.add_argument("--kind", choices=KIND_LABELS, required=True, help="consistent note category displayed by the guide")
    importer.add_argument("--slug", help="optional filename slug")
    importer.add_argument("--no-pdf", action="store_true", help="write and index the Markdown note without rendering a PDF")
    subparsers.add_parser("index", help="validate notes and rebuild docs/data/notes-index.json")
    pdf = subparsers.add_parser("pdf", help="render a note to a readable PDF with Chromium and Mermaid")
    pdf.add_argument("note", help="Markdown note path inside notes/")
    pdf.add_argument("--output", help="PDF output path (defaults to the note's sibling .pdf)")
    args = parser.parse_args()
    try:
        if args.command == "add":
            path = add_note(args)
            print(f"Created {path.relative_to(ROOT)} and linked it to {args.exercise}.")
        elif args.command == "import":
            path, pdf_path = import_note(args)
            print(f"Imported {path.relative_to(ROOT)} and linked it to {args.exercise}.")
            if pdf_path:
                print(f"Rendered {pdf_path.relative_to(ROOT)} and updated the note index.")
            else:
                print("Updated the note index; PDF rendering was skipped.")
        elif args.command == "pdf":
            path = render_note_pdf(args)
            print(f"Rendered {path.relative_to(ROOT) if path.is_relative_to(ROOT) else path} and updated the note index.")
        else:
            count = rebuild_index()
            print(f"Indexed {count} exercise-linked notes in {INDEX_PATH.relative_to(ROOT)}.")
    except (OSError, ValueError, FileExistsError, RuntimeError, subprocess.SubprocessError, json.JSONDecodeError) as error:
        print(f"note_tool: {error}", file=sys.stderr)
        details = getattr(error, "stderr", None)
        if details:
            print(str(details).strip(), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
