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

This note reviews the written feedback about the diagram and gives a reference model to compare against. It is a guide, not the only acceptable design. The original first-pass notes remain in [module-01-exercise-01.md](module-01-exercise-01.md).

## Review summary

Your central idea is sound: the robot gets sensor information, estimates where a target is, decides whether the view is good enough, and may move to improve the observation. The drawing also correctly identifies that `sentinel_navigation` stores Nav2 settings and `sentinel_bringup` starts the system. The confusing part is that those package relationships are drawn as if they were live runtime message paths.

My previous reconstruction got these connections wrong. This version follows your clarification: Nav2 branches to both packages; `sentinel_bringup` connects back to the camera; and the inspection decision's **No** branch goes directly to `sentinel_bringup`. The refined diagrams after it separate startup/configuration from live data flow.

## Your sketch, reconstructed from your clarification

The original photo is not in the project files, so this Mermaid version reconstructs the connections from your description. It now includes the two Nav2 branches and the direct inspection-to-bringup **No** branch.

```mermaid
flowchart TD
    CAM[Camera]
    PERCEPTION[sentinel_perception]
    INSPECTION[sentinel_inspection<br/>mission manager]
    DECISION{Move or not?}
    NAV2[Nav 2<br/>map + robot location + LiDAR?]
    NAV_PACKAGE[sentinel_navigation<br/>holds Nav2 settings]
    BRINGUP[sentinel_bringup<br/>startup instructions]

    CAM -->|Image| PERCEPTION
    PERCEPTION -->|target location / pose| INSPECTION
    INSPECTION --> DECISION
    DECISION -->|Yes: move to another view| NAV2
    DECISION -->|No| BRINGUP
    NAV2 -->|settings relationship| NAV_PACKAGE
    NAV2 -->|startup relationship| BRINGUP
    BRINGUP -->|connects back to camera| CAM
```

This is a record of the drawing as clarified, not yet the recommended runtime architecture. In particular, the arrow from the inspection decision to `sentinel_bringup` needs a different interpretation or destination, as explained below.

## Refine package ownership and startup

Keep the two relationships to Nav2, but show their actual direction and purpose: `sentinel_navigation` provides maps/settings **to** the Nav2 runtime, while `sentinel_bringup` starts Nav2 and the other required processes. `sentinel_bringup` can also start the Gazebo world that contains the camera; after startup, images flow from the camera into ROS through the bridge.

```mermaid
flowchart LR
    BRINGUP["sentinel_bringup package<br/>launch instructions"]
    SIM["sentinel_simulation package<br/>world and bridge settings"]
    NAVCFG["sentinel_navigation package<br/>map and Nav2 settings"]

    GZ["Gazebo Harmonic<br/>camera, LiDAR, robot"]
    BRIDGE["ros_gz_bridge node"]
    PERCEPTION["Perception detector node"]
    INSPECTION["Inspection mission node"]
    NAV2["Nav2 runtime"]
    CONTROL["ros2_control controllers"]

    BRINGUP -.->|launches at startup| GZ
    BRINGUP -.->|starts| BRIDGE
    BRINGUP -.->|starts| PERCEPTION
    BRINGUP -.->|starts| INSPECTION
    BRINGUP -.->|starts| NAV2
    BRINGUP -.->|starts| CONTROL
    SIM -.->|supplies world and bridge configuration| GZ
    SIM -.->|supplies bridge mappings| BRIDGE
    NAVCFG -.->|provides map and Nav2 parameters| NAV2
```

These dotted arrows mean **starts** or **provides configuration**. They are not sensor messages or movement commands. The packages organize the files; the named runtime nodes do the work after launch.

## Runtime data and decision flow

### Observation and inspection loop

```mermaid
flowchart TB
    CAM["Gazebo camera"] --> BRIDGE["ros_gz_bridge"]
    BRIDGE -->|Image stream · repeats| DETECTOR["Target detector<br/>sentinel_perception"]
    DETECTOR -->|Target observation| MISSION["Inspection mission<br/>sentinel_inspection"]
    MISSION --> CHECK{"Is this view<br/>good enough?"}
    CHECK -->|Yes| RESULT["Report inspection result"]
    CHECK -->|No · request another view| NAV["Nav2 NavigateToPose action"]
    NAV -->|Feedback while moving; final result| MISSION
```

The decision diamond is part of the inspection mission's reasoning; it does not have to be a separate ROS node. Here, **No** means “this view is not good enough,” so the mission asks Nav2 to move. If the view *is* good enough, the mission reports the inspection result. After Nav2 reports that it reached the requested viewpoint, the mission evaluates a **fresh** observation. The camera stream continues independently of that decision.

### Navigation state estimates

