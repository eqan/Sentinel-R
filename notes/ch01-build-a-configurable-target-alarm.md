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
  **Decision:** latched. `target_detector.py` keeps a `detected_` flag that only `/reset_alarm` clears. If the range is still below the threshold at reset, the alarm trips again on the next reading (within 0.1 s at 10 Hz).
- **Comparison:** is detection `range < threshold` or `range <= threshold`?  
  **Decision:** strictly `range < threshold`. A reading exactly at the limit does not trigger.
- **Reset response:** with `Trigger`, return `success` and a short `message`, such as "alarm cleared".  
  **Decision:** always `success=True`, `message="alarm cleared"`. Resetting an alarm that is already off is harmless.
- **Changing the threshold while running:** a parameter callback can apply the new value at once.  
  **Decision:** a parameter callback applies it immediately and rejects negative values. The parameter is a double, so `ros2 param set ... threshold 3` (an integer) is refused; use `3.0`.

## Build plan

1. Draw the graph by hand first (see the previous note for the style) and mark every arrow with its interface type and message type.
2. Write `target_detector`: declare the `threshold` parameter, subscribe to `/range`, publish `/target_detected`, offer `/reset_alarm`.
3. Write one launch file that starts the range publisher and the detector.
4. Add the new executable to `setup.py` and rebuild with `rl build my_py_pkg`.

## Evidence checklist

- [x] `ros2 node list` shows both nodes.
- [x] `ros2 topic info /range` and `/target_detected` show the expected types.
- [x] `ros2 service list -t` shows `/reset_alarm [std_srvs/srv/Trigger]`.
- [x] `ros2 param list` shows `threshold` on the detector.
- [x] Threshold changed (for example 1.0 to 3.0), and the detections change with it.
- [x] `ros2 service call /reset_alarm std_srvs/srv/Trigger` clears the alarm.
- [ ] Final graph with arrow direction and message types saved with the evidence. (Still to do: draw the graph by hand and save it with the output below.)

### Observed output (ROS 2 Jazzy)

```text
/range            [std_msgs/msg/Float32]    published at an average of 10.003 Hz
/target_detected  [std_msgs/msg/Bool]
/reset_alarm      [std_srvs/srv/Trigger]
parameter         threshold (double, default 1.0)

threshold 0.1  ->  /target_detected: false   (range never goes below 0.2 m)
threshold 6.0  ->  /target_detected: true    (within 0.1 s)
rl param set ... threshold -1.0  ->  refused: threshold must be >= 0
rl service call /reset_alarm ... ->  success=True, message='alarm cleared'
```

## Questions to revisit after studying

### Why is `Trigger` enough here, and when would a custom service type be better?

**Answer:** the reset needs no input and only has to say whether it worked. `Trigger` has an empty request and a response of `bool success` plus `string message`, which is exactly that. A standard type also means nobody has to write, build and depend on a custom interface package for a one-line job.

A custom service type is better when:

- the request must carry data, for example "reset to this state" or "clear alarm number 3";
- the response must carry structured data, such as a list of the alarms that were cleared, not just a message string;
- the type name should state the intent (`ResetAlarm`) and leave room to add fields later. `Trigger` cannot be extended.

### What does a parameter give me that a topic would not?

**Answer:** a parameter is configuration owned by one node, and a topic is a stream of data. A parameter gives me:

- **A stored current value:** `ros2 param get /target_detector threshold` always answers, even for a tool that starts late. A topic only delivers messages published while someone is listening, unless it is specially latched.
- **Validation:** the node can refuse a bad value. The detector rejects a negative threshold and a value of the wrong type, and a plain topic would accept anything.
- **A single owner:** only the detector's own value counts. On a topic, any node could publish a conflicting threshold.
- **Start-up configuration:** the value can be set from the launch file (`threshold:=2.0`) or a YAML file, and changed later with `ros2 param set`, with no new code or restart.
- **Discoverability:** `ros2 param list` and `describe` show that the setting exists and what type it is.
