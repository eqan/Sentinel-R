# Sentinel-R Field Guide

This is a small, static learning site. Chapter copy and build checkpoints are in
content.json; diagram labels, values and simulation settings are in
diagrams.json. app.js contains the renderers and interactions, while
styles.css controls the presentation.

## Run locally

From the Sentinel-R project root, start a static HTTP server:

~~~sh
python3 -m http.server 8000 --directory docs
~~~

Open http://localhost:8000. A local server is needed because browsers block
the page from fetching its JSON data files when opened directly as file://.

## Edit the book

- Edit chapter explanations, terminology, project steps, further reading and
  quizzes in content.json.
- Edit diagram data in diagrams.json. The type field selects a renderer in
  app.js; the rest of that object supplies labels and values to the renderer.
- Keep each chapter slug in content.json equal to its key in diagrams.json.
- Keep quiz answer as the zero-based index of its correct option.
- Equations are text strings and support Unicode symbols. The site escapes
  content before inserting it into the page.

The interactive wheel demo uses ideal differential-drive kinematics. It does
not simulate wheel slip, motor dynamics or PID. The sample sensor plot and
inspection scores are teaching illustrations, not measurements from a robot.
The occupancy-map halo uses a simple cell-distance rule to explain inflation;
it is not Nav2's cost function.

The 3D robot model is intentionally simplified. Three.js is loaded from a
CDN; if it cannot load or WebGL is unavailable, a simple HTML illustration is
shown instead.

The current guide targets ROS 2 Lyrical Luth and Gazebo Jetty on Ubuntu 26.04.
The ROS core links use the maintained official ROS 2 documentation source on
GitHub because the public tutorial URL layout has recently changed and
versioned Lyrical tutorial paths are not consistently published yet. Read the
tutorial concepts there, but install and run packages for your chosen
distribution. ROS 2 Jazzy with Gazebo Harmonic remains the compatible path for
Ubuntu 24.04; do not mix commands or package names between the two distributions.
