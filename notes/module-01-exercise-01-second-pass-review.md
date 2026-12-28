<!-- note-meta
{
  "id": "ch01-ex1-second-pass-review",
  "title": "Module 1 · Exercise 1: Second-pass review",
  "owner": "eqan",
  "exerciseId": "ch01-s01-mental-model",
  "chapter": "01",
  "pass": "second-pass",
  "kind": "second-pass",
  "created": "2026-12-10"
}
-->

# Module 1 · Exercise 1: Second-pass review

A reference model to compare your sketch against. It is a guide, not the only acceptable design. Your original notes are in [module-01-exercise-01.md](module-01-exercise-01.md).

## The verdict

- **Right:** the robot senses, estimates where the target is, decides whether the view is good enough, and may move to get a better one.
- **Right:** `sentinel_navigation` holds Nav2 settings, and `sentinel_bringup` starts the system.
- **To fix:** those two package relationships were drawn like live messages. Packages hold files; running **nodes** exchange messages.

## The whole robot in one picture

```mermaid
flowchart LR
    SEE["1 · See<br/>camera"] --> DETECT["2 · Detect<br/>perception"]
    DETECT --> DECIDE{"3 · Good<br/>view?"}
    DECIDE -->|Yes| REPORT(["Report result"])
    DECIDE -->|No| MOVE["4 · Move<br/>Nav2 + controller"]
    MOVE -->|then look again| SEE

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    classDef choice fill:#fdf0cc,stroke:#a8801c,color:#111
    class SEE,DETECT,MOVE,REPORT step
    class DECIDE choice
```

The next three diagrams zoom into this loop. Every arrow in them is **live data while the robot runs**.

## A. See and decide

```mermaid
flowchart LR
    CAM["Gazebo camera"] -->|images| DET["Target detector"]
    DET -->|target observation| MISSION{"Good view?"}
    MISSION -->|Yes| RESULT(["Report result"])
    MISSION -->|No: send goal| NAV["Nav2 NavigateToPose"]
    NAV -.->|progress and outcome| MISSION

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    classDef choice fill:#fdf0cc,stroke:#a8801c,color:#111
    class CAM,DET,NAV,RESULT step
    class MISSION choice
```

Images reach the detector through `ros_gz_bridge`. The **Good view?** diamond is the inspection mission's own reasoning, not a separate node.

| Nav2 outcome | What the mission does |
| --- | --- |
| Reached the viewpoint | Judges a **fresh** observation |
| Aborted or canceled | Retries, picks another viewpoint, or reports failure (**TBD**) |

The camera keeps streaming whatever the mission decides. The mission never sends anything back to the camera.

## B. Know where the robot is

```mermaid
flowchart TD
    MAP["Map server"] -->|map| LOC["Localization<br/>(AMCL)"]
    SCAN["LiDAR, via bridge"] -->|scan| LOC
    ODOM["Drive controller"] -->|wheel odometry<br/>as odom → base TF| LOC
    LOC -->|estimated pose| NAV["Nav2"]

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    class MAP,SCAN,ODOM,LOC,NAV step
```

Nav2 also reads the map and the scan directly, to plan a route and avoid obstacles. The arrows are left out to keep the picture clear.

## C. Drive

```mermaid
flowchart TD
    NAV["Nav2"] -->|velocity command| CTRL["diff_drive_controller<br/>(ros2_control)"]
    CTRL -->|wheel commands| BASE["Gazebo robot wheels"]
    BASE -.->|wheel state| CTRL
    CTRL -.->|odometry| BACK["Localization → Nav2"]

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    class NAV,CTRL,BASE,BACK step
```

Solid arrows are commands going down; dotted arrows are feedback coming back.

<!-- pdf:pagebreak -->

## Startup and settings (not live messages)

**`sentinel_bringup` starts everything, once:** Gazebo (with the camera and LiDAR), the bridge, the detector, the inspection mission, Nav2 and the controllers.

**Other packages supply files that are read at startup:**

| Package | Gives | To |
| --- | --- | --- |
| `sentinel_simulation` | World and bridge settings | Gazebo and `ros_gz_bridge` |
| `sentinel_navigation` | Map and planner/costmap settings | Map server and Nav2 |
| `sentinel_control` | Controller and simulated hardware settings | `ros2_control` |

## What each package holds

A **package** groups files. A **node** is a running program.

| Package | Holds | Running node |
| --- | --- | --- |
| sentinel_perception | Detector code | Detector: images in, observations out |
| sentinel_inspection | Mission logic and the inspection task contract | Mission: decides, sends Nav2 goals |
| sentinel_navigation | Maps and Nav2 settings | None of its own; Nav2 uses the files |
| sentinel_control | Controller settings | Controller: turns commands into wheel motion |
| sentinel_simulation | Worlds, assets, bridge settings | None of its own; Gazebo and the bridge use the files |
| sentinel_bringup | Launch files and shared startup settings | None; it only launches |

## Which communication pattern?

| What flows | Pattern | When |
| --- | --- | --- |
| Camera images | Topic (`sensor_msgs/msg/Image`) | Every frame |
| LiDAR scans | Topic (`sensor_msgs/msg/LaserScan`) | At the sensor rate |
| Target observation | Topic (type **TBD**) | When produced; freshness matters |
| Go to a viewpoint | Action goal | Once per move |
| Progress and outcome | Action feedback and result | During and at the end of a move |
| Velocity command | Topic (name and type **TBD**) | Repeatedly while moving |
| Map | File loaded at startup, then a topic | Published by the map server |
| Planner and controller settings | Parameters | Configuration, not a stream |

The inspection action still needs to be designed.

## What to change in your sketch

1. Label the detector-to-mission arrow **target observation**.
2. Rename "Move or not?" to **"Is this view good enough?"** Yes reports a result; No asks Nav2 to move.
3. Send Nav2's feedback and result back to the mission.
4. Send movement commands from Nav2 to the drive controller, never to `sentinel_bringup`.
5. Draw startup and settings in a different line style from live data.
6. Write "LiDAR scan" rather than "LiDAR data". The LiDAR measures ranges; other software turns them into a pose or a map.

<!-- pdf:pagebreak -->

## Appendix: your sketch as you described it

The original photo is not in the project files, so this is reconstructed from your description. It records what you drew, **not** the recommended design.

```mermaid
flowchart TD
    CAM["Camera"] -->|Image| PERCEPTION["sentinel_perception"]
    PERCEPTION -->|target location / pose| INSPECTION["sentinel_inspection<br/>mission manager"]
    INSPECTION --> DECISION{"Move or not?"}
    DECISION -->|Yes: move to another view| NAV2["Nav2<br/>map + robot location + LiDAR?"]
    DECISION -->|No| BRINGUP["sentinel_bringup<br/>startup instructions"]
    NAV2 -->|settings relationship| NAVPKG["sentinel_navigation<br/>holds Nav2 settings"]
    NAV2 -->|startup relationship| BRINGUP
    BRINGUP -->|connects back to camera| CAM
```
