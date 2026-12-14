<!-- note-meta
{
  "id": "ch01-umd-exercise-01-conceptual-ros2-graph",
  "title": "University of Maryland · Exercise 1: Conceptual ROS 2 Graph — Review notes",
  "owner": "eqan",
  "exerciseId": "umd-enpm702-exercise-01-conceptual-ros2-graph",
  "chapter": "01",
  "pass": "review",
  "created": "2026-12-14"
}
-->

# University of Maryland · Exercise 1: Conceptual ROS 2 Graph — Review notes

These are study notes for the existing [University of Maryland Exercise 1: Conceptual ROS 2 Graph](https://enpm702-fall-2025-ros.readthedocs.io/en/latest/lecture10/exercises.html#exercise-1-conceptual-ros-2-graph-nodes-topics-messages). They refine the control-and-localization explanation without replacing the exercise or claiming to reproduce its official answer.

## Main idea

The diagram describes a feedback system: a person or navigation software requests motion; a controller translates that request into wheel motion; encoders and an IMU report what happened; odometry and sensor fusion estimate the robot's motion and pose. That estimate can then help navigation choose its next command.

ROS 2 is robotics middleware, not an operating system. A node is a software unit with a defined responsibility. Nodes can run as separate processes or be composed into one process. A camera, wheel, or IMU is hardware; its driver or controller is the software node that exposes data and commands to the ROS graph.

## Three layers to keep distinct

| Layer | Example | Meaning |
| --- | --- | --- |
| Motion intent | Teleoperation or Nav2 requests a forward speed and turn rate | The motion the robot should attempt, commonly carried on a velocity-command topic |
| Control and actuation | `diff_drive_controller` and a `ros2_control` hardware interface | Convert body velocity into wheel commands and pass them to simulated or physical motors |
| Measurement and estimation | Wheel feedback, IMU data, odometry, and an optional state estimator | Measure motion and estimate the robot's changing pose |

Velocity commands describe desired body motion, often linear velocity in m/s and angular velocity in rad/s. They are not PWM values or motor current. The controller translates them into wheel-level commands. In ROS 2, the hardware interface may carry those commands internally between the controller and simulator or motor driver; they need not be another ROS topic.

Teleoperation and Nav2 are alternative command sources. If both can command the base, a selector or velocity multiplexer usually decides which source is active. Do not assume both should publish into one controller without arbitration.

## Encoder odometry and its geometry

Wheel encoders measure wheel rotation (ticks, angle, or position), not the robot's room coordinates. For a differential-drive robot with wheel radius `r`, wheel separation `b`, and measured wheel-angle changes `ΔφL` and `ΔφR`:

```text
ΔsL = r ΔφL                       left wheel travel
ΔsR = r ΔφR                       right wheel travel
Δs  = (ΔsR + ΔsL) / 2             center travel
Δθ  = (ΔsR - ΔsL) / b             change in heading
```

For a small time step and current heading `θ`, a midpoint approximation is:

```text
x' = x + Δs cos(θ + Δθ/2)
y' = y + Δs sin(θ + Δθ/2)
θ' = θ + Δθ
```

This integration produces odometry. Small wheel-radius errors, unequal wheels, encoder quantization, and wheel slip accumulate into drift. Odometry is a locally useful estimate, not a perfect global position.

## What the IMU contributes

- A gyroscope measures angular velocity. Integrating it estimates orientation change, but gyro bias accumulates over time.
- An accelerometer measures specific force; gravity is part of what it senses. It does not directly report position.
- Integrating acceleration twice to obtain position magnifies bias and noise, so raw IMU acceleration alone quickly drifts.
- Wheel odometry often gives useful short-term translation. IMU angular measurements can help track rapid turns. Their uncertainties and timestamps matter when combining them.

An EKF or another estimator combines sensor measurements with a motion model and uncertainty estimates. It can produce a smoother, more useful state estimate, but it cannot remove every modeling error or make the result ground truth. In a ROS 2 project, `robot_localization` is one common estimator package; it is a later implementation choice, not a requirement for drawing this conceptual graph.

Keep the frames clear too: local odometry commonly describes `odom → base_link`, while a map-localization system may provide `map → odom`. A pose is meaningful only together with its reference frame and timestamp.

## One possible ROS 2 graph

This is a teaching example for identifying nodes, topics, message types, and hardware interfaces. Exact node names, topic names, and whether a velocity command uses `Twist` or `TwistStamped` depend on the robot and controller configuration.

```mermaid
flowchart LR
    TELEOP["Teleoperation node"]
    NAV["Nav2 controller"]
    MUX["Command selector / mux<br/>(if both sources are enabled)"]
    DRIVE["diff_drive_controller"]
    HW["ros2_control hardware interface<br/>+ Gazebo or motor driver"]
    JSB["joint_state_broadcaster"]
    RSP["robot_state_publisher"]
    IMU["IMU driver"]
    EKF["State estimator<br/>(optional EKF)"]
    CONSUMERS["Nav2, RViz, and pose consumers"]

    TELEOP -->|"/cmd_vel · geometry_msgs/msg/Twist or TwistStamped"| MUX
    NAV -->|"/cmd_vel · configured command type"| MUX
    MUX -->|"selected velocity command"| DRIVE
    DRIVE <-->|"wheel command and wheel-state interfaces"| HW
    HW -->|"joint state feedback"| JSB
    JSB -->|"/joint_states · sensor_msgs/msg/JointState"| RSP
    RSP -->|"/tf · link transforms"| CONSUMERS
    DRIVE -->|"/odom · nav_msgs/msg/Odometry"| EKF
    IMU -->|"/imu/data · sensor_msgs/msg/Imu"| EKF
    EKF -->|"filtered odometry and TF"| CONSUMERS
    CONSUMERS -.->|"estimated pose guides next goal"| NAV
```

The dotted return arrow is a conceptual feedback relationship: navigation uses an updated pose estimate to continue planning and control. It is not a direct `TF` message sent into a private Nav2 function. ROS 2 graph exercises should show the actual topic, service, or action edge where one exists; label internal hardware interfaces separately.

## Check your exercise sketch

For every box, ask whether it is hardware or a running software responsibility. For every arrow, label its direction, data or command, and—where known—ROS interface and message type. Mark repeated streams such as sensor data and velocity commands separately from a longer navigation goal. If two publishers can command the same base, show how command ownership is selected. Leave controller-specific names as **TBD** until the project configuration settles them.

## Questions to revisit

1. Which part requests a motion, and which part converts it into wheel motion?
2. What do encoder readings measure directly? What must be calculated from them?
3. Why does odometry drift even if the equations are correct?
4. Which quantities come directly from the IMU, and which require integration or estimation?
5. Where does the pose estimate go, and in which frame and at what timestamp is it valid?
6. Which links in your graph are ROS topics, and which are controller-to-hardware interfaces?
