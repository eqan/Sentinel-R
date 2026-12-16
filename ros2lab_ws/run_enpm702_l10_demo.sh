#!/usr/bin/env bash
set -eo pipefail

CONTAINER="sentinel-ros2-jazzy"
WORKSPACE="/home/e/ros2lab_ws"
ACTION="${1:-start}"

if [[ ! -x /usr/bin/distrobox ]]; then
  echo "Error: /usr/bin/distrobox was not found on the host."
  exit 1
fi

ENPM702_ACTION="$ACTION" /usr/bin/distrobox enter "$CONTAINER" -- bash -lc '
set -eo pipefail

unset AMENT_PREFIX_PATH COLCON_PREFIX_PATH CMAKE_PREFIX_PATH
source /opt/ros/jazzy/setup.bash
cd /home/e/ros2lab_ws

publisher_pid=/tmp/enpm702_minimal_publisher.pid
subscriber_pid=/tmp/enpm702_minimal_subscriber.pid
minimal_node_pid=/tmp/enpm702_minimal_node.pid
publisher_log=/tmp/enpm702_minimal_publisher.log
subscriber_log=/tmp/enpm702_minimal_subscriber.log
minimal_node_log=/tmp/enpm702_minimal_node.log
publisher_bin=/home/e/ros2lab_ws/install/enpm702_l10_demo/lib/enpm702_l10_demo/minimal_publisher
subscriber_bin=/home/e/ros2lab_ws/install/enpm702_l10_demo/lib/enpm702_l10_demo/minimal_subscriber
minimal_node_bin=/home/e/ros2lab_ws/install/enpm702_l10_demo/lib/enpm702_l10_demo/minimal_node

node_running() {
  local pid_file="$1"
  local pid
  [[ -f "$pid_file" ]] || return 1
  pid=$(<"$pid_file")
  kill -0 "$pid" 2>/dev/null
}

stop_nodes() {
  for pid_file in "$publisher_pid" "$subscriber_pid" "$minimal_node_pid"; do
    if [[ -f "$pid_file" ]]; then
      pid=$(<"$pid_file")
      kill "$pid" 2>/dev/null || true
      rm -f "$pid_file"
    fi
  done
}

status() {
  echo "--- nodes ---"
  ros2 node list || true
  echo "--- minimal node ---"
  if node_running "$minimal_node_pid"; then
    echo "minimal_node is running"
  else
    echo "minimal_node is not running"
  fi
  echo "--- chatter ---"
  ros2 topic info /chatter 2>/dev/null || echo "/chatter is not active"
}

case "${ENPM702_ACTION:-start}" in
  stop)
    stop_nodes
    echo "ENPM702 publisher and subscriber stopped."
    ;;

  status)
    source /home/e/ros2lab_ws/install/setup.bash
    status
    ;;

  start)
    colcon build --packages-select enpm702_l10_demo
    source /home/e/ros2lab_ws/install/setup.bash

    if ! node_running "$publisher_pid"; then
      nohup "$publisher_bin" >"$publisher_log" 2>&1 &
      echo $! >"$publisher_pid"
    fi

    if ! node_running "$subscriber_pid"; then
      nohup "$subscriber_bin" >"$subscriber_log" 2>&1 &
      echo $! >"$subscriber_pid"
    fi

    if ! node_running "$minimal_node_pid"; then
      nohup "$minimal_node_bin" >"$minimal_node_log" 2>&1 &
      echo $! >"$minimal_node_pid"
    fi

    sleep 2
    status
    echo
    echo "Subscriber log: $subscriber_log"
    echo "Minimal node log: $minimal_node_log"
    echo "Stop with: ./run_enpm702_l10_demo.sh stop"
    ;;

  *)
    echo "Usage: $0 [start|status|stop]"
    exit 2
    ;;
esac
'
