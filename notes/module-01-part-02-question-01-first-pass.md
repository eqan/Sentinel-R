<!-- note-meta
{
  "id": "ch01-s02-q01-first-pass",
  "title": "Module 1 · Part 2 · Question 1: First-pass sketch",
  "owner": "eqan",
  "exerciseId": "ch01-s02-message-patterns",
  "chapter": "01",
  "pass": "first-pass",
  "kind": "first-pass",
  "created": "2026-12-13"
}
-->

# Module 01 · Part 02 · Question 01: Message-pattern sketch

**Pass:** First pass, before studying Chapter 01's message-pattern material.

Keep this as the original rough model. The labels below are hypotheses to
revisit after studying; they are not yet ROS 2 interface decisions.

**Context:** ROS 2 core tutorials — *First Pass: Sketch Before Studying*.

**Core principle:** Choose an interface because its timing and ownership fit
the task, rather than because an API example happened to use it.

## Exercise prompt

Imagine the robot needs to:

1. Get live laser readings.
2. Save a map.
3. Drive to a goal.
4. Adjust a detector threshold.

For each task, think about its cadence (once, continuously, or long-running),
what feedback or control the requester needs, and who owns or reads the setting
or decision.

Guiding angles:

- **Cadence:** Is it once, continuous, or long-running?
- **Interaction and control:** Does the requester need a reply, ongoing
  updates, or a way to cancel?
- **Ownership and visibility:** Who owns the setting or decision, and who only
  needs to read it?

## My handwritten-sketch legend

### Cadence and timing

- `*` — continuous
- `•` — one-shot
- `◇` — long-running

### Requester feedback and control

- `I` — requester reply
- `II` — ongoing updates
- `III` — a way to cancel

### Owner of a setting or decision

- `X` — machine
- `XX` — human

### Reader of a setting or decision

- `O` — machine
- `⊘` / `O/` — human

## My first-pass labels

- **Live laser readings:** `*`, `III`, `X`, `⊘` — continuous; marked as
  cancellable; machine-owned; human-read.
- **Save a map:** `•`, `XX`, `O` — one-shot; human-owned; machine-read.
- **Drive to a goal:** `◇`, `II`, `III`, `X`, `⊘` — long-running; marked for
  ongoing updates and cancellation; machine-owned; human-read.
- **Adjust a detector threshold:** left unannotated in the sketch; to
  investigate after studying.

## Mermaid transcription of my sketch

```mermaid
flowchart LR
    Robot["Robot"]

    Robot --> Laser["Live laser readings<br/>* | III | X | Human-read (O/)"]
    Robot --> Map["Save a map<br/>One-shot (•) | XX | Machine-read (O)"]
    Robot --> Goal["Drive a goal<br/>Long-running (◇) | II | III | X | Human-read (O/)"]
    Robot --> Threshold["Adjust a detector threshold<br/>(Unannotated in my sketch)"]
```

## Revisit after studying

Use these questions on the second pass. Keep the first-pass labels above
unchanged so the reasoning is visible.

1. Which tasks describe data that keeps arriving, and which describe an
   operation someone requests?
2. Does “cancel” apply to receiving a stream, saving a map, driving to a goal,
   or only some of them? What does the requester need to hear back?
3. For “drive to a goal,” who chooses the destination, who carries out the
   movement, and who needs progress and the final result?
4. Who should own the detector threshold, who may change it, and which running
   components need to read it?
5. Are “human” and “machine” enough to identify the sender and receiver, or
   should the revised sketch name the software responsibilities too?

After the ROS 2 lesson, redraw the sketch with sender, receiver and data or
request on every arrow. Then record the selected ROS 2 pattern and the reason
for it in a separate second-pass note.
