from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    # Start-up threshold, e.g.: ros2 launch my_py_pkg target_alarm.launch.py threshold:=2.0
    threshold = DeclareLaunchArgument("threshold", default_value="1.0")
    range_publisher = Node(
        package="my_py_pkg",
        executable="range_publisher",
        name="range_publisher",
    )
    target_detector = Node(
        package="my_py_pkg",
        executable="target_detector",
        name="target_detector",
        parameters=[{"threshold": LaunchConfiguration("threshold")}],
    )
    return LaunchDescription([threshold, range_publisher, target_detector])
