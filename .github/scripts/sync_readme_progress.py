#!/usr/bin/env python3
"""Sync public README chapter and milestone progress from the owner's guide row."""

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[2]
README_PATH = ROOT / "README.md"
GUIDE_PATH = ROOT / "docs" / "data" / "guide.json"
SYNC_CONFIG_PATH = ROOT / "docs" / "sync-config.js"
START_MARKER = "<!-- README_PROGRESS_START -->"
END_MARKER = "<!-- README_PROGRESS_END -->"
PAGE_SIZE = 100

MILESTONES = [
    ("ROS 2 workflow and interfaces", ["chapters/01-ros2.json"]),
    ("Robot description and first simulation", ["chapters/02-robot-model.json", "chapters/03-frames.json"]),
    ("Differential drive and simulated hardware", ["chapters/04-drive.json"]),
    ("Sensors, odometry and state estimation", ["chapters/05-sensors.json"]),
    ("Mapping, localization and Nav2", ["chapters/06-navigation.json"]),
    ("RGB-D target localization", ["chapters/07-camera.json"]),
    ("Active inspection mission", ["chapters/08-active-inspection.json"]),
    ("Evaluation and project handoff", ["chapters/09-evaluation.json"]),
]


def request_json(url, api_key):
    request = Request(
        url,
        headers={
            "apikey": api_key,
            "Accept": "application/json",
        },
    )
    try:
        with urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raise RuntimeError(f"Supabase request failed with HTTP {error.code}.") from None
    except URLError as error:
        raise RuntimeError(f"Could not reach Supabase: {error.reason}") from None
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise RuntimeError("Supabase returned an invalid JSON response.") from error


def github_names(user):
    app_metadata = user.get("app_metadata") or {}
    identities = user.get("identities") or []
    github_identities = [
        identity for identity in identities if identity.get("provider") == "github"
    ]
    providers = set(app_metadata.get("providers") or [])
    if app_metadata.get("provider") != "github" and "github" not in providers and not github_identities:
        return set()

    names = set()
    metadata_sources = [user.get("user_metadata") or {}]
    metadata_sources.extend(identity.get("identity_data") or {} for identity in github_identities)
    for source in metadata_sources:
        for field in ("user_name", "preferred_username", "login", "username"):
            value = source.get(field)
            if isinstance(value, str) and value.strip():
                names.add(value.strip().casefold())
    return names


def find_github_user(supabase_url, api_key, github_login):
    matches = []
    page = 1
    while True:
        query = urlencode({"page": page, "per_page": PAGE_SIZE})
        payload = request_json(
            f"{supabase_url}/auth/v1/admin/users?{query}", api_key
        )
        users = payload.get("users", []) if isinstance(payload, dict) else payload
        if not isinstance(users, list):
            raise RuntimeError("Supabase Admin API returned an unexpected user list.")
        matches.extend(
            user
            for user in users
            if github_login.casefold() in github_names(user)
        )
        if len(users) < PAGE_SIZE:
            break
        page += 1

    if not matches:
        raise RuntimeError(
            f"No Supabase account linked to GitHub login @{github_login} was found. "
            "Sign in to the field guide with that GitHub account, then try again."
        )
    if len(matches) > 1:
        raise RuntimeError(
            f"More than one Supabase account matched @{github_login}; refusing to publish ambiguous progress."
        )
    return matches[0]


def fetch_progress(supabase_url, api_key, user_id):
    query = urlencode({"select": "checks,updated_at", "user_id": f"eq.{user_id}"})
    payload = request_json(
        f"{supabase_url}/rest/v1/field_guide_progress?{query}", api_key
    )
    if not isinstance(payload, list):
        raise RuntimeError("Supabase returned an unexpected progress record.")
    if not payload:
        raise RuntimeError(
            "No saved field-guide progress row exists for this account. "
            "Open the guide, sign in with GitHub, and wait for its sync status to confirm success."
        )
    if len(payload) != 1:
        raise RuntimeError("Supabase returned more than one progress record for this account.")
    row = payload[0]
    checks = row.get("checks")
    if not isinstance(checks, dict):
        raise RuntimeError("The saved progress record has an invalid checks object.")
    return checks, row.get("updated_at")


