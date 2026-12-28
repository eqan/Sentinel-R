<!-- note-meta
{
  "id": "ch01-s02-q01-second-pass-answer",
  "title": "Module 1 · Part 2 · Question 1: My second-pass answer",
  "owner": "eqan",
  "exerciseId": "ch01-s02-message-patterns",
  "chapter": "01",
  "pass": "second-pass",
  "kind": "second-pass",
  "created": "2026-12-29"
}
-->

# Module 1 · Part 2 · Question 1: My second-pass answer

My own classification after studying. Compare it with the [reference review](module-01-part-02-question-01-second-pass-review.md) and the [first pass](module-01-part-02-question-01-first-pass.md).

| Item                | Repeats? | Response? | Feedback / cancel? | Who provides it, who uses it? | ROS 2 pattern and why |
| ------------------- | -------- | --------- | ------------------ | ----------------------------- | --------------------- |
| `/scan`             | Y        | N         | N                  | LiDAR         , Localization  | Topic , continuous    |
| Save-map            | N        | Y         | N                  | Map Saver, Operator           | Service , Used Once   |
| Navigate-to-pose    | N        | Y         | Y                  | NAV2     , Mission            | Action, Long run      |
| Detector Threshold  | N        | Y         | N                  | YAML , Detector               | Param , Node Setting  |
| Detector confidence | Y        | N         | N                  | Detector, Mission             | Topic , New Score     |
