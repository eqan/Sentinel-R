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
            "py_test = my_py_pkg.my_first_node:main",
        ],
    },
)
