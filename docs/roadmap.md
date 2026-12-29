# Sentinel-R development and study roadmap

This roadmap answers two questions at every project milestone: which Field
Guide chapters to finish first, and which lessons to study before building.
The primary simulation stack is the one already installed on this machine:
ROS 2 Jazzy, Gazebo Harmonic, `ros2_control` and Nav2 in the
`sentinel-ros2-jazzy` Distrobox. MoveIt 2 is optional for a later pan/tilt or
arm branch.

## How to use the roadmap

For each milestone, follow this loop:

1. Open the chapter and attempt each first-pass sketch before opening the
   explanations. Note guesses and questions; use the prompts only when you get
   stuck.
2. Study the concepts, math, linked lectures/videos and assigned ROS2Lab lesson.
   Return to the same exercise, refine it, and only then reveal its worked
   check. Compare units, signs and assumptions, not only the final answer.
3. Reproduce the small learning exercise in the course workspace and explain
   what the output means.
4. Build the Sentinel-R checkpoint in the named project package. If behavior
   differs, open the chapter's first-check troubleshooting list and isolate
   one cause at a time.
5. Save the listed evidence, explain the result against the chapter's exit
   condition, mark the checkpoint complete, and continue the Field Guide from
   the stated resume chapter.

Do not try to build every planned package at the beginning. Add a package when
the roadmap first calls for it. Keep the simulation working at every milestone.

## Simulated prototype target

The target is a simulation-only mobile inspection prototype in ROS 2 Jazzy and
Gazebo Harmonic. Its core path is a differential-drive base, 2D LiDAR mapping
and navigation, RGB-D target localization, and an inspection mission that can
change viewpoint. A colored object or fiducial is enough for the first target;
MoveIt and physical hardware are outside the required path.

The end-to-end acceptance scenario should use a repeatable Gazebo world with a
saved map and one target that is partly occluded from the initial viewpoint but
visible from at least one reachable alternative. The integrated launch should
start the world, robot, controllers, Gazebo-to-ROS bridges, localization/Nav2,
perception and inspection mission. The mission should navigate to another view,
consume a fresh observation, and record whether it met the inspection criterion
or why it stopped. It must handle navigation failure, cancellation and a
bounded retry limit rather than retrying forever.

Choose and document detection thresholds and pose-error tolerance when the
perception baseline is measured. Keep Gazebo ground truth out of runtime
decisions; use it only to evaluate estimated pose. The final evaluation should
replay the same world, map, initial pose, target and configuration for at least
five trials, save every outcome, then change one factor and compare.

## Foundation refresh path

Use these short refreshes just before the chapter that needs them. Start with
the chapter's hand exercise: if you can solve it and explain the units and
assumptions, move on. If you cannot, use the linked Khan Academy practice and
visual lesson, then solve the exercise again. This keeps the review tied to the
robot instead of turning it into a repeat of whole university courses.

