#!/usr/bin/env python3
import rclpy
from rclpy.node import Node


class MyNode(Node):
    """Minimal node: logs "Hello N" once per second."""

    def __init__(self):
        super().__init__("py_test")  # node name seen in `ros2 node list`
        self.counter_ = 0
        # Call timer_callback every 1.0 s while the node is spinning.
        self.create_timer(1.0, self.timer_callback)

    def timer_callback(self):
        self.counter_ += 1
        self.get_logger().info(f"Hello {self.counter_}")


def main(args=None):
    rclpy.init(args=args)  # start the ROS 2 client library
    node = MyNode()
    rclpy.spin(node)  # keep running and servicing callbacks until Ctrl+C
    rclpy.shutdown()


if __name__ == "__main__":
    main()
