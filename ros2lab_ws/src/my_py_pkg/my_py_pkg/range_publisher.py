#!/usr/bin/env python3
import math

import rclpy
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from std_msgs.msg import Float32


class RangePublisher(Node):
    """Publish a simulated range reading in meters on /range.

    The value sweeps smoothly between 0.2 m and 5.0 m so a detector with a
    threshold in between will trigger repeatedly.
    """

    def __init__(self):
        super().__init__("range_publisher")
        # How often to publish, in Hz, and how long one sweep takes, in s.
        self.declare_parameter("publish_frequency", 10.0)
        self.declare_parameter("sweep_period", 20.0)
        frequency = self.get_parameter("publish_frequency").value
        self.period_ = self.get_parameter("sweep_period").value
        self.step_ = 1.0 / frequency
        self.time_ = 0.0  # simulated time, advanced on every tick
        self.publisher_ = self.create_publisher(Float32, "/range", 10)
        self.timer_ = self.create_timer(self.step_, self.publish_range)
        self.get_logger().info("Range publisher started")

    def publish_range(self):
        msg = Float32()
        # Sine wave centered on 2.6 m with amplitude 2.4 m: 0.2 m to 5.0 m.
        msg.data = float(2.6 + 2.4 * math.sin(2.0 * math.pi * self.time_ / self.period_))
        self.publisher_.publish(msg)
        self.time_ += self.step_


def main(args=None):
    rclpy.init(args=args)
    node = RangePublisher()
    try:
        rclpy.spin(node)
    except (KeyboardInterrupt, ExternalShutdownException):
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == "__main__":
    main()