```mermaid
flowchart TB
    MAP["Map server"] -->|Occupancy grid| LOCAL["Localization<br/>e.g. AMCL"]
    LIDAR["Gazebo LiDAR"] --> BRIDGE["ros_gz_bridge"]
    BRIDGE -->|LaserScan · repeats| LOCAL
    ODOM["diff_drive_controller"] -->|Odometry · repeats| LOCAL
    LOCAL -->|Estimated pose / TF| NAV["Nav2"]
    MAP -->|Occupancy grid| NAV
    BRIDGE -->|LaserScan · repeats| NAV
```

The map, LiDAR scans, and wheel odometry help localization estimate the robot's pose. Nav2 uses that estimate, the map, and scans to plan a route and avoid obstacles.

```mermaid
flowchart TB
    subgraph DRIVE["Drive and feedback loop"]
        direction TB
        NAV["Nav2"] -->|Velocity command · repeats while moving| CTRL["ros2_control<br/>diff_drive_controller"]
        CTRL -->|Wheel commands| BASE["Gazebo robot base"]
        BASE -->|Wheel-state feedback| CTRL
        CTRL -->|Odometry · repeats| LOCAL["Localization"]
        LOCAL -->|Estimated pose / TF| NAV
    end
```

This closes the movement loop: Nav2 sends velocity commands, the controller drives the simulated wheels, and wheel feedback updates odometry and localization.

## Keep these package roles separate

| Planned package | What it groups | Is it a live recipient of sensor or motion messages? |
| --- | --- | --- |
| `sentinel_perception` | Detector code that reads camera images and produces target observations | Its detector node receives images and publishes observations |
| `sentinel_inspection` | Mission logic, inspection decisions, and the inspection task contract | Its mission node receives observations and sends Nav2 action goals |
| `sentinel_navigation` | Nav2 maps and configuration such as planner/costmap settings | The package itself is not a runtime node; Nav2 nodes use its files |
| `sentinel_control` | `ros2_control` controller and simulated hardware configuration | Its running controller receives velocity commands and controls wheel joints |
| `sentinel_simulation` | Gazebo worlds, scene assets, and Gazebo-to-ROS bridge settings | Its files configure the simulator/bridge; the running sensors and bridge exchange data |
| `sentinel_bringup` | Launch files and shared startup configuration | Launch starts the required processes; it is not in the runtime motion-data path |

In short: a **package** groups files; a **node** is a running program. A package may contain one or more nodes, configuration files, launch files, or a combination of these.

## Communication labels to use

| Flow | ROS 2 pattern | Repeats? |
| --- | --- | --- |
| Camera image → detector | Topic | Yes, for each published frame |
| LiDAR scan → localization/navigation | Topic | Yes, at the sensor rate |
| Detector → mission: target estimate | Topic | Whenever a target observation is produced; freshness matters |
| Mission → Nav2: go to viewpoint | Action goal | One goal per movement task; it runs over time |
| Nav2 → mission: progress and outcome | Action feedback/result | During and at the end of the movement task |
| Nav2 → drive controller: desired motion | Topic | Repeated while movement is commanded |
| Saved map file → map server, then map server → localization/Nav2 | File loaded at startup, then a map topic | The file is configuration; the running map server publishes map data |
| Planner/controller settings | Parameters loaded by runtime nodes | Configuration, not a stream of mission messages |
| Bringup → runtime processes | Launch/startup | At startup or when the system is restarted; not a runtime message |

For this drawing, `sensor_msgs/msg/Image` and `sensor_msgs/msg/LaserScan` are useful standard message names. The project's target-observation message and inspection action still need to be designed. The precise velocity-command topic and message type depend on the controller configuration, so mark those **TBD** for now.

## What to change in your sketch

1. Keep the repeating camera image arrow into the detector.
2. Label the detector-to-mission arrow as an estimated target observation. Mark its exact custom message type **TBD**.
3. Name the decision **“Is this view good enough?”** Then “Yes” ends with an inspection result; “No” asks Nav2 to move to another viewpoint. If you keep the wording “Move or not?”, define which answer means move.
4. Show Nav2's feedback/result returning to the mission. Do not draw an arrow from the mission back to the camera; the camera stream is already repeating.
5. Keep the startup relationship from `sentinel_bringup` to the simulator/camera, but label it **launches at startup**. Label the repeating image path separately as Camera → bridge → detector.
6. Route movement commands from Nav2 to the drive controller, then from the controller to the simulated wheels. Do not route them to `sentinel_bringup`.
7. Show `sentinel_navigation` providing configuration to Nav2 and `sentinel_bringup` launching Nav2. These are two different package relationships, not Nav2 sending runtime data to the packages.

If the handwritten note says “LiDAR data,” that is understandable; for a 2D LiDAR, “scan” or “range measurements” is more specific. The LiDAR measures ranges. Localization and mapping software use those measurements to estimate the robot's pose or build a map.
