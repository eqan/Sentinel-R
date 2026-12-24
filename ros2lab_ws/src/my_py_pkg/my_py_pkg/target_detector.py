#!/usr/bin/env python3
import rclpy
from rcl_interfaces.msg import SetParametersResult
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from std_msgs.msg import Bool, Float32
from std_srvs.srv import Trigger


class TargetDetector(Node):
    """Raise a latched alarm when /range drops below a threshold.

    Interfaces, each chosen for its timing:
      - parameter  threshold          a setting you can change while running
      - topic      /range             input stream (Float32, meters)
      - topic      /target_detected   output state (Bool), published steadily
      - service    /reset_alarm       one-off request to clear the alarm
    """

    def __init__(self):
        super().__init__("target_detector")
        # Detection limit in meters. Must be a float, e.g. -p threshold:=2.0
        self.declare_parameter("threshold", 1.0)
        self.threshold_ = self.get_parameter("threshold").value
        self.detected_ = False  # latched: stays True until /reset_alarm
        # Called whenever someone changes a parameter of this node.
        self.add_on_set_parameters_callback(self.callback_parameters)
        self.range_subscriber_ = self.create_subscription(
            Float32, "/range", self.callback_range, 10)
        self.detected_publisher_ = self.create_publisher(
            Bool, "/target_detected", 10)
        self.reset_service_ = self.create_service(
            Trigger, "/reset_alarm", self.callback_reset)
        self.get_logger().info(
            f"Target detector started (threshold {self.threshold_} m)")

    def callback_parameters(self, parameters):
        # Validate first; only apply the new value if it is acceptable.
        for parameter in parameters:
            if parameter.name == "threshold":
                if parameter.value < 0.0:
                    return SetParametersResult(
                        successful=False, reason="threshold must be >= 0")
                self.threshold_ = parameter.value
                self.get_logger().info(f"Threshold set to {self.threshold_} m")
        return SetParametersResult(successful=True)

    def callback_range(self, msg):
        # Strictly below the threshold counts as detected; once detected,
        # the alarm stays on even if the range goes back up.
        if msg.data < self.threshold_ and not self.detected_:
            self.detected_ = True
            self.get_logger().warn(
                f"Target detected at {msg.data:.2f} m "
                f"(threshold {self.threshold_} m)")
        # Publish the current state on every reading so late listeners
        # always see it.
        state = Bool()
        state.data = self.detected_
        self.detected_publisher_.publish(state)

    def callback_reset(self, request, response):
        # Trigger has an empty request; we only fill in the response.
        self.detected_ = False
        response.success = True
        response.message = "alarm cleared"
        self.get_logger().info("Alarm reset")
        return response


def main(args=None):
    rclpy.init(args=args)
    node = TargetDetector()
    try:
        rclpy.spin(node)
    except (KeyboardInterrupt, ExternalShutdownException):
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == "__main__":
    main()