def chapter_indices(chapter_files):
    if len(set(chapter_files)) != len(chapter_files):
        raise RuntimeError("guide.json contains duplicate chapter file entries.")
    indices = {path: index for index, path in enumerate(chapter_files)}
    required = {path for _title, paths in MILESTONES for path in paths}
    missing = sorted(required - indices.keys())
    if missing:
        raise RuntimeError(f"Milestone mapping references chapters missing from guide.json: {', '.join(missing)}")
    return indices


def chapter_check_ids(chapter_index, chapter):
    prefix = f"c{chapter_index}"
    check_ids = []

    for resource_index, _resource in enumerate(chapter.get("resources", [])):
        check_ids.append(f"{prefix}-further-{resource_index}")

    preparation = chapter.get("preparation") or {}
    for step_index, step in enumerate(preparation.get("steps", [])):
        step_prefix = f"{prefix}-s{step_index}"
        check_ids.extend(
            [
                f"{step_prefix}-first",
                f"{step_prefix}-course",
                f"{step_prefix}-understood",
                f"{step_prefix}-hand",
            ]
        )
        for topic_index, topic in enumerate(step.get("mathTopics", [])):
            check_ids.append(f"{step_prefix}-math-{topic_index}")
            for resource_index, _resource in enumerate(topic.get("resources", [])):
                check_ids.append(
                    f"{step_prefix}-math-{topic_index}-r{resource_index}"
                )
        for resource_index, _resource in enumerate(step.get("learningResources", [])):
            check_ids.append(f"{step_prefix}-learn-{resource_index}")
        for reference_index, _reference in enumerate(
            step.get("implementationReferences", [])
        ):
            check_ids.append(f"{step_prefix}-impl-{reference_index}")

    for step_index, _step in enumerate(chapter.get("steps", [])):
        check_ids.append(f"{prefix}-build-{step_index}")
    for evidence_index, _item in enumerate(chapter.get("evidence", [])):
        check_ids.append(f"{prefix}-evidence-{evidence_index}")
    for reading_index, _reading in enumerate(chapter.get("extraReadings", [])):
        check_ids.append(f"{prefix}-extra-{reading_index}")

    check_ids.append(f"{prefix}-checkpoint")
    if chapter.get("quiz"):
        check_ids.append(f"{prefix}-quiz")
    return check_ids


def chapter_progress(chapter_files, checks):
    chapters = []
    for index, relative_path in enumerate(chapter_files):
        chapter_path = ROOT / "docs" / "data" / relative_path
        try:
            chapter = json.loads(chapter_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise RuntimeError(f"Could not read chapter data for {relative_path}.") from error
        chapter_id = chapter.get("id")
        title = chapter.get("title")
        if not isinstance(chapter_id, str) or not isinstance(title, str):
            raise RuntimeError(f"Chapter data for {relative_path} has no valid id or title.")
        check_ids = chapter_check_ids(index, chapter)
        completed = sum(checks.get(check_id) is True for check_id in check_ids)
        chapters.append(
            {
                "id": chapter_id,
                "title": title,
                "completed": completed,
                "total": len(check_ids),
                "checkpoint_complete": checks.get(f"c{index}-checkpoint") is True,
            }
        )
    if not chapters:
        raise RuntimeError("guide.json has no chapter files to report.")
    return chapters


def format_updated_date(value):
    if not isinstance(value, str):
        return "date unavailable"
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return "date unavailable"
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc).strftime("%Y-%m-%d UTC")


