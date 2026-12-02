# Sentinel-R Field Guide

This is a small, static learning site. Chapter copy, preparation steps, course
lesson IDs, math notes and references, and build checkpoints are in content.json;
diagram labels, values and simulation settings are in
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

- Edit chapter explanations, terminology, preparation paths, project steps,
  further reading and quizzes in content.json. Each ordered preparation step
  should explain why the concept comes first, describe its math, give a small
  pencil exercise, state what the ROS2Lab lessons teach, name the Sentinel-R
  package/component that uses it, and explain what each companion resource is
  for. Add a step-by-step `workedCheck` that a reader reveals only after trying
  the exercise. Keep ROS implementation docs after the theory resources.
- Give each chapter concrete `evidence` to save and `debugChecks` that start
  from observable symptoms. Keep both aligned with the chapter's build steps
  and exit condition.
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

Each expandable chapter follows concept → math → hand exercise → worked
self-check → course lesson → Sentinel-R component → saved evidence → course
resume. Each build checkpoint includes first troubleshooting checks. The
configured project stack is ROS 2 Jazzy with Gazebo Harmonic in the
`sentinel-ros2-jazzy` Distrobox. Prefer Jazzy documentation and check video
commands against that stack; do not mix package names or instructions from
other ROS distributions.
