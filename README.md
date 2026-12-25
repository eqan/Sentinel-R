# Sentinel-R: Simulated Autonomous Inspection Robot

Sentinel-R is a simulation-first robotics project: build a mobile robot that
can find and inspect a target in a mapped environment, then explain how it
reached its conclusion. The prototype combines a differential-drive base,
LiDAR-based mapping and navigation, an RGB-D camera, target-pose estimation,
and an inspection mission that can move to a better viewpoint when the first
observation is weak or partly occluded.

The intended demonstration is end to end. In Gazebo Harmonic, Sentinel-R loads
a map and uses Nav2 to reach an inspection area. Its camera and perception
pipeline estimate a target's 3D position. The inspection mission evaluates the
observation; when needed, it selects another safe viewpoint, requests the move,
waits for a fresh observation, and records an outcome with a reason. Repeated
trials compare estimated behavior with simulator ground truth. A colored
object or fiducial is sufficient for the first working prototype.

The required scope is simulation only, using ROS 2 Jazzy, Gazebo Harmonic,
`ros2_control` and Nav2. MoveIt 2 is an optional extension if the camera later
gets a pan-tilt joint or the robot gains a manipulator.

## How we learn while building

The project follows a study–design–build cycle so each ROS package represents
an understood robotics idea. For each chapter and milestone:

1. **Think first:** attempt the chapter's sketch or exercise from your current
   understanding; record assumptions and questions.
2. **Learn the foundations:** study the relevant robotics concept and math,
   then use lectures, videos and the ROS 2 course to connect the model to
   implementation.
3. **Revisit the exercise:** refine your sketch, check units, frames and
   assumptions, and explain why the design should work.
4. **Build one checkpoint:** implement the matching Sentinel-R capability and
   add packages only when the roadmap calls for them.
5. **Show evidence:** run the stated checks, save outputs or recordings, and
   compare results with the milestone's exit condition before moving on.

This makes the Field Guide, the purchased ROS 2 course, the math refreshers
and the project roadmap one learning path. The guide assigns preparation and
resume points; the [roadmap](docs/roadmap.md) defines the Sentinel-R build
sequence, deliverables and evidence.

## Project progress

<!-- README_PROGRESS_START -->
**Sentinel-R implementation:** `░░░░░░░░░░` **0/8 milestones complete (0%)**

**Field Guide chapters:** `░░░░░░░░░░` **0/9 chapter checkpoints complete (0%)**

**Current stage:** Milestone 0 — ROS 2 workflow and interfaces.

**Current chapter:** Chapter 01 — Think in nodes, topics and tasks.

### Sentinel-R milestones

| Project milestone | Status |
| --- | --- |
| Foundation · ROS environment, course workspace and development guide | ✅ Complete |
| Milestone 0 · ROS 2 workflow and interfaces | ▶ Current |
| Milestone 1 · Robot description and first simulation | ◯ Planned |
| Milestone 2 · Differential drive and simulated hardware | ◯ Planned |
| Milestone 3 · Sensors, odometry and state estimation | ◯ Planned |
| Milestone 4 · Mapping, localization and Nav2 | ◯ Planned |
| Milestone 5 · RGB-D target localization | ◯ Planned |
| Milestone 6 · Active inspection mission | ◯ Planned |
| Milestone 7 · Evaluation and project handoff | ◯ Planned |

### Field Guide chapters

| Chapter | Checklist progress | Status |
| --- | ---: | --- |
| Chapter 01 · Think in nodes, topics and tasks | 20/35 (57%) | ▶ In progress |
| Chapter 02 · Describe the machine before driving it | 0/38 (0%) | ◯ Not started |
| Chapter 03 · Give every measurement a frame | 0/37 (0%) | ◯ Not started |
| Chapter 04 · Turn wheel speeds into robot motion | 0/39 (0%) | ◯ Not started |
| Chapter 05 · Treat sensor readings as evidence | 0/42 (0%) | ◯ Not started |
| Chapter 06 · Build a map, then navigate in it | 0/43 (0%) | ◯ Not started |
| Chapter 07 · Turn an image pixel into a 3D target | 0/39 (0%) | ◯ Not started |
| Chapter 08 · Move to improve the observation | 0/55 (0%) | ◯ Not started |
| Chapter 09 · Prove what the robot can do | 0/34 (0%) | ◯ Not started |

