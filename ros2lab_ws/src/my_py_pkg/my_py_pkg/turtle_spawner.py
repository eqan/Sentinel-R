#!/usr/bin/env python3
import math
import random
from functools import partial

import rclpy
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from turtlesim.srv import Spawn
from my_robot_interfaces.msg import Turtle, TurtleArray


class TurtleSpawner(Node):
    """Spawn a turtle at a random place every few seconds.

    Calls turtlesim's /spawn service and publishes the list of turtles
    spawned so far on /alive_turtles.
    """

    def __init__(self):
        super().__init__("turtle_spawner")
        # Seconds between spawns, e.g. --ros-args -p spawn_period:=1.0
        self.declare_parameter("spawn_period", 3.0)
        # Used to give each turtle a unique name: turtle_1, turtle_2, ...
        self.counter_ = 0
        # Turtles we spawned that are still alive (nothing removes them yet).
        self.alive_turtles_ = []
        self.spawn_client_ = self.create_client(Spawn, "/spawn")
        # Block until turtlesim is running, otherwise the first call is lost.
        while not self.spawn_client_.wait_for_service(1.0):
            self.get_logger().warn("Waiting for the service /spawn ...")
        # Output topic that other nodes (e.g. a controller) can subscribe to.
        self.alive_publisher_ = self.create_publisher(
            TurtleArray, "/alive_turtles", 10)
        period = self.get_parameter("spawn_period").value
        self.spawn_timer_ = self.create_timer(period, self.spawn_turtle)
        self.get_logger().info("Turtle spawner started")

    def spawn_turtle(self):
        # Timer callback: ask turtlesim for a turtle at a random pose.
        self.counter_ += 1
        request = Spawn.Request()
        request.x = random.uniform(1.0, 10.0)  # window is about 0 to 11
        request.y = random.uniform(1.0, 10.0)
        request.theta = random.uniform(-math.pi, math.pi)
        request.name = "turtle_" + str(self.counter_)
        # Async call so the node keeps spinning while waiting for the reply.
        future = self.spawn_client_.call_async(request)
        # partial() hands the original request to the callback, which needs
        # its x, y and theta (the service response only returns the name).
        future.add_done_callback(partial(self.callback_spawned, request=request))

    def callback_spawned(self, future, request):
        # Runs when turtlesim has replied; record and announce the turtle.
        response = future.result()
        turtle = Turtle()
        turtle.name = response.name
        turtle.x = float(request.x)
        turtle.y = float(request.y)
        turtle.theta = float(request.theta)
        self.alive_turtles_.append(turtle)
        self.publish_alive()
        self.get_logger().info(f"Spawned {turtle.name}")

    def publish_alive(self):
        # Publish the whole list each time, not just the newest turtle.
        msg = TurtleArray()
        msg.turtles = self.alive_turtles_
        self.alive_publisher_.publish(msg)


def main(args=None):
    rclpy.init(args=args)
    node = TurtleSpawner()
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