1. **Vectors, trigonometry and coordinates — Chapters 02–03.** Review vector
   components, radians, sine/cosine, bases and matrix transformations with
   [Khan Academy Linear Algebra](https://www.khanacademy.org/math/linear-algebra),
   [Khan Academy Trigonometry](https://www.khanacademy.org/math/trigonometry)
   and the [3Blue1Brown linear algebra series](https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab).
   Use them to derive joint offsets and frame transforms before writing Xacro
   or relying on TF2.
2. **Mechanics and rotational motion — Chapters 02 and 04.** Refresh position,
   velocity, acceleration, forces, friction, torque and rotational inertia in
   [Khan Academy AP/College Physics 1](https://www.khanacademy.org/science/ap-college-physics-1).
   Focus on the motion, force and rotational-dynamics units; connect each
   quantity to the chassis, wheel radius, mass and Gazebo inertia values.
3. **Rates, integration and differential equations — Chapter 04.** Use
   [Khan Academy Calculus 1](https://www.khanacademy.org/math/calculus-1) for
   derivatives and accumulated change, then its
   [first-order differential equations course](https://www.khanacademy.org/math/differential-equations/first-order-differential-equations)
   for slope fields and Euler's method. Revisit the
   [3Blue1Brown calculus series](https://www.youtube.com/playlist?list=PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr)
   for visual intuition. Work from continuous motion equations to one small
   numerical update before tuning a controller or odometry integration.
4. **Probability, statistics and uncertainty — Chapters 05, 06 and 09.** Use
   [Khan Academy Statistics and Probability](https://www.khanacademy.org/math/statistics-probability)
   to refresh distributions, expected value, variance, conditional
   probability and confidence intervals. Pair it with the chapter's
   [Bayes visual lesson](https://www.khanacademy.org/math/probability/probability-and-combinatorics-topic/probability_combinatorics/v/bayes-theorem-visualized)
   and Cyrill Stachniss's estimation/SLAM lectures. Apply the ideas to noisy
   sensors, map cells, localization and repeated robot trials.
5. **Discrete search and data structures — Chapter 06; reuse the graph/state
   vocabulary in Chapter 08.** Before using
   a Nav2 planner, work through the interactive
   [Red Blob Games A* guide](https://www.redblobgames.com/pathfinding/a-star/introduction.html)
   and its [implementation companion](https://www.redblobgames.com/pathfinding/a-star/implementation.html).
   Trace the frontier, visited set and parent map; compare a FIFO queue for
   breadth-first search with a priority queue for Dijkstra/A*.
6. **ROS communication and timing — Chapter 01.** After the course's graph and
   interface lessons, use the ROS 2 Jazzy guides to
   [Quality of Service](https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Quality-of-Service-Settings.html)
   and [executors](https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Executors.html)
   to connect reliability, durability and queue depth to sensor streams, and
   callback scheduling to how nodes process distributed messages.

The chapter cards contain these links beside the exact math topic, a small
hand exercise, the matching ROS2Lab lesson and the Sentinel-R build
checkpoint. Use the external resources to understand and practice the model;
then use the Jazzy course/docs and the project task to connect it to ROS 2.

## Video library

These videos are assigned below by milestone; the descriptions say what to
watch for. Some videos use a different robot or older ROS release. Learn the
concepts, but keep the project commands and package versions on Jazzy.

- [Articulated Robotics: mobile robot project playlist](https://www.youtube.com/playlist?list=PLunhqkrRNRhYAffV8JDiFOatQXuU-NnxT) — beginner-friendly end-to-end mobile robot concepts; adapt old commands to Jazzy.
- [ROS 2 Jazzy mobile robot in Gazebo and Python](https://www.youtube.com/watch?v=campHHAPtyg) — package, robot, simulator and ROS/Gazebo communication walkthrough.
- [ROS 2 Jazzy TF2 frame broadcaster](https://www.youtube.com/watch?v=lEsy15oC4rM) — frame tree, transforms and broadcaster concepts.
- [ROS 2 Jazzy ros2_control from scratch](https://www.youtube.com/watch?v=uaF3Sx1JKzY) — controller manager, interfaces, URDF and controller configuration.
- [ROS 2 Jazzy SLAM with Gazebo and slam_toolbox](https://www.youtube.com/watch?v=TL_UyEli0FE) — map generation and saving.
- [ROS 2 Jazzy autonomous navigation with Nav2](https://www.youtube.com/watch?v=YzTMROP4qos) — localization, Nav2 configuration and goal execution.
- [MoveIt 2 Setup Assistant, ROS 2 Jazzy](https://www.youtube.com/watch?v=eWbAi8HUdE8) — optional pan-tilt/manipulator planning branch; not needed for mobile navigation.

## Readable companions and how they fit

Use these readings to make the ideas easier to absorb before working through
configuration details. They complement the milestone work.

- **Main hands-on course — [ROS 2 Jazzy: Zero to MoveIt 2](https://www.ros2lab.com/zero-to-moveit2.html).** You already have `ros2lab connect` working. The Field Guide assigns lessons against the published syllabus: Level 1 covers ROS interfaces (actions are introduced in 1.2.2; an action server/client is optional in module 1.11); Level 2 covers robot geometry, TF, Gazebo and the first drive; optional Level 2B covers SLAM and Nav2; Level 3 covers `ros2_control`; Level 4 covers MoveIt for the course's arm. Arm lessons are a separate Sentinel-R branch unless you add a pan-tilt or manipulator. The course targets Jazzy/Harmonic and checks the lab work. Sentinel-R adds robot-specific configuration, RGB-D geometry, EKF design and active target inspection.
- **Best written build narrative — [Building a Robot in ROS 2 From Scratch, Part 1](https://medium.com/@affan905/building-a-robot-in-ros-2-from-scratch-part-1-the-chassis-the-wheels-and-a-fight-with-gazebo-2c859b03a119), by Affan.** This series targets Jazzy and Gazebo Harmonic and builds gradually from the robot model through sensors and mapping. The opening article lays out an eight-part plan; follow the Medium series links as later parts are published. Read alongside Milestones 1–5. It initially uses Gazebo's own differential-drive system, so use it for modeling and simulation concepts, then follow the ROS2Lab `ros2_control` lessons for Sentinel-R's drive architecture.
- **Short SLAM explainer — [SLAM in ROS2](https://medium.com/@sadhanasharma0026/slam-in-ros2-7a4b5207628f), by Sadhana Sharma.** Read before Milestone 4 for the map, localization and TF relationship plus common debugging checks. The example commands use Humble paths; use the concepts and follow Jazzy commands/configuration for this project.
- **Math and robotics visuals — [Professor Olivier Kermorgant's teaching page](https://pagesperso.ls2n.fr/~kermorgant-o/teaching.html).** The chapter cards link his ROS 2 slides, 3D manipulator geometry and mobile-robot control/planning slides where they fit. His [Vision for Robotics reading list](https://pagesperso.ls2n.fr/~kermorgant-o/teaching.html) points to Richard Szeliski's computer-vision text and James Hays's visual lecture material.
- **Math intuition — [Khan Academy's unit-circle lesson](https://www.khanacademy.org/math/trigonometry/v/unit-circle-definition-of-trig-functions-1), [3Blue1Brown's linear algebra](https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab), [calculus](https://www.youtube.com/playlist?list=PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr) and [Bayes theorem](https://www.youtube.com/watch?v=HZGCoVF3YvM), [Modern Robotics videos](https://modernrobotics.northwestern.edu/nu-gm-book-resource/) and [Cyrill Stachniss's mobile-robot lectures](https://www.ipb.uni-bonn.de/online-training-robotics/index.html).** Use these for angles, vectors, transformations, rates, uncertainty, filtering and mapping. For experiment results, the chapter cards link an accessible variance/stdev explanation and put RMSE directly beside the project checkpoint.
- **University robotics lectures — [Princeton ROB 345/549: Introduction to Robotics](https://irom-lab.princeton.edu/intro-to-robotics/).** The public course page provides lecture videos, slides, notes and assignments. Use Lectures 2 and 13 for graph planning and occupancy-grid SLAM; 7–8 for feedback control; 10–12 for filtering; 9 for optical flow; and 18, 21–23 as optional robot-learning, vision-language-action, agentic-robot and safety material. Lecture 22 is a current agentic-robotics lecture; pair it with the KnowNo paper, *Robots That Ask for Help*, for uncertainty and human clarification. The course uses Crazyflie quadrotor and robot-learning examples and assumes multivariable calculus, linear algebra, probability and differential equations, so take selected concepts and adapt them to Sentinel-R's mobile base and ROS 2 interfaces.
- **Extra plain-language background — [Articulated Robotics: Build a Mobile Robot with ROS](https://articulatedrobotics.xyz/tutorials/mobile-robot/project-overview/).** This written-and-video series explains the mobile-robot story, including simulation, sensors, mapping and navigation. Its examples use an older ROS/Gazebo setup; use it for concepts and use this roadmap for Jazzy implementation details.

For each topic, use the in-chapter order: ROS2Lab lesson → math/visual source
→ official Jazzy documentation → Sentinel-R checkpoint. Level 2B's optional
lessons introduce SLAM and Nav2; Sentinel-R adds the project-specific mapping,
navigation and inspection configuration. The chapter cards distinguish those
course lessons from extensions such as EKF state estimation, RGB-D geometry
and active target inspection. Use Princeton and other university lectures to
fill theory gaps or explore advanced methods; keep ROS2Lab and the Jazzy docs
as the implementation references for this project.

## Course lesson map by Field Guide chapter

This map follows ROS2Lab's current published syllabus and the saved Level 1
outline. Level 1 now has 23 lessons: modules 1.1–1.10 contain 15 core lessons,
and module 1.11 contains 8 optional lessons. Its lesson IDs use three parts,
such as 1.9.2; older references such as 1.18–1.22 are obsolete. Level 2B's
SLAM and Nav2 lessons are optional extensions of the mobile-robot course track.

| Field Guide chapter | ROS2Lab lessons to study before building | Math and visual preparation | Course resume after the project checkpoint |
| --- | --- | --- | --- |
| 01 ROS 2 graph | Level 1 modules 1.1–1.8: graph, package/node, topics, services, interfaces, parameters and launch; optional Level 2 lesson 2.G1 for QoS | Professor Olivier Kermorgant's ROS 2 slides; graph/data-flow reasoning | Module 1.9 capstone (1.9.1–1.9.3), then 1.10.1 preview; module 1.11 is optional Go deeper material |
| 02 Robot model | Level 2 lessons 2.1–2.12: frames, URDF, Xacro, Gazebo, inertia/collision and spawn | Kermorgant manipulator geometry slides; 3Blue1Brown vectors/matrices; unit-circle and inertia intuition | Complete Field Guide Chapter 03, then resume at 2.13 |
| 03 Frames | Review Level 2 lessons 2.1–2.2b and 2.3–2.9: TF, rotations, URDF origins and `robot_state_publisher` | Kermorgant manipulator slides; Modern Robotics Chapter 3; transform composition and inversion | Resume at 2.13: DiffDrive, bridge and teleoperation |
| 04 Drive | Level 2 lessons 2.13, 2.13b–2.16b, then Level 3 lessons 3.1–3.6b: differential drive and `ros2_control`; optional G7 projects and 3.12 PID tuning | Kermorgant mobile-robot slides; Princeton Lectures 7–8 for feedback control; Modern Robotics Chapter 13; derive wheel kinematics, pose integration and PID error | 2.20 inspection-cart project is optional. Level 2 arm lessons 2.17–2.19 and Level 3 arm lessons 3.7–3.9b are required for their level certificates but can be deferred for the mobile-base path; Level 3 lessons 3.10–3.15 are optional |
| 05 Sensors | Review 2.15, 2.16b and 3.6b; optional 1.11.6 bags and Level 2 project 2.20 | Princeton Lectures 10–12 and Stachniss Kalman/EKF lecture; variance, bias, covariance and sensor-fusion intuition | The course covers LiDAR and motion/odometry checks, but not IMU fusion/EKF; continue with the linked estimation sources |
| 06 Navigation | Revisit 2.13–2.16b and optional 2.20; Level 2B lessons 2.22–2.29 cover SLAM and Nav2 | Princeton Lectures 2 and 13 for graph planning and occupancy-grid SLAM; Stachniss mobile-robot lectures; occupancy grids, localization and path costs; Nav2 docs | Continue through the optional Level 2B mapping and navigation lessons; defer the Level 3 arm branch while building the mobile base |
| 07 Camera | Revisit 2.1–2.2b and 2.7–2.15 for frames, robot model and simulated sensors; optional Level 2 Go deeper G8 and Level 4 lesson 4.15 add sensor/perception examples; RGB-D projection remains an extension | Princeton Lecture 9 on optical flow; Kermorgant's Vision for Robotics references; Szeliski; pinhole projection and back-projection | Continue with camera geometry; Level 4 is only needed for moving pan-tilt/arm planning |
| 08 Active inspection | Optional 1.11.2–1.11.3 for ROS actions; 2.27–2.28 for Nav2 goals and fault handling; Level 4 4.1–4.11 only for pan-tilt/arm | Kermorgant mobile-robot planning slides; viewpoint scoring, information gain and action state machines; optional Princeton Lectures 18, 21–23 for VLA/world-model/agentic-robot research and safety | The course supplies ROS actions and Nav2 navigation, while target-driven active inspection is a Sentinel-R extension; for pan-tilt return to Levels 3–4 |
| 09 Evaluation | Optional 1.11.6 bags and 1.11.8 tests; use 2.16b and 3.6b for motion/odometry comparison | Residuals, RMSE, success rate and spread across repeated trials; Stachniss mobile-robot material | Finish deferred course content as desired; Level 2 project 2.20, Level 3 project 3.10 and Level 4 project 4.12 are optional |

The lesson IDs below each Level 1 module use the three-part form, such as
1.9.2; Levels 2–5 retain their lesson IDs (including lettered additions such
as 2.13b and 3.6b). The chapter cards link to the ROS2Lab syllabus and show the
next useful course point after the Sentinel-R checkpoint. Some arm lessons are
core to their course certificates but may be deferred on the mobile-base path.

<a id="sentinel-r-module-0"></a>
## Milestone 0 — ROS 2 workflow and interfaces

**Study first:** Field Guide Chapter 01, “Think in nodes, topics and tasks.”

**Learn:** Nodes, topics, services, actions, parameters, packages, workspaces,
launch files, command-line introspection and Python/C++ package structure.

**Watch:** Start the Articulated Robotics playlist at its ROS basics and
workspace episodes. Use the [official Jazzy tutorials](https://docs.ros.org/en/jazzy/Tutorials.html)
for the ordered CLI, package, publisher/subscriber, service, action and launch
exercises.

**Build:** Create the workspace and `sentinel_bringup`. Run a small status node
and a command node; keep robot behavior out of these nodes for now.

**Evidence / exit condition:** Build with `colcon`; launch both nodes; inspect
them with `ros2 node list`, `ros2 topic list`, `ros2 topic echo` and
`ros2 node info`. Explain why a sensor stream is a topic, a short query is a
service, and a long-running goal is an action.

**Resume at:** Chapter 02. Keep Chapter 01 concepts available as you add nodes.

<a id="sentinel-r-module-1"></a>
## Milestone 1 — Robot description and first simulation

**Study first:** Chapters 02 and 03: robot model, links/joints, URDF/Xacro,
visual/collision/inertial geometry, RViz, Gazebo and coordinate frames.

**Watch:** The Articulated Robotics modeling/simulation episodes, then the
[Jazzy mobile robot Gazebo walkthrough](https://www.youtube.com/watch?v=campHHAPtyg).
Use the [Jazzy URDF tutorial](https://docs.ros.org/en/jazzy/Tutorials/Intermediate/URDF/URDF-Main.html)
and [Gazebo Harmonic tutorials](https://gazebosim.org/docs/harmonic/tutorials/).

**Build:** Create `sentinel_description` with a chassis, two driven wheels, a
caster, LiDAR and camera frames. Create `sentinel_simulation` for the Harmonic
world files and repeatable scene assets. Launch the model in that world and
publish it to RViz with `robot_state_publisher`.

**Evidence / exit condition:** The same model appears in Gazebo and RViz;
collision geometry does not snag the floor; wheel axes and sensor locations
are correct. Capture a screenshot and save the URDF/Xacro and world files.

**Resume at:** Chapter 03 if any frame is wrong; otherwise Chapter 04.

<a id="sentinel-r-module-2"></a>
## Milestone 2 — Differential drive and simulated hardware

**Study first:** Chapter 04, plus the relevant parts of Chapters 02–03. Learn
differential-drive kinematics, wheel radius/separation, joint command/state
interfaces, controller manager, `diff_drive_controller`, and the Gazebo
`gz_ros2_control` connection.

**Watch:** The [Jazzy ros2_control tutorial](https://www.youtube.com/watch?v=uaF3Sx1JKzY),
then the mobile-base control section of the
[Gazebo mobile robot video](https://www.youtube.com/watch?v=campHHAPtyg).
Follow the Jazzy [ros2_control documentation](https://control.ros.org/jazzy/)
and its [Gazebo integration demos](https://control.ros.org/jazzy/doc/gz_ros2_control/doc/index.html).

**Build:** Add `sentinel_control`. Configure the simulated hardware interface,
`joint_state_broadcaster` and `diff_drive_controller`; expose a consistent
`/cmd_vel` input and `/odom` output. Start with teleoperation before adding
autonomy.

**Evidence / exit condition:** `ros2 control list_controllers` shows active
controllers; a forward command moves straight; a yaw command turns the robot;
wheel signs, odometry direction and measured wheel separation are correct.
Record a short run and the controller configuration.

**Resume at:** Chapter 05.

<a id="sentinel-r-module-3"></a>
## Milestone 3 — Sensor topics, odometry and state estimation

**Study first:** Chapters 03 and 05. Learn sensor message types, timestamps,
covariance, wheel odometry, IMU axes/bias, `robot_localization` EKF concepts,
and the `map → odom → base_link → sensor` transform chain.

**Watch:** Revisit the sensor and TF parts of the Articulated Robotics
playlist and the [Jazzy TF2 video](https://www.youtube.com/watch?v=lEsy15oC4rM).
Use the official Jazzy [TF2 tutorials](https://docs.ros.org/en/jazzy/Tutorials/Intermediate/Tf2/Tf2-Main.html)
and [sensor message definitions](https://docs.ros.org/en/jazzy/p/sensor_msgs/).
Follow the Gazebo Harmonic [ROS 2 integration guide](https://gazebosim.org/docs/harmonic/ros2_integration/)
to understand the `ros_gz_bridge` message path.

**Build:** Add simulated LiDAR and IMU to `sentinel_description`. Configure
`ros_gz_bridge` mappings in `sentinel_simulation` so the Gazebo sensor topics
and timestamps reach ROS; wheel state and odometry come through the simulated
`ros2_control` setup. Add `sentinel_state_estimation` for odometry validation
and, once raw data is understood, sensor fusion.

**Evidence / exit condition:** `ros2 topic echo` shows correctly stamped scans,
IMU and joint states. `view_frames` and RViz show a connected TF tree. Compare
estimated pose to Gazebo ground truth on a repeatable straight path and turn;
save a rosbag and a plot.

**Resume at:** Chapter 06.

<a id="sentinel-r-module-4"></a>
## Milestone 4 — Mapping, localization and Nav2

**Study first:** Chapter 06 and revisit Chapter 04 for velocity control and
Chapter 05 for odometry/TF. Learn occupancy maps, SLAM Toolbox, saved-map
localization, costmaps, planner/controller servers, behavior trees and action
goals.

**Watch:** The [Jazzy SLAM mapping video](https://www.youtube.com/watch?v=TL_UyEli0FE),
then [Jazzy Nav2 autonomous navigation](https://www.youtube.com/watch?v=YzTMROP4qos).
Use the official [Jazzy Nav2 docs](https://docs.nav2.org/), beginning with
getting started and navigation concepts. Confirm any launch commands against
the Jazzy version.

**Build:** Add `sentinel_navigation`. First map a small Gazebo world with
teleoperation and save the map. Then localize against it and configure Nav2
for Sentinel-R's footprint, LiDAR, odometry and controller.

**Evidence / exit condition:** After restarting simulation, load the saved
map, set an initial pose and send a navigation goal. The robot reaches at
least three goals and avoids a blocked route. Save the map, parameters,
screenshots of costmaps and a rosbag of a successful and failed run.

**Resume at:** Chapter 07.

<a id="sentinel-r-module-5"></a>
## Milestone 5 — RGB-D target localization

**Study first:** Chapters 03, 05 and 07. Learn camera intrinsics, depth units,
optical frame conventions, pixel-to-3D projection, TF2 transforms and
visualization markers. Object detection can begin with a colored target or
fiducial before adding a learned model.

**Watch:** Continue the camera/perception material in the mobile robot
playlist. Work through OpenCV's [camera calibration reference](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html)
and use the Gazebo camera sensor tutorial for simulated RGB and depth.
Use the [Gazebo Harmonic sensor tutorials](https://gazebosim.org/docs/harmonic/sensors/)
for simulated camera output.

**Build:** Configure the Gazebo-to-ROS camera data path for RGB, aligned depth
and CameraInfo. Before coding the detector, define the shared
`TargetObservation` contract in `sentinel_interfaces` (timestamp/frame, target
identity, estimated 3D position, confidence and uncertainty). Then add
`sentinel_perception`; detect one simple target, convert its pixel and depth
into a 3D point, transform it into `base_link` and `map`, and publish a marker
and typed observation.

**Evidence / exit condition:** The marker overlays the target in RViz and
matches its known simulated pose within a documented tolerance. Record the
image, depth, frame IDs, target estimate and ground-truth error.

**Resume at:** Chapter 08.

<a id="sentinel-r-module-6"></a>
## Milestone 6 — Active inspection mission

**Study first:** Chapters 01, 03, 06, 07 and 08. Learn action clients,
behavior-tree structure, target state, candidate viewpoints, line-of-sight and
mission recovery. Start with a transparent score and a few candidate poses;
avoid machine learning until the baseline works.

**Watch:** Review the Nav2 video sections on goal execution and recovery, then
the official [Nav2 behavior-tree guide](https://docs.nav2.org/behavior_trees/index.html).
If the camera has a motorized pan/tilt, study the
[MoveIt 2 Jazzy Setup Assistant video](https://www.youtube.com/watch?v=eWbAi8HUdE8)
and official [MoveIt 2 tutorials](https://moveit.picknik.ai/main/doc/tutorials/tutorials.html).
MoveIt is an optional camera-joint branch; mobile-base viewpoints use Nav2.

**Build:** Add `sentinel_inspection`. Track target pose, class, confidence,
uncertainty and inspection status. Define an `InspectTarget` action contract in
`sentinel_interfaces` with progress, cancellation and explicit terminal
outcomes. Generate safe candidate viewpoints, score them, send Nav2 goals,
consume fresh observations and decide whether to accept, retry or report
insufficient evidence.

**Evidence / exit condition:** In a world with one partially occluded target,
Sentinel-R chooses another reachable viewpoint, improves or rejects the
observation, and records the reason for its decision. Show the mission state
transitions and final inspection record.

**Resume at:** Chapter 09.

<a id="sentinel-r-module-7"></a>
## Milestone 7 — Evaluation and project handoff

**Study first:** Chapter 09. Learn rosbag recording/playback, repeatable
scenarios, baselines, precision/recall, navigation success, localization error,
inspection time and honest reporting of failures.

**Watch:** Revisit only the videos relevant to a failed subsystem. Use the
official Jazzy [rosbag tutorial](https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Recording-And-Playing-Back-Data/Recording-And-Playing-Back-Data.html)
and Nav2 metrics/configuration docs as needed.

**Build:** Add one integrated simulation launch/configuration preset in
`sentinel_bringup` that starts the world, robot, bridges, controllers,
localization/Nav2, perception and inspection mission from a documented command.
Add a report under
`sentinel_inspection` or a dedicated evaluation folder. Run the same scenario
at least five times, then change one factor and repeat.

**Evidence / exit condition:** A report includes configuration, map, target
locations, metrics, representative evidence, all trial outcomes and known
limitations. Another person can replay the rosbag and reproduce a run.

## At-a-glance chapter gates

| Project component | Finish these chapters before implementation | Main deliverable |
| --- | --- | --- |
| Workspace and bringup | 01 | Buildable workspace and launchable nodes |
| `sentinel_description` | 02–03 | Valid robot model, frames and first Gazebo spawn |
| `sentinel_simulation` | 02, 05–08 | Repeatable Harmonic world, target scene and ROS topic bridges |
| `sentinel_interfaces` | 01, 07–08 | Typed target observation and inspection action contracts |
| `sentinel_control` | 02–04 | Teleoperated differential drive with odometry |
| `sentinel_state_estimation` | 03–05 | Valid sensor data, TF and fused state |
| `sentinel_navigation` | 03–06 | Saved map, localization and navigation goals |
| `sentinel_perception` | 03, 05, 07 | Target detection with a 3D map-frame pose |
| `sentinel_inspection` | 01, 03, 06–08 | Navigate, re-observe and record inspection result |
| Evaluation | 01–09 | Repeatable tests and evidence report |

Chapters 01–09 remain a sequential learning path. The gates above identify
the minimum knowledge to start a component; later chapters can be completed
before or alongside implementation when the project needs them.
