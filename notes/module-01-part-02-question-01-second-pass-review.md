<!-- note-meta
{
  "id": "ch01-s02-q01-second-pass-review",
  "title": "Module 1 · Part 2 · Question 1: Second-pass review",
  "owner": "eqan",
  "exerciseId": "ch01-s02-message-patterns",
  "chapter": "01",
  "pass": "second-pass",
  "kind": "second-pass",
  "created": "2026-12-28"
}
-->

# Module 1 · Part 2 · Question 1: Second-pass review

A reference answer to compare your sketch against. It is a guide, not your own redraw. Your original labels are in [the first pass](module-01-part-02-question-01-first-pass.md).

## The answer at a glance

| Task | Pattern | Repeats? | What comes back | Cancel? |
| --- | --- | --- | --- | --- |
| Live laser readings (`/scan`) | **Topic** | Yes, continuously | Nothing | No |
| Save a map | **Service** | No, once per request | One reply: success or failure | No |
| Drive to a goal | **Action** | Once per goal, runs over time | Progress, then a result | Yes |
| Detector confidence (the score) | **Topic** field | With each detection | Nothing | No |
| Detector threshold (the limit) | **Parameter** | Set at startup or when changed | Accepted or rejected, when changed | No |

## Who sends what to whom

```mermaid
flowchart LR
    LIDAR["LiDAR<br/>via bridge"] -->|scan| USERS["Localization<br/>and costmaps"]
    ASK["Operator"] -->|save request| SAVER["Map saver"]
    SAVER -.->|success or failure| ASK
    MISSION["Mission"] -->|goal or cancel| NAV["Nav2"]
    NAV -.->|progress and result| MISSION
    DET["Detector"] -->|detection + confidence| READER["Mission"]
    SET["YAML or<br/>ros2 param set"] -->|threshold| DET2["Detector"]

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    class LIDAR,USERS,ASK,SAVER,MISSION,NAV,DET,READER,SET,DET2 step
```

Solid arrows send data or a request. Dotted arrows are what comes back.

## How to choose

```mermaid
flowchart LR
    Q1{"Is it a setting<br/>of one node?"} -->|Yes| PARAM(["Parameter"])
    Q1 -->|No| Q2{"Does data just<br/>keep flowing?"}
    Q2 -->|Yes| TOPIC(["Topic"])
    Q2 -->|No, it is a request| Q3{"Long-running, with<br/>progress or cancel?"}
    Q3 -->|Yes| ACTION(["Action"])
    Q3 -->|No| SERVICE(["Service"])

    classDef choice fill:#fdf0cc,stroke:#a8801c,color:#111
    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    class Q1,Q2,Q3 choice
    class PARAM,TOPIC,ACTION,SERVICE step
```

## Your first pass, checked

| Item | You marked | Verdict | Change |
| --- | --- | --- | --- |
| Laser | Continuous | Correct | None |
| Laser | Can be cancelled | Not right | A subscriber can stop listening, but the publisher carries on. There is no task to cancel. |
| Laser | Read by a human | Incomplete | The main readers are nodes. A person can also view it in RViz. |
| Save map | One-shot | Correct | None |
| Save map | Owned by a human | Mixed up | A person may **request** it. The map saver node **carries it out**. |
| Save map | No reply marked | Missing | The requester needs to know whether the save worked. |
| Drive to goal | Long-running, updates, cancel | Correct | Add a final result. |
| Threshold | Left blank | Now answered | A parameter owned by the detector node. |

The general fix: replace "human" and "machine" with three named roles: who **asks**, who **does**, and who **reads**.

## Names and owners

| Task | ROS 2 name and type | Provided by | Used by |
| --- | --- | --- | --- |
| Laser | `/scan`, `sensor_msgs/msg/LaserScan` | LiDAR driver; in simulation, `ros_gz_bridge` | Localization, costmaps |
| Save map | `/map_saver/save_map`, `nav2_msgs/srv/SaveMap` | Nav2 map saver server | Operator or script |
| Drive to goal | `navigate_to_pose`, `nav2_msgs/action/NavigateToPose` | Nav2 | Inspection mission or operator |
| Confidence | A field in the detection message (type **TBD**) | Detector | Inspection mission |
| Threshold | `min_confidence` parameter (proposed name) | Detector | Detector |

The service name can differ with your launch setup, so confirm it with `ros2 service list`.

## Two points that are easy to miss

- **Confidence is not the threshold.** Confidence says how sure the detector is about one detection. The threshold is the lowest confidence you accept.
- **A changed parameter needs the node to use it.** The detector must read the new value, or react to the change, for `ros2 param set` to affect detections.
