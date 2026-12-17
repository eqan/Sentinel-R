from launch import LaunchDescription
from launch_ros.actions import Node


def generate_launch_description():
    number_publisher = Node(
        package="my_py_pkg",
        executable="number_publisher",
        name="my_number_publisher",
        remappings=[("number", "my_number")],
        parameters=[{"number": 4, "publish_frequency": 5.0}],
    )
    number_counter = Node(
        package="my_py_pkg",
        executable="number_counter",
        name="my_number_counter",
        remappings=[("number", "my_number")],
    )
    return LaunchDescription([number_publisher, number_counter])
