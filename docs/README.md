# Sentinel-R Field Guide

This is a small, static learning site. The source is split by role: index.html
contains the page structure, styles.css controls presentation, and app.js
renders the guide and handles its interactions. Lesson content is split into
one JSON file per chapter under data/chapters; data/guide.json contains the
site-wide details and chapter order, while data/diagrams.json contains visual
labels, values and simulation settings. The reusable Sentinel-R vector mark in
assets/sentinel-mark.svg is used for the favicon, sidebar/footer brand, and hero.

## Run locally

From the Sentinel-R project root, start a static HTTP server:

~~~sh
python3 -m http.server 8000 --directory docs
~~~

Open http://localhost:8000. A local server is needed because browsers block
the page from fetching its JSON data files when opened directly as file://.

## Save progress and sync across devices

The checkboxes update the page immediately. When signed in, each change is sent
directly to Supabase and merged with the account's latest saved checkboxes.
After a successful account write, signed-in progress is held in memory and in
the account row, not persisted in browser storage. Older browser-saved progress
is merged on first sign-in and kept until that write succeeds; while signed out,
progress is saved in that browser. To sync between devices, the guide uses
Supabase Auth with GitHub sign-in and a per-user Postgres row protected by
row-level security. The synced record contains checkbox states and timestamps,
not notes, answers, or uploaded evidence. A plain GitHub Pages site cannot
safely commit to its own repository from a browser: that would require exposing
a repository write token to every visitor. The Supabase browser key is a
publishable key; never put a Supabase secret or service-role key in the website.

To enable cloud sync for this guide:

1. Create a Supabase project and run [`progress-sync.sql`](./progress-sync.sql)
   in its SQL Editor. The table policies allow each signed-in account to access
   only its own progress row.
2. In Supabase Authentication, enable GitHub as a sign-in provider. Create a
   GitHub OAuth App and use the callback URL shown by Supabase as the OAuth App's
   **Authorization callback URL**. Enter that OAuth App's client ID and secret
   in Supabase; keep the secret in Supabase only.
3. In Supabase Authentication URL configuration, add the guide URL to the
   allowed redirect URLs. For the published site, use
   `https://eqanahmad.com/Sentinel-R/`. For local testing, also allow
   `http://localhost:8000/`.
4. Copy the Supabase project URL and its **publishable** key into
   [`sync-config.js`](./sync-config.js), in `supabaseUrl` and
   `supabasePublishableKey`. Commit and publish that file. Those two values are
   intended for browser code; do not use a secret/service-role key.
5. Open the guide on each device and choose **Sign in** in the top bar.
   Every checkbox change is written through to the signed-in account without a
   debounce. Reopening the guide or returning to its tab fetches the latest
   account progress. If Supabase reports an error, the sync status identifies
   the change as unconfirmed. Signing out saves the account's last loaded
   progress to that browser for local use.

