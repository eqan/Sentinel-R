<!-- note-meta
{
  "id": "ch01-build-a-configurable-target-alarm",
  "title": "Build a configurable target alarm",
  "kind": "concept-guide",
  "owner": "eqan",
  "exerciseId": "ch01-s02-target-alarm",
  "chapter": "01",
  "pass": "reference",
  "created": "2026-12-22",
  "createdAt": "2026-12-22T17:18:49+00:00"
}
-->

# Build a configurable target alarm

**Note type:** Concepts & math  
**Exercise pass:** reference

## The task

Extend the range stream with a detector node whose **threshold is a parameter**, whose **detected state is a topic**, and whose **reset is a short service**. Start the nodes from one launch file and explain why each interface fits its timing.

**Evidence required:** a changed threshold changes detections; a service call resets the state; include the graph and the interface names and types.

## In plain words

Think of a parking sensor that beeps when something gets too close. The range publisher from the previous exercise keeps reporting a distance. A new detector node watches those distances and raises an alarm when one falls below a limit.

## Graph

```mermaid
flowchart LR
    R["range_publisher<br/>timer, 10 Hz"] -->|"/range · std_msgs/msg/Float32<br/>stream"| D["target_detector<br/>parameter: threshold"]
    D -->|"/target_detected · std_msgs/msg/Bool<br/>state"| L["any listener<br/>(ros2 topic echo)"]
    U["you, from the terminal"] -->|"/reset_alarm · std_srvs/srv/Trigger<br/>request and response"| D
```

Node names, topic names and the `Bool` and `Trigger` types are suggestions. Pick your own, and keep the graph and the code consistent.

## Why each interface fits

| Piece | Interface | Why it fits |
| --- | --- | --- |
| Range values | Topic | They keep arriving at a steady rate and nobody waits for a reply. |
| Threshold | Parameter | It is a setting you choose, not data produced over time. Change it live with `ros2 param set`. |
| Detected state | Topic | Any node can listen at any time without asking. |
| Reset | Service | A one-time request that needs a confirmation back. |

A service for the range stream, or a topic for the reset, would fit badly. Being able to say why is the point of the exercise.

## Behaviour to decide

- **Latching:** once the range drops below the threshold, does the alarm stay on until reset, or follow the range live? The task says a service call "resets the state", so the alarm should stay on until the service is called.
- **Comparison:** is detection `range < threshold` or `range <= threshold`?
- **Reset response:** with `Trigger`, return `success` and a short `message`, such as "alarm cleared".
- **Changing the threshold while running:** a parameter callback can apply the new value at once.

## Build plan

1. Draw the graph by hand first (see the previous note for the style) and mark every arrow with its interface type and message type.
2. Write `target_detector`: declare the `threshold` parameter, subscribe to `/range`, publish `/target_detected`, offer `/reset_alarm`.
3. Write one launch file that starts the range publisher and the detector.
4. Add the new executable to `setup.py` and rebuild with `rl build my_py_pkg`.

## Evidence checklist

- [ ] `ros2 node list` shows both nodes.
- [ ] `ros2 topic info /range` and `/target_detected` show the expected types.
- [ ] `ros2 service list -t` shows `/reset_alarm [std_srvs/srv/Trigger]`.
- [ ] `ros2 param list` shows `threshold` on the detector.
- [ ] Threshold changed (for example 1.0 to 3.0), and the detections change with it.
- [ ] `ros2 service call /reset_alarm std_srvs/srv/Trigger` clears the alarm.
- [ ] Final graph with arrow direction and message types saved with the evidence.

## Questions to revisit after studying

- Why is `Trigger` enough here, and when would a custom service type be better?
- What does a parameter give me that a topic would not?
