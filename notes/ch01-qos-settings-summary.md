<!-- note-meta
{
  "id": "ch01-qos-settings-summary",
  "title": "Module 1 · Reference: ROS 2 QoS settings",
  "owner": "eqan",
  "exerciseId": "ch01-s02-implementation-references",
  "chapter": "01",
  "pass": "reference",
  "kind": "reference",
  "created": "2026-12-29"
}
-->

# Module 1 · Reference: ROS 2 QoS settings

A summary of [ROS 2 Lyrical · Quality of Service settings](https://docs.ros.org/en/lyrical/ROS-Framework/interfaces/topics/About-Quality-of-Service-Settings.html). Sentinel-R runs Jazzy, so check the [Jazzy page](https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Quality-of-Service-Settings.html) before relying on a detail.

## The idea

**QoS (Quality of Service)** is the set of delivery rules for messages. A group of these rules is a **profile**.

The one thing to remember: **if the publisher's and subscriber's rules don't fit, no messages arrive**, even though the topic name and type match.

## The settings

| Setting | Question it answers | Choices |
| --- | --- | --- |
| History | Which messages are stored? | **Keep last** N, or **keep all** (within middleware limits) |
| Depth | How big is N? | A number; used only with keep last |
| Reliability | May a message be lost? | **Best effort** (may be lost) or **reliable** (retries) |
| Durability | Do late subscribers get old messages? | **Volatile** (no) or **transient local** (publisher keeps them) |
| Deadline | What is the longest expected gap between messages? | A duration |
| Lifespan | When is a message too old to deliver? | A duration; expired messages are dropped |
| Liveliness | How does a publisher show it is alive? | **Automatic** or **manual by topic** |
| Lease duration | How long may it stay silent about that? | A duration |

## Ready-made profiles

| Profile | Main settings | Why |
| --- | --- | --- |
| Default (topics) | Keep last 10, reliable, volatile | A sensible general choice |
| Sensor data | Best effort, smaller queue | A fresh reading matters more than every reading |
| Services | Reliable, volatile | A restarted server should not get old requests |
| Parameters | Like services, much larger queue | Requests should not be lost |
| System default | Whatever the middleware uses | Can differ between middleware |

## Will they connect?

The subscriber **asks** for a minimum quality. The publisher **offers** a maximum. It connects only if the offer is at least as good as the request, for every setting.

```mermaid
flowchart LR
    PUB["Publisher<br/>offers"] --> FIT{"Good enough<br/>for every setting?"}
    SUB["Subscriber<br/>asks"] --> FIT
    FIT -->|Yes| OK(["Messages flow"])
    FIT -->|No| NONE(["Nothing arrives"])

    classDef step fill:#e3efe6,stroke:#3f6b52,color:#111
    classDef choice fill:#fdf0cc,stroke:#a8801c,color:#111
    class PUB,SUB,OK,NONE step
    class FIT choice
```

| Publisher offers | Subscriber asks | Result |
| --- | --- | --- |
| Best effort | Best effort | Connects |
| Best effort | **Reliable** | **No connection** |
| Reliable | Best effort | Connects |
| Reliable | Reliable | Connects |
| Volatile | Volatile | New messages only |
| Volatile | **Transient local** | **No connection** |
| Transient local | Volatile | New messages only |
| Transient local | Transient local | Old and new messages |

The same idea covers the rest:

- **Deadline and lease duration:** if the subscriber sets one, the publisher must set one that is the same or shorter.
- **Liveliness:** an automatic publisher cannot satisfy a subscriber that asks for manual by topic.

## In Sentinel-R

These are suggestions for this project, not part of the source page.

| Topic | Suggested profile | Reason |
| --- | --- | --- |
| `/scan`, camera images | Sensor data | Old readings are of little use |
| `/map` | Reliable, transient local | A node that starts late still needs the map |
| Detections | Default | Each result should arrive |

```cpp
// Subscriber for live sensor readings
create_subscription<sensor_msgs::msg::LaserScan>("/scan", rclcpp::SensorDataQoS(), callback);

// Publisher whose last message is kept for late subscribers
create_publisher<nav_msgs::msg::OccupancyGrid>("/map", rclcpp::QoS(1).reliable().transient_local());
```

## A topic exists but nothing arrives

1. Run `ros2 topic info -v /scan`.
2. Compare reliability and durability for the publisher and the subscriber.
3. Change one side so the offer meets the request.

ROS 2 can also report an **incompatible QoS** event to your node. A node that allows it can have its QoS changed at startup through `qos_overrides` parameters, without rebuilding.
