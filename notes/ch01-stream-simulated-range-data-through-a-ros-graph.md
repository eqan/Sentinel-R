<!-- note-meta
{
  "id": "ch01-stream-simulated-range-data-through-a-ros-graph",
  "title": "Stream simulated range data through a ROS graph",
  "kind": "sketch-review",
  "owner": "eqan",
  "exerciseId": "ch01-s01-range-stream",
  "chapter": "01",
  "pass": "review",
  "created": "2026-12-17",
  "createdAt": "2026-12-17T01:13:36+00:00"
}
-->

# Stream simulated range data through a ROS graph

**Note type:** Sketch feedback  
**Exercise pass:** review

## Question

In a practice package, make one timer-based node publish a changing range value in meters and another node subscribe and report it. Draw the node graph before coding, then inspect the nodes and topic with ROS 2 CLI tools.

## My first sketch

```mermaid
flowchart TD
    Pub["Publisher"] -->|"Stream"| Data(["Changing range value in meters"])
    Data --> Sub["Subscriber"]
    Sub -->|"Report to?"| TBD["TBD"]
```

## Feedback

The direction (publisher to subscriber) is right, and so is calling it a stream, which means a topic.

- The range value is not a node. It is the message on the topic, so write it on the arrow.
- Add a topic name and message type: `/range` with `std_msgs/msg/Float32` (simplest) or `sensor_msgs/msg/Range` (realistic, records units and limits).
- "Report" means the subscriber logs the value. No third node is needed, so remove `TBD`.
- The publisher is timer-based, so show the timer and pick a rate.

## Revised graph

Node names and the 10 Hz rate are suggestions.

```mermaid
flowchart LR
    P["range_publisher<br/>timer, 10 Hz"] -->|"/range · std_msgs/msg/Float32<br/>distance in meters"| S["range_subscriber<br/>logs each value"]
```

## Evidence to collect after building

- `ros2 node list`
- `ros2 topic info /range`
- `ros2 topic hz /range`
