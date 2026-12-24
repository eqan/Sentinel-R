from glob import glob

from setuptools import find_packages, setup

package_name = 'my_py_pkg'

setup(
    name=package_name,
    version='0.0.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        # Install every launch file so `ros2 launch my_py_pkg ...` finds it.
        ('share/' + package_name + '/launch', glob('launch/*.py')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='student',
    maintainer_email='student@todo.todo',
    description='TODO: Package description',
    license='TODO: License declaration',
    extras_require={
        'test': [
            'pytest',
        ],
    },
    entry_points={
        'console_scripts': [
            # "<command> = <module>:<function>", run with `ros2 run my_py_pkg`
            "round_up_controller = my_py_pkg.round_up_controller:main",
            "turtle_spawner = my_py_pkg.turtle_spawner:main",
            "range_publisher = my_py_pkg.range_publisher:main",
            "target_detector = my_py_pkg.target_detector:main",
            "py_test = my_py_pkg.my_first_node:main",
        ],
    },
)
