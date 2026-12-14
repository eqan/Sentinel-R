<!-- note-meta
{
  "id": "ch01-ex1-first-pass",
  "title": "Module 1 · Exercise 1: First-pass system sketch",
  "owner": "eqan",
  "exerciseId": "ch01-s01-mental-model",
  "chapter": "01",
  "pass": "first-pass",
  "kind": "first-pass",
  "created": "2026-12-07"
}
-->

# Module 1 · Exercise 1: First-pass system sketch

These are the original rough notes, recorded before the ROS 2 lessons. Keep them as the first pass; add revisions separately so the learning progress stays visible.

## Original notes

```text
1. Running Parts: Sensors, Camera, LiDAR[inputs], 2. Decision Making Parts: Similar instruction processing mechanism as a CPU, Open CV & other similar software help on decision making, 3. Responsibilities: LiDAR creates a visual  mesh to analyse the environment on the bases of depths, distance & other factors, Camera: Using 2D image it exapulates other information & through CV it can make effective decision, 4. Continuous Stream Info: From the above we recieve continuous stream of info to make effective decisions, 5. Even when a task is requested: 1. When a task is requested we utilise, the available information such as current posture etc alongside surrounding information using the tools we have, to see whether the requested user information is feasible or not
```

## Initial assessment

You have the main system-level idea: sensors provide ongoing observations, and a requested task should be considered in light of the robot’s current state and its surroundings. You are also starting to separate sensing from decision-making, which is useful for the sketch.

## Suggestions to refine the mental model

- **Separate physical devices from running software.** The camera and LiDAR are sensors. A driver is the software that reads each device and publishes its data; that driver can be represented as a running ROS 2 node.
- **A LiDAR usually measures ranges; it does not automatically create a mesh.** A 2D LiDAR commonly produces a scan, while a 3D LiDAR commonly produces a point cloud. Mapping software can combine those measurements with the robot’s estimated motion to build a map. A mesh is only one possible later representation.
- **A regular camera provides image pixels, not distance by itself.** A depth camera, stereo pair, motion across frames, or another source of depth can help estimate 3D location. OpenCV is a library of vision tools; a perception program uses such tools to produce observations, while mission logic decides what action to take.
- **“Feasible” can mean several things.** Can the target be detected? Is the requested place reachable? Is the route safe? A mission can request navigation, and the navigation system can report progress and whether it succeeded, failed, or was canceled.
- **Clarify “current posture.”** For this robot, you probably mean its estimated position and orientation, together with the coordinate frame those values use.

## Questions for your next pass

1. Which boxes in your sketch are hardware, and which are software that runs as ROS 2 nodes?
2. What raw information comes from the camera and LiDAR before software interprets it?
3. What does the robot need to know about itself and the environment before deciding whether to attempt a requested inspection?
4. Which part makes the mission decision, and which part carries out navigation and reports its outcome?
5. Which data flows continuously, and which communication happens once for a requested task?

For the refined sketch, draw your own boxes and arrows. Label guesses as assumptions and leave unresolved details as **TBD**; then compare your second pass with the module’s worked check.