Progress synced from the field-guide GitHub account `@eqan` · 2026-12-25 UTC.
Chapter counts include saved study, course, build and evidence checkboxes. Individual checkmarks and quiz answers are not published.
<!-- README_PROGRESS_END -->

See [how to enable account-linked README syncing](docs/README.md#sync-chapter-progress-to-the-repository-readme).
See the [development roadmap](docs/roadmap.md) for study prerequisites,
implementation tasks, evidence to record and exit conditions for each stage.

## Current environment

- Host: Arch Linux
- ROS environment: Ubuntu 24.04 Distrobox container
- Container: `sentinel-ros2-jazzy`
- Prototype stack: ROS 2 Jazzy, Gazebo Harmonic, `ros2_control` and Nav2
- Optional extension: MoveIt 2 for a future pan-tilt camera or arm
- Shared project path: `/home/e/Sentinel-R`

The container keeps ROS dependencies separate from the rolling Arch host while
allowing normal access to the project files, desktop display and development
tools. Enter it with:

```bash
distrobox enter sentinel-ros2-jazzy
```

The ROS 2 Jazzy desktop stack, Gazebo Harmonic integration, `ros2_control`,
Nav2, SLAM Toolbox and MoveIt 2 are installed in the container. Keep all ROS
commands inside the container and keep the distribution-specific package names
consistent with Jazzy.

The verified environment reports `ROS_DISTRO=jazzy`, Gazebo Sim 8.15.0 and
the built `my_bot` course workspace. Gazebo GUI rendering works through the
host X11 display under DWM; windows appear on the current DWM tag as normal.

Use a fresh terminal for the cleanest host-to-container transition:

```bash
distrobox enter sentinel-ros2-jazzy
gz sim -g -v 4 empty.sdf
```

The shell setup clears stale host colcon variables and sources the workspace's
`setup.zsh`. If already inside the container, do not run `distrobox enter`
again; check `echo "$CONTAINER_ID"` and leave with `exit` when finished.

## Local ROS 2 Lab server

From inside the Jazzy container, connect the local course server with:

```bash
ros2lab connect
```

Useful variants are:

```bash
ros2lab connect --setup-only  # inspect the local server setup
ros2lab connect --port 7778   # use another local port
```

The connection is local to this machine and uses the configured
`ROS_DOMAIN_ID=100` and localhost-only DDS discovery.

## Field guide

The interactive learning guide is in [`docs/`](docs/). It moves from ROS 2
fundamentals through robot description, TF2, control, sensors, navigation,
perception, active inspection and evaluation.

Run it locally from the repository root:

```bash
python3 -m http.server 8000 --directory docs
```

Then open <http://localhost:8000>.

Each lesson should finish with a working Sentinel-R checkpoint, recorded
evidence and a clear resume point before moving to the next lesson.

Each expandable chapter starts with a rough sketch and questions, then guides
you through concepts, math and course material before asking you to refine the
exercise and build a matching Sentinel-R capability. Checkpoints list evidence
to save, first troubleshooting checks and a course resume point.

## Planned package structure

- `sentinel_description` — URDF/Xacro, meshes, joints and sensor frames
- `sentinel_simulation` — Gazebo Harmonic worlds, repeatable target scenes and ROS topic bridges
- `sentinel_interfaces` — shared target-observation and inspection action contracts
- `sentinel_bringup` — launch files, shared parameters and RViz setup
- `sentinel_control` — differential-drive and pan-tilt control
- `sentinel_state_estimation` — wheel odometry, IMU processing and fusion
- `sentinel_navigation` — Nav2 configuration, maps and costmaps
- `sentinel_perception` — RGB-D target detection and 3D localization
- `sentinel_inspection` — viewpoint selection, mission state and inspection records

The Jazzy container installation and initial course workspace are verified;
the next project step is to add the first Sentinel-R package and checkpoint.

## Support this project

Sentinel-R is free to read, run and learn from. If it helps you and you would
like to support more work like it, you can contribute here:

- **Patreon:** [patreon.com/eqan](https://patreon.com/eqan)
- **USDT (Tron, TRC20):** `TU9zwfEAMKYsg5LfR4FbZnBjhHmC5vmeEE`
- **USDT / ERC-20 tokens (Ethereum):** `0x0eb2ee8ab45635cc2aea598f9968a93c550450e9`
- **Bitcoin (BTC):** `1FkAiAAbEgb69gqrZtSr3Ew7dsnmTaUwen`

Send each coin only on its own network, and copy the address carefully:
crypto transfers cannot be reversed.
