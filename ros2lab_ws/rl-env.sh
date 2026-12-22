# Source this inside the sentinel-ros2-jazzy container to get ROS 2 Jazzy
# plus this workspace on your path:  source rl-env.sh
# (The `rl` script does this for you.)

RL_WS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Drop leftovers from any other workspace so only this one is used.
unset AMENT_PREFIX_PATH COLCON_PREFIX_PATH CMAKE_PREFIX_PATH \
      AMENT_CURRENT_PREFIX COLCON_CURRENT_PREFIX

source /opt/ros/jazzy/setup.bash
if [ -f "$RL_WS/install/setup.bash" ]; then
  source "$RL_WS/install/setup.bash"
else
  echo "rl: workspace not built yet; run: rl build" >&2
fi
cd "$RL_WS" || true
