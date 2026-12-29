<!-- note-meta
{
  "id": "ch01-executors-callback-scheduling-summary",
  "title": "Module 1 · Reference: Executors and callback scheduling",
  "owner": "eqan",
  "exerciseId": "ch01-s02-implementation-references",
  "chapter": "01",
  "pass": "reference",
  "kind": "reference",
  "created": "2026-12-29"
}
-->

# Module 1 · Reference: Executors and callback scheduling

A summary of [ROS 2 Lyrical · Executors](https://docs.ros.org/en/lyrical/ROS-Framework/client-libraries/About-Executors/About-Executors.html). Sentinel-R runs Jazzy, so check the [Jazzy page](https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Executors.html) before relying on a detail.

## The idea

- A **callback** is a function you write that runs when something happens: a message arrives, a timer fires, or a service or action request comes in.
- An **executor** is what runs those callbacks, using one or more threads.
- No executor spinning means no callbacks run.

```mermaid
flowchart LR
    EVENTS["Messages, timers,<br/>requests"] --> EXEC["Executor<br/>picks what is ready"]
    EXEC --> CB["Your callback runs"]

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    class EVENTS,EXEC,CB step
```

`rclcpp::spin(node)` is the short way to use a single-threaded executor:

```cpp
rclcpp::executors::SingleThreadedExecutor executor;
executor.add_node(node);
executor.spin();
```

Waiting messages stay in the middleware until the executor takes them, so the topic's QoS settings still apply.

## The executor types

| Executor | Threads | In Jazzy? | Note |
| --- | --- | --- | --- |
| Single-threaded | One | Yes | One callback at a time; also used by the component container |
| Multi-threaded | A number you choose | Yes | Can run callbacks in parallel, if their groups allow it |
| `EventsCBGExecutor` | One or more | **No, Lyrical onward** | Queues events as they arrive; uses 10 to 15% less CPU |

One executor can serve several nodes: call `add_node` for each. The `EventsCBGExecutor` queue has no size limit, so it can keep growing if the process is overloaded.

## Callback groups

A **callback group** tells the executor which callbacks may overlap.

| Group type | Callbacks in the same group |
| --- | --- |
| **Mutually exclusive** | Never run at the same time |
| **Reentrant** | May run at the same time |

- Callbacks in **different** groups may always run in parallel.
- Anything created without a group joins the node's **default** group.
- Keep the group in a class member. If it is destroyed, its callbacks never run.
- Parallel running also needs more than one thread.

## What runs first?

| Situation | Order |
| --- | --- |
| Callbacks finish faster than events arrive | Basically first in, first out |
| Callbacks are too slow and work piles up | Round-robin across what is ready, **not** first in, first out |

So a slow callback delays others, and you don't control which goes next.

## Limits for real-time work

The single- and multi-threaded executors give no direct control over callback order, and an important callback can be blocked by a less important one. The page points to the `rclcpp` **WaitSet** and the **rclc** executor for more control.

## In Sentinel-R

These are suggestions for this project, not part of the source page.

- Start with `rclcpp::spin(node)`. Add threads only when a slow callback is delaying another.
- A slow detector callback can go in its own mutually exclusive group, with a multi-threaded executor.
- Don't block inside a callback while waiting for a service or action reply. If the reply needs the same thread or group, the node **deadlocks**. Send the request and handle the reply in another callback.

```cpp
auto group = node->create_callback_group(rclcpp::CallbackGroupType::MutuallyExclusive);
rclcpp::SubscriptionOptions options;
options.callback_group = group;

auto subscription = node->create_subscription<sensor_msgs::msg::Image>(
  "/camera/image_raw", rclcpp::SensorDataQoS(), callback, options);

rclcpp::executors::MultiThreadedExecutor executor;
executor.add_node(node);
executor.spin();
```
