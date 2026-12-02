# Sentinel-R

Sentinel-R is a learning and build project for an autonomous inspection robot.
The project combines a chapter-based field guide with incremental ROS 2
implementation checkpoints.

## Current environment

- Host: Arch Linux
- ROS environment: Ubuntu 24.04 Distrobox container
- Container: `sentinel-ros2-jazzy`
- Target stack: ROS 2 Jazzy, Gazebo Harmonic, `ros2_control`, Nav2 and MoveIt 2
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

## Planned package structure

- `sentinel_description` — URDF/Xacro, meshes, joints and sensor frames
- `sentinel_bringup` — launch files, shared parameters and RViz setup
- `sentinel_control` — differential-drive and pan-tilt control
- `sentinel_state_estimation` — wheel odometry, IMU processing and fusion
- `sentinel_navigation` — Nav2 configuration, maps and costmaps
- `sentinel_perception` — RGB-D target detection and 3D localization
- `sentinel_inspection` — viewpoint selection, mission state and inspection records

The ROS workspace will be added once the Jazzy container installation is
verified.
