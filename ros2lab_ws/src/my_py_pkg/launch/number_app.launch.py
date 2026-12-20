from launch import LaunchDescription
from launch_ros.actions import Node


def generate_launch_description():
    # Publishes an integer on "number"; remapped to "my_number" so it
    # matches the counter below.
    number_publisher = Node(
        package="my_py_pkg",
        executable="number_publisher",
        name="my_number_publisher",  # overrides the node's built-in name
        remappings=[("number", "my_number")],
        # Parameters the node must declare: value to send, and rate in Hz.
        parameters=[{"number": 4, "publish_frequency": 5.0}],
    )
    # Subscribes to the same remapped topic and keeps a running count.
    number_counter = Node(
        package="my_py_pkg",
        executable="number_counter",
        name="my_number_counter",
        remappings=[("number", "my_number")],
    )
    # Start both nodes together with `ros2 launch`.
    return LaunchDescription([number_publisher, number_counter])
