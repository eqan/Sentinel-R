#!/usr/bin/env python3
import math

import rclpy
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from geometry_msgs.msg import Twist
from turtlesim.msg import Pose


class RoundUpController(Node):
    """Drive turtle1 to a fixed target point with a proportional controller.

    Subscribes to the turtle's pose and publishes velocity commands
    at 100 Hz until the turtle is within 0.5 units of the target.
    """

    def __init__(self):
        super().__init__("round_up_controller")
        # Tunable from the command line, e.g. --ros-args -p gain:=1.0
        self.declare_parameter("target_x", 8.0)  # target position, turtlesim units
        self.declare_parameter("target_y", 2.0)
        self.declare_parameter("gain", 2.0)  # proportional gain (P controller)
        self.target_x_ = self.get_parameter("target_x").value
        self.target_y_ = self.get_parameter("target_y").value
        self.gain_ = self.get_parameter("gain").value
        # Latest pose from the turtle; None until the first message arrives.
        self.pose_ = None
        # Output: velocity commands that move the turtle.
        self.cmd_vel_publisher_ = self.create_publisher(
            Twist, "/turtle1/cmd_vel", 10)
        # Input: the turtle's current position and heading.
        self.pose_subscriber_ = self.create_subscription(
            Pose, "/turtle1/pose", self.callback_pose, 10)
        # Run the control loop every 0.01 s (100 Hz).
        self.timer_ = self.create_timer(0.01, self.control_loop)
        self.get_logger().info("Round-up controller started")

    def callback_pose(self, pose):
        # Only store the pose; the timer-driven loop does the computing.
        self.pose_ = pose

    def control_loop(self):
        # Nothing to do until we know where the turtle is.
        if self.pose_ is None:
            return
        # Vector from the turtle to the target, and its length.
        dx = self.target_x_ - self.pose_.x
        dy = self.target_y_ - self.pose_.y
        distance = math.sqrt(dx * dx + dy * dy)
        # A zero-filled Twist stops the turtle, so reaching the target
        # (distance <= 0.5) leaves the command at zero.
        cmd = Twist()
        if distance > 0.5:
            # Angle the turtle must turn: direction to target minus
            # current heading.
            heading_error = math.atan2(dy, dx) - self.pose_.theta
            # Wrap into [-pi, pi] so the turtle takes the shorter way round.
            heading_error = math.atan2(
                math.sin(heading_error), math.cos(heading_error))
            # Speed grows with distance; turn rate grows with heading error
            # (3.0 is an extra factor so turning reacts faster than driving).
            cmd.linear.x = self.gain_ * distance
            cmd.angular.z = 3.0 * self.gain_ * heading_error
        self.cmd_vel_publisher_.publish(cmd)


def main(args=None):
    rclpy.init(args=args)
    node = RoundUpController()
    try:
        rclpy.spin(node)
    except (KeyboardInterrupt, ExternalShutdownException):
        # Ctrl+C or an external shutdown request: exit quietly.
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == "__main__":
    main()