def render_progress(github_login, checks, updated_at, indices, chapters):
    statuses = []
    for milestone_number, (title, files) in enumerate(MILESTONES):
        complete = all(
            checks.get(f"c{indices[path]}-checkpoint") is True for path in files
        )
        statuses.append((milestone_number, title, complete))

    completed = sum(complete for _number, _title, complete in statuses)
    total = len(statuses)
    percent = round(completed / total * 100)
    filled = round(completed / total * 10)
    bar = "█" * filled + "░" * (10 - filled)
    next_milestone = next(
        (number, title) for number, title, complete in statuses if not complete
    ) if completed < total else None

    if next_milestone:
        current_stage = f"**Current stage:** Milestone {next_milestone[0]} — {next_milestone[1]}."
    else:
        current_stage = "**Current stage:** All eight implementation milestones are complete."

    completed_chapters = sum(
        chapter["checkpoint_complete"] for chapter in chapters
    )
    chapter_total = len(chapters)
    chapter_percent = round(completed_chapters / chapter_total * 100)
    chapter_filled = round(completed_chapters / chapter_total * 10)
    chapter_bar = "█" * chapter_filled + "░" * (10 - chapter_filled)
    next_chapter = next(
        (chapter["id"], chapter["title"])
        for chapter in chapters
        if not chapter["checkpoint_complete"]
    ) if completed_chapters < chapter_total else None
    if next_chapter:
        current_chapter = f"**Current chapter:** Chapter {next_chapter[0]} — {next_chapter[1]}."
    else:
        current_chapter = f"**Current chapter:** All {chapter_total} chapter checkpoints are complete."

    milestone_rows = []
    for number, title, complete in statuses:
        if complete:
            status = "✅ Complete"
        elif next_milestone and number == next_milestone[0]:
            status = "▶ Current"
        else:
            status = "◯ Planned"
        milestone_rows.append(f"| Milestone {number} · {title} | {status} |")

    chapter_rows = []
    for chapter in chapters:
        number = chapter["id"]
        title = chapter["title"]
        completed_items = chapter["completed"]
        item_total = chapter["total"]
        item_percent = round(completed_items / item_total * 100) if item_total else 0
        if chapter["checkpoint_complete"]:
            status = "✅ Checkpoint complete"
        elif completed_items:
            status = "▶ In progress"
        elif next_chapter and number == next_chapter[0]:
            status = "▶ Current"
        else:
            status = "◯ Not started"
        chapter_rows.append(
            f"| Chapter {number} · {title} | {completed_items}/{item_total} ({item_percent}%) | {status} |"
        )

    return "\n".join(
        [
            START_MARKER,
            f"**Sentinel-R implementation:** `{bar}` **{completed}/{total} milestones complete ({percent}%)**",
            "",
            f"**Field Guide chapters:** `{chapter_bar}` **{completed_chapters}/{chapter_total} chapter checkpoints complete ({chapter_percent}%)**",
            "",
            current_stage,
            "",
            current_chapter,
            "",
            "### Sentinel-R milestones",
            "",
            "| Project milestone | Status |",
            "| --- | --- |",
            "| Foundation · ROS environment, course workspace and development guide | ✅ Complete |",
            *milestone_rows,
            "",
            "### Field Guide chapters",
            "",
            "| Chapter | Checklist progress | Status |",
            "| --- | ---: | --- |",
            *chapter_rows,
            "",
            f"Progress synced from the field-guide GitHub account `@{github_login}` · {format_updated_date(updated_at)}.",
            "Chapter counts include saved study, course, build and evidence checkboxes. Individual checkmarks and quiz answers are not published.",
            END_MARKER,
        ]
    )


def update_readme(progress_block):
    source = README_PATH.read_text(encoding="utf-8")
    pattern = re.compile(
        re.escape(START_MARKER) + r".*?" + re.escape(END_MARKER), re.DOTALL
    )
    updated, count = pattern.subn(lambda _match: progress_block, source)
    if count != 1:
        raise RuntimeError("README must contain exactly one progress marker pair.")
    if updated != source:
        README_PATH.write_text(updated, encoding="utf-8")
        print("Updated the README progress block.")
    else:
        print("README progress is already up to date.")


def main():
    api_key = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    github_login = os.environ.get("GITHUB_REPOSITORY_OWNER", "").strip()
    if not api_key:
        raise RuntimeError("SUPABASE_SECRET_KEY is not configured for this workflow.")
    if not github_login:
        raise RuntimeError("GITHUB_REPOSITORY_OWNER is missing from the workflow environment.")

    config = SYNC_CONFIG_PATH.read_text(encoding="utf-8")
    match = re.search(r"supabaseUrl:\s*'([^']+)'", config)
    if not match:
        raise RuntimeError("Could not read supabaseUrl from docs/sync-config.js.")
    supabase_url = match.group(1).rstrip("/")

    guide = json.loads(GUIDE_PATH.read_text(encoding="utf-8"))
    chapter_files = guide.get("chapterFiles")
    if not isinstance(chapter_files, list):
        raise RuntimeError("docs/data/guide.json has no valid chapterFiles list.")
    indices = chapter_indices(chapter_files)

    user = find_github_user(supabase_url, api_key, github_login)
    checks, updated_at = fetch_progress(supabase_url, api_key, user.get("id", ""))
    chapters = chapter_progress(chapter_files, checks)
    update_readme(render_progress(github_login, checks, updated_at, indices, chapters))


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, json.JSONDecodeError) as error:
        print(f"::error::{error}", file=sys.stderr)
        sys.exit(1)
