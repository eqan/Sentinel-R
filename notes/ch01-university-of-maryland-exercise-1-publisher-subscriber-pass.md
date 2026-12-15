<!-- note-meta
{
  "id": "ch01-university-of-maryland-exercise-1-publisher-subscriber-pass",
  "title": "University of Maryland · Exercise 1: Publisher/subscriber pass",
  "kind": "second-pass",
  "owner": "eqan",
  "exerciseId": "umd-enpm702-exercise-01-conceptual-ros2-graph",
  "chapter": "01",
  "pass": "second-pass",
  "created": "2026-12-15",
  "createdAt": "2026-12-15T00:58:54+00:00"
}
-->

# University of Maryland · Exercise 1: Publisher/subscriber pass

**Note type:** Second pass  
**Exercise pass:** second-pass

This pass checks the five answers against the [University of Maryland Exercise 1 instructions](https://enpm702-fall-2025-ros.readthedocs.io/en/latest/lecture10/exercises.html#exercise-1-conceptual-ros-2-graph-nodes-topics-messages). The exercise requires named topic arrows, message types where possible, publishers, subscribers, and a sensor-like or command-like classification for each topic.

## Your answers and the role corrections

### 1. Velocity command publisher and subscriber

**Your answer:** B publishes velocity commands, and the wheel encoders subscribe.

**Correction:** **C publishes** the velocity command; **B subscribes** to it. The wheel encoders do not subscribe to that command. They provide wheel-motion feedback to A, typically across a hardware/state interface in this model.

Think of the direction as “who creates this information?” The teleoperation interface creates the requested body velocity. B receives that request and turns it into wheel or motor commands.

### 2. Encoder path

**Your answer:** The path from the wheel encoders to A is a ROS topic.

**Correction:** For the exercise as written, treat the encoders as hardware read by A. That input is a hardware/state interface, not automatically a ROS topic. It becomes a ROS topic only if you add a separate encoder-driver node that publishes encoder data and A subscribes to that named topic.

### 3. What B does

**Your answer:** B generates velocity commands based on C’s inputs.

**Correction:** C generates the velocity command. B receives it and generates the lower-level wheel/motor commands. Keep the two command levels distinct:

- **Body velocity request:** C → B, a ROS topic.
- **Wheel or motor actuation:** B → motor/controller hardware interface, unless your design adds a separate ROS motor-driver node.

In the Jazzy project implementation, `diff_drive_controller` receives body velocity and writes wheel velocity through command interfaces. It can also calculate and publish odometry from hardware feedback ([Jazzy controller documentation](https://control.ros.org/jazzy/doc/ros2_controllers/diff_drive_controller/doc/userdoc.html)).

### 4. D’s pose output

**Your answer:** TBD.

**Assessment:** Good. The exercise requires D to estimate pose from odometry and the IMU, but it does not prescribe a pose output topic or consumer. Leave that output **TBD** until the system design needs it.

### 5. Which flows repeat

**Your answer:** C streams regularly alongside the IMU sensors.

**Assessment:** Partly right. The velocity command repeats while teleoperation is active, and IMU measurements stream repeatedly. Add A’s odometry as a repeating sensor/state stream. Encoder feedback also updates repeatedly at the hardware/controller rate, although it is a hardware path in this drawing rather than a ROS topic.

## Publisher/subscriber map

For each topic, state both endpoints directly. The arrow points from the publisher to the subscriber.

- **`/cmd_vel` · `geometry_msgs/msg/Twist`:** Publisher **C · teleoperation** → subscriber **B · velocity controller**. **Command-like**; repeats while teleoperation is active.
- **`/odom` · `nav_msgs/msg/Odometry`:** Publisher **A · encoder/odometry node** → subscriber **D · pose estimator**. **Sensor/state-like**; repeats.
- **`/imu/data` · `sensor_msgs/msg/Imu`:** Publisher **IMU driver/source** → subscriber **D · pose estimator**. **Sensor-like**; repeats.

The IMU driver/source is the ROS publisher for `/imu/data`; the physical IMU sensor alone is not necessarily a ROS node. The encoder and motor paths are shown separately because this exercise does not require them to be topics.

For the actual ROS 2 Jazzy project, `diff_drive_controller` subscribes to `geometry_msgs/msg/TwistStamped` on `~/cmd_vel`; use the controller’s configured interface when implementing it. The `Twist` type above follows the exercise’s example ([Jazzy controller interfaces](https://control.ros.org/jazzy/doc/ros2_controllers/diff_drive_controller/doc/userdoc.html)).

## Final unified graph

This single graph brings the command, hardware, sensor, and estimation paths together. The node labels show publisher/subscriber roles; each ROS topic arrow includes its name, message type, and flow class.

```mermaid
flowchart TB
    C["Node C · teleoperation<br/>Publisher"] -->|"/cmd_vel · geometry_msgs/msg/Twist<br/>command-like · repeats while active"| B["Node B · velocity controller<br/>Subscriber"]
    B -.->|"Wheel/motor command<br/>hardware interface"| MOTORS["Motor hardware"]

    ENCODERS["Wheel encoder hardware"] -.->|"Encoder state feedback<br/>hardware interface"| A["Node A · encoder/odometry<br/>Publisher"]
    A -->|"/odom · nav_msgs/msg/Odometry<br/>sensor/state-like · repeats"| D["Node D · pose estimator<br/>Subscribers: /odom, /imu/data<br/>Estimated-pose output: TBD"]
    IMU["IMU driver/source<br/>Publisher"] -->|"/imu/data · sensor_msgs/msg/Imu<br/>sensor-like · repeats"| D
```

Solid arrows are ROS topics. Dashed arrows cross the hardware boundary. The exercise does not specify a topic or consumer for D's estimated pose, so that output stays **TBD** inside D rather than adding an invented connection.

## Short recall check

Say each connection out loud using this pattern: **publisher → topic and message type → subscriber**. For example: “C publishes `/cmd_vel` as a velocity message; B subscribes and converts the requested body motion into wheel commands.” Then do the same for A → D and the IMU source → D. This checks who creates each piece of data, who receives it, and whether it streams as sensor/state or command information.
