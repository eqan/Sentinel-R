<!-- note-meta
{
  "id": "ch01-umd-exercise-01-handwritten-graph-review",
  "title": "University of Maryland · Exercise 1: Sketch feedback",
  "kind": "Sketch feedback",
  "owner": "eqan",
  "exerciseId": "umd-enpm702-exercise-01-conceptual-ros2-graph",
  "chapter": "01",
  "pass": "review",
  "created": "2026-12-15"
}
-->

# University of Maryland · Exercise 1: Handwritten sketch feedback

Review of the handwritten A–D graph against the [University of Maryland Exercise 1 instructions](https://enpm702-fall-2025-ros.readthedocs.io/en/latest/lecture10/exercises.html#exercise-1-conceptual-ros-2-graph-nodes-topics-messages).

## What the exercise asks for

The exercise names four responsibilities: read wheel encoders and publish odometry; receive velocity commands and drive motors; provide teleoperation; estimate pose from odometry and an IMU. It asks for node boxes, named topic arrows, message types where possible, publisher/subscriber and flow labels, plus a short explanation of why modularity helps.

## Assessment of my A–D sketch

### A → B: `nav_msgs/msg/Odometry`

**Assessment:** This direction and receiver do not fit the stated roles. B subscribes to velocity commands; the exercise does not say it subscribes to odometry.

**Revise:** Remove this edge. B gets its motion request from C. Its motor output goes through a hardware/controller interface, not an odometry topic.

### A → D: `nav_msgs/msg/Odometry`

**Assessment:** This connection is sound: A publishes wheel odometry and D uses odometry to estimate pose.

**Revise:** Keep it. Add a topic name such as `/odom_raw` and classify it as a repeating sensor/state stream.

### B → C: `geometry_msgs/Twist`

**Assessment:** The direction is reversed, and the ROS 2 type spelling is incomplete. A teleop node creates the command; the base controller receives it.

**Revise:** Reverse to C → B and write `/cmd_vel · geometry_msgs/msg/Twist` (or use `TwistStamped` only if the chosen controller expects it). Classify it as command-like.

### D → C, unlabeled

**Assessment:** This could make sense if C also displays pose/telemetry, but that behavior is not stated. The topic, message type, and reason are missing.

**Revise:** Label it as an optional pose-display subscription, or show D's estimate going to a clearly marked pose consumer outside this exercise. State which assumption you chose.

### “Publishes” arrow into A

A label by itself is not a topic connection, and no publisher is identified. Remove it. Mark A as publisher on its outgoing odometry edge and identify the subscriber on that same edge.

Your boxes already capture the four requested functions. The main correction is to follow who creates each piece of data: C creates velocity commands, A creates odometry, the IMU supplies inertial data, and D creates a fused pose estimate.

<!-- pdf:pagebreak -->

## Inputs and outputs to account for

- **A, wheel odometry:** reads encoder values from the wheel/controller hardware interface and publishes a named odometry topic, for example `/odom_raw` with `nav_msgs/msg/Odometry`.
- **C, teleoperation:** publishes a command topic, for example `/cmd_vel` with `geometry_msgs/msg/Twist`.
- **B, base controller:** subscribes to `/cmd_vel`, then sends wheel-level commands through its motor or `ros2_control` interface. Unless you add a separate motor-driver node, draw this hardware boundary as an interface, not as a ROS topic.
- **IMU source:** include an IMU node/source that publishes a stream such as `/imu/data` with `sensor_msgs/msg/Imu`; D subscribes to it.
- **D, pose estimator:** subscribes to A's odometry and the IMU stream, then publishes an estimated-pose stream. The exercise does not prescribe the output topic/message type. Choose one and mark it as your design assumption; `nav_msgs/msg/Odometry` or `geometry_msgs/msg/PoseWithCovarianceStamped` can represent a pose estimate.

If you retain D → C, explain that the teleop interface also subscribes to the pose estimate to display robot status. If C only sends keyboard/joystick commands, it should not subscribe to D in this sketch; use an explicitly named external pose consumer instead, or leave the estimate output consumer outside the requested graph.

## A scaffold for the redraw

Use this to check arrow directions; add your own topic names and decide whether the optional pose display belongs in your system.

```mermaid
flowchart TB
    C["C: teleoperation"]
    B["B: base controller"]
    MOTORS["Motor hardware"]
    ENC["Wheel encoders"]
    A["A: odometry publisher"]
    IMU["IMU source"]
    D["D: pose estimator"]
    POSE["Pose display / consumer"]

    C -->|"/cmd_vel · Twist"| B
    B -.->|"hardware interface"| MOTORS
    ENC -.->|"hardware interface"| A
    A -->|"/odom_raw · Odometry"| D
    IMU -->|"/imu/data · Imu"| D
    D -->|"estimated pose · type TBD"| POSE
```

The last arrow is an explicit design choice because the exercise names the estimator but does not identify who consumes its result. You can replace `POSE` with C if you state that C displays pose feedback.

<!-- pdf:pagebreak -->

## Topic classification

- **`/cmd_vel` — C publishes, B subscribes:** Command-like; repeated while teleoperation is active.
- **`/odom_raw` — A publishes, D subscribes:** Sensor/state-like; repeated as encoder odometry updates.
- **`/imu/data` — IMU source publishes, D subscribes:** Sensor-like; repeated at the IMU rate.
- **Estimated pose — D publishes, chosen pose consumer subscribes:** Sensor/state-like; repeated as the estimate updates.

The controller-to-motor and encoder-to-A paths are hardware interfaces in this four-node sketch, not ROS topic arrows. If you decide to model a motor driver as its own ROS node, add that node and name the topic or service you intend it to use.

## Finish the written deliverables

For the graph, ensure every topic has a name, message type when known, arrow direction, publisher, subscriber, and flow classification. For the 4–6 sentence paragraph, explain in your own words:

1. How separate nodes let you inspect a fault at the teleop, controller, odometry, or estimator boundary.
2. How replacing teleoperation with Nav2 can preserve the controller's command interface.
3. How a simulated base can replace real hardware behind the controller interface.
4. What must remain compatible when swapping a node: topic names, message types, and expected behavior.

## Questions to answer before calling the diagram complete

1. Why does the command arrow begin at C rather than B?
2. Which exact nodes publish and subscribe to `/odom_raw`?
3. What additional input must reach D for its stated function to be possible?
4. Does C really display pose feedback, or did I draw D → C only to connect the boxes?
5. Which arrows are ROS topics, and which cross a hardware interface?
