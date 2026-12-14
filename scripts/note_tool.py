#!/usr/bin/env python3
"""Create exercise-linked Markdown notes and rebuild the guide's note index."""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
NOTES_DIR = ROOT / "notes"
INDEX_PATH = ROOT / "docs" / "data" / "notes-index.json"
FRONTMATTER = re.compile(r"\A---\s*\n(.*?)\n---\s*(?:\n|$)", re.DOTALL)
REQUIRED = ("id", "title", "owner", "exerciseId", "chapter", "pass", "created")


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "note"


def note_metadata(path: Path) -> dict:
    match = FRONTMATTER.match(path.read_text(encoding="utf-8"))
    if not match:
        raise ValueError(f"{path.relative_to(ROOT)} has no JSON front matter")
    data = json.loads(match.group(1))
    missing = [key for key in REQUIRED if not data.get(key)]
    if missing:
        raise ValueError(f"{path.relative_to(ROOT)} is missing metadata: {', '.join(missing)}")
    return data


def rebuild_index() -> int:
    notes = []
    errors = []
    for path in sorted(NOTES_DIR.glob("*.md")):
        try:
            metadata = note_metadata(path)
        except (OSError, ValueError, json.JSONDecodeError) as error:
            errors.append(str(error))
            continue
        entry = {
            "id": metadata["id"],
            "title": metadata["title"],
            "owner": metadata["owner"].lower(),
            "exerciseId": metadata["exerciseId"],
            "chapter": str(metadata["chapter"]).zfill(2),
            "pass": metadata["pass"],
            "created": metadata["created"],
            "path": path.relative_to(ROOT).as_posix(),
        }
        pdf_path = path.with_suffix(".pdf")
        if pdf_path.exists():
            entry["pdf"] = pdf_path.relative_to(ROOT).as_posix()
        notes.append(entry)

    if errors:
        raise ValueError("Cannot build note index:\n- " + "\n- ".join(errors))
    notes.sort(key=lambda item: (item["chapter"], item["exerciseId"], item["created"], item["title"]))
    INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)
    INDEX_PATH.write_text(json.dumps({"version": 1, "notes": notes}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return len(notes)


def add_note(args: argparse.Namespace) -> Path:
    chapter = str(args.chapter).zfill(2)
    if not re.fullmatch(r"\d{2}", chapter):
        raise ValueError("chapter must be a two-digit chapter number, such as 01")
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
        "created": date.today().isoformat(),
    }
    template = (
        "---\n" + json.dumps(metadata, ensure_ascii=False, indent=2) + "\n---\n\n"
        f"# {args.title}\n\n"
        f"**Exercise ID:** `{args.exercise}`  \n"
        f"**Pass:** {args.pass_name}\n\n"
        "## My notes\n\n"
        "Add observations, diagrams, calculations, uncertainties, and questions here.\n\n"
        "## Revisit after studying\n\n"
        "Record what changed in your model and what remains unresolved.\n"
    )
    NOTES_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(template, encoding="utf-8")
    rebuild_index()
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    add = subparsers.add_parser("add", help="create a note and link it to an exercise")
    add.add_argument("--chapter", required=True, help="chapter number, e.g. 01")
    add.add_argument("--exercise", required=True, help="stable exercise ID from the guide")
    add.add_argument("--title", required=True)
    add.add_argument("--owner", default="eqan", help="GitHub username allowed to see this note in the guide")
    add.add_argument("--pass", dest="pass_name", choices=("first-pass", "second-pass", "review", "reference"), default="review")
    add.add_argument("--slug", help="optional filename slug")
    subparsers.add_parser("index", help="validate notes and rebuild docs/data/notes-index.json")
    args = parser.parse_args()
    try:
        if args.command == "add":
            path = add_note(args)
            print(f"Created {path.relative_to(ROOT)} and linked it to {args.exercise}.")
        else:
            count = rebuild_index()
            print(f"Indexed {count} exercise-linked notes in {INDEX_PATH.relative_to(ROOT)}.")
    except (OSError, ValueError, FileExistsError, json.JSONDecodeError) as error:
        print(f"note_tool: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
