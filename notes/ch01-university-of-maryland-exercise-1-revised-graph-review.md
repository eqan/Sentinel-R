<!-- note-meta
{
  "id": "ch01-university-of-maryland-exercise-1-revised-graph-review",
  "title": "University of Maryland · Exercise 1: Revised graph review",
  "kind": "second-pass",
  "owner": "eqan",
  "exerciseId": "umd-enpm702-exercise-01-conceptual-ros2-graph",
  "chapter": "01",
  "pass": "second-pass",
  "created": "2026-12-15"
}
-->

# University of Maryland · Exercise 1: Revised graph review

**Note type:** Second pass  
**Exercise pass:** second-pass

This review checks the revised graph against the [University of Maryland Exercise 1 instructions](https://enpm702-fall-2025-ros.readthedocs.io/en/latest/lecture10/exercises.html#exercise-1-conceptual-ros-2-graph-nodes-topics-messages). The exercise asks for nodes as boxes, named topic arrows, message types where possible, publisher/subscriber roles, and whether each flow is sensor-like or command-like.

## Your revised sketch, transcribed as drawn

```mermaid
flowchart TD
    VelCmd(["Velocity commands"]) --> B["B"]
    B --> LowLvlCmd(["Low level motor command"])

    WheelEnc(["Wheel encoders"]) --> A["A"]
    A --> Odom(["Odometry"])
    Odom --> D["D"]

    Accel(["accelerometer"]) --> IMU["IMU"]
    Gyro(["Gyroscope"]) --> IMU
    IMU --> D

    C["C"]
```

## What this revision communicates well

- The velocity command enters **B**, which produces the low-level motor command. That matches the stated roles of the controller and actuator path.
- Wheel encoder information enters **A**; A produces odometry, which reaches **D**.
- The IMU measurements reach **D**, giving the pose estimator both wheel odometry and inertial information.
- You have separated the accelerometer and gyroscope as the physical measurements that make up the IMU input.

The main structure is now understandable: command flow goes toward the motors, while sensor/state information flows toward the pose estimator.

## The next edits to make

### 1. Connect C to the velocity command

**C** is the teleoperation interface, so it should create the velocity command. In your current drawing C is isolated, while the “Velocity commands” object has no identified publisher. Connect C to B and identify that command as a topic.

For the exercise’s example, use a label such as `/cmd_vel · geometry_msgs/msg/Twist`. In your ROS 2 Jazzy project, the standard `ros2_control` `diff_drive_controller` expects `geometry_msgs/msg/TwistStamped` on its `~/cmd_vel` input. Follow the chosen controller’s interface when implementing the project; the Jazzy controller documentation lists this subscriber and its wheel command interfaces ([`diff_drive_controller` interfaces](https://control.ros.org/jazzy/doc/ros2_controllers/diff_drive_controller/doc/userdoc.html)).

### 2. Label A → D as one topic edge

Your `A → Odometry → D` chain conveys the right idea. In a ROS computation graph, make **A** and **D** the node boxes and put the topic name and message type on the arrow between them:

`A → /odom · nav_msgs/msg/Odometry → D`

Mark it as a repeating sensor/state stream. `Odometry` is the case-sensitive message name; the controller interface also uses `nav_msgs/msg/Odometry` for its odometry publisher ([Jazzy controller interfaces](https://control.ros.org/jazzy/doc/ros2_controllers/diff_drive_controller/doc/userdoc.html)).

### 3. Show the hardware boundary around encoders and motors

Wheel encoders are sensors, and low-level motor commands actuate hardware. Those paths may be hardware interfaces rather than ROS topics. If your sketch intends them as physical inputs/outputs, keep the arrows but label them **hardware/state interface** and **motor command interface**. If the exercise asks specifically for the ROS topic graph, use a different line style for these paths so they are not mistaken for topics.

In a `ros2_control` implementation, a differential-drive controller can read wheel state interfaces and write wheel velocity command interfaces. The controller's user-facing velocity input is a ROS topic. The wheel-level interfaces sit on the hardware side of that boundary ([Jazzy `diff_drive_controller` documentation](https://control.ros.org/jazzy/doc/ros2_controllers/diff_drive_controller/doc/userdoc.html)).

### 4. Treat IMU readings as a ROS message at the graph boundary

The accelerometer and gyroscope are physical sensing elements. They can remain inside an **IMU sensor** box in a system sketch, but a ROS graph usually shows an IMU driver/source node publishing an IMU topic to D, for example `/imu/data · sensor_msgs/msg/Imu`. Do not draw the accelerometer and gyroscope as separate ROS nodes unless the system actually has separate ROS publishers for them.

### 5. Decide whether D publishes its pose estimate

The exercise requires D to estimate pose from odometry and the IMU. It does not specify a downstream consumer or require a particular output topic. You can leave the output unspecified in this exercise, or add `D → estimated pose topic → consumer` and mark the topic type and consumer **TBD** until you decide them. Avoid inventing an output type as if the exercise required it.

## A graph-shaped revision to compare against

This version keeps your four conceptual nodes and separates ROS topics (solid arrows) from hardware paths (dashed arrows). The optional output from D is deliberately marked as undecided.

```mermaid
flowchart TB
    C["C · teleoperation interface"]
    B["B · velocity controller"]
    MOTORS["Motor / wheel actuators"]
    ENCODERS["Wheel encoder hardware"]
    A["A · encoder reader / odometry publisher"]
    IMU["IMU sensor and ROS driver"]
    D["D · pose estimator"]
    POSE["Optional pose consumer · TBD"]

    C -->|"/cmd_vel · geometry_msgs/msg/Twist<br/>command-like · repeats while active"| B
    B -.->|"wheel velocity command · hardware interface"| MOTORS
    ENCODERS -.->|"encoder state · hardware interface"| A
    A -->|"/odom · nav_msgs/msg/Odometry<br/>sensor/state-like · repeats"| D
    IMU -->|"/imu/data · sensor_msgs/msg/Imu<br/>sensor-like · repeats"| D
    D -.->|"estimated pose topic · type and consumer TBD"| POSE
```

For a strictly ROS-topic-only answer, omit the dashed hardware paths and optional pose output until you have specified them. Keep the three named topic connections, and show their publishers and subscribers through the arrow direction.

## Check your understanding before the next pass

1. Which box publishes the velocity command, and which box subscribes to it?
2. Is the encoder-to-A path a ROS topic in your intended design, or a hardware state interface?
3. Why do wheel commands leave B through a hardware/controller interface rather than going to the bringup or teleoperation node?
4. What information does D need from odometry and the IMU, and what output—if any—should D publish?
5. Which repeated arrows are sensor/state streams, and which repeated arrow carries an actuation command?

## Implementation note for Sentinel-R

At the conceptual level, keeping A and B separate makes the data responsibilities easy to reason about. During the Sentinel-R implementation, check whether the selected controller already combines wheel feedback, odometry publishing, and motor commands. The `ros2_control` `diff_drive_controller` exposes a velocity-command topic, wheel interfaces, and an odometry publisher, so the implementation may map more than one exercise responsibility to one running controller. The graph should describe the actual runtime nodes and interfaces once that design is chosen.