Until these settings are filled in and published, the guide keeps progress in
the current browser only. Supabase's published-key and row-security model is
documented in its [database security guide](https://supabase.com/docs/guides/database/secure-data).

## Sync chapter progress to the repository README

The `Sync README progress` GitHub Actions workflow reads saved checkboxes for
the repository owner's GitHub-linked Supabase account and updates each
chapter's completed/available checklist count, chapter checkpoint status and
related Sentinel-R milestones in the root README. It runs every 15 minutes
(GitHub may delay scheduled runs) and can also be started from the repository's
**Actions** tab. The README publishes aggregate counts, not individual
checkmarks or quiz answers.

Because row-level security prevents the public browser key from reading an
account's record, add a Supabase **secret API key** (starts with `sb_secret_`)
as the repository Actions secret `SUPABASE_SECRET_KEY`. In GitHub, open
**Settings → Secrets and variables → Actions → New repository secret**. Never
put this key in `sync-config.js`, the README or a chat message. The workflow
matches the Supabase GitHub identity to the repository owner, so the guide
account must have signed in with the same GitHub account. Once configured,
choose **Actions → Sync README progress → Run workflow** for the initial sync.
The secret key bypasses row-level security, so keep it only in the Actions
secret store; the workflow does not write it to repository files or logs.
See Supabase's [API key guide](https://supabase.com/docs/guides/getting-started/api-keys)
for the current secret-key format and handling requirements.

## Add exercise notes

Use `add` for an empty note template. When the note content is ready, use
`import` to standardize its metadata, verify its exercise link, render its PDF,
and update the guide index:

~~~sh
python3 scripts/note_tool.py add \
  --chapter 01 \
  --exercise umd-enpm702-exercise-01-conceptual-ros2-graph \
  --title 'My review of the Maryland ROS 2 graph exercise' \
  --kind sketch-review \
  --owner eqan \
  --pass review
~~~

The `--kind` value is required and comes from a fixed set: `first-pass`,
`second-pass`, `concept-guide`, `sketch-review`, or `reference`. `--pass` records
when the note was made; `--kind` records what the note contains. Every note also
has an ID, title, owner, chapter, exercise ID, and creation date in its hidden
metadata comment. The helper creates `notes/chNN-<title-slug>.md` and rebuilds
`docs/data/notes-index.json`; the website uses the exercise ID to place the note,
the owner to determine which author's notes to publish, and the kind as its label.
A sibling PDF is linked automatically when it exists. The importer accepts
Markdown from a file or standard input:

Notes within each exercise are displayed newest first. New notes store a UTC
creation timestamp for accurate ordering; older notes use their date, with
second-pass notes first when dates tie.

~~~sh
python3 scripts/note_tool.py import \
  --source - \
  --chapter 01 \
  --exercise umd-enpm702-exercise-01-conceptual-ros2-graph \
  --title 'University of Maryland Exercise 1 · Sketch feedback' \
  --kind sketch-review \
  --owner eqan \
  --pass review <<'MARKDOWN'
## My sketch

Paste the AI-prepared, cleaned-up note content here.
MARKDOWN
~~~

The assistant can interpret an uploaded image or pasted transcription and
prepare the Markdown in chat. The script does not call an AI model; it adds and
validates the standard metadata, checks that the exercise ID exists in the
guide, writes the Markdown, renders the sibling PDF, and rebuilds the index.
Use `--no-pdf` to skip PDF output, or `python3 scripts/note_tool.py index` to
rebuild the index after manual edits. Link a note to a first-pass exercise with
`firstPassExerciseId` in its chapter JSON, or to a linked course exercise with
`exerciseId` on that resource. The site shows a collapsed public **Eqan's Notes**
disclosure to every visitor; no account is needed to read the notes. Progress
sync remains tied to sign-in. Since the guide repository is public, the Markdown
and PDF links are public as well. Commit and push the note, PDF, and index for
the hosted guide to pick them up.

To make a readable PDF of a note, use the helper's Chromium print layout. It
handles Mermaid diagrams and hides note metadata comments:

~~~sh
python3 scripts/note_tool.py pdf notes/ch01-umd-exercise-01-handwritten-graph-review.md
~~~

This writes a sibling PDF and refreshes the note index. It needs `cmark-gfm`,
Chromium, and network access to load Mermaid from its CDN when the note has a
Mermaid diagram. Avoid piping notes through a generic Markdown-to-groff
converter: that can print metadata comments as content and distort diagrams.

The account check controls what the guide displays; it does not make files
private. This repository is public, so Markdown and PDF notes under `notes/`
can be opened by anyone with their GitHub link. Do not put sensitive material
there.

## Edit the book

- Edit one chapter at a time in data/chapters/NN-slug.json. Keep the `id` and
  `slug` aligned with the chapter's filename. Each preparation step follows:
  first-pass sketch and questions → concept/math/resources and ROS 2 lesson →
  refined exercise → optional `workedCheck`. Keep implementation references
  after the model is understood. Keep `firstPassQuestions` exploratory and
  understandable before the learner has studied the topic; they should guide
  reasoning without giving away the worked answer.
- Edit site title, subtitle, recommended stack, package map, and chapter order
  in data/guide.json. Add each new chapter file to its `chapterFiles` array.
- Give each chapter concrete `evidence` to save and `debugChecks` that start
  from observable symptoms. Keep both aligned with the chapter's build steps
  and exit condition.
- Edit diagram data in data/diagrams.json. The type field selects a renderer in
  app.js; the rest of that object supplies labels and values to the renderer.
- Keep each chapter slug equal to its key in data/diagrams.json.
- Keep quiz answer as the zero-based index of its correct option.
- Equations are text strings and support Unicode symbols. The site escapes
  content before inserting it into the page.

The interactive wheel demo uses ideal differential-drive kinematics. It does
not simulate wheel slip, motor dynamics or PID. The sample sensor plot and
inspection scores are teaching illustrations, not measurements from a robot.
The occupancy-map halo uses a simple cell-distance rule to explain inflation;
it is not Nav2's cost function.

The 3D robot model is intentionally simplified. Three.js is loaded from a
CDN; if it cannot load or WebGL is unavailable, a simple HTML illustration is
shown instead.

Each expandable chapter starts with a rough exercise before its explanations,
then moves through concept/math/resources and the ROS 2 lesson before returning
to refine the exercise. It continues with an optional worked self-check,
Sentinel-R component, saved evidence and course resume. Each build checkpoint
includes first troubleshooting checks. The configured project stack is ROS 2 Jazzy with Gazebo Harmonic in the
`sentinel-ros2-jazzy` Distrobox. Prefer Jazzy documentation and check video
commands against that stack; do not mix package names or instructions from
other ROS distributions.
