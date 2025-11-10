# Seesaw Simulation (pure JS)



## Goal
A playground seesaw simulation in pure JavaScript. Clicking the plank drops a random 1–10 kg object at the clicked spot. The seesaw tilts based on torque calculations and animates smoothly.

## How it works
- Click the plank to drop a weight (1–10 kg).
- Each object stores `{weight, distance}` where `distance` is the signed distance along the plank from the pivot (center).
- Torques:
  - `leftTorque = sum(weight * abs(distance))` for objects on the left
  - `rightTorque = sum(weight * abs(distance))` for objects on the right
- Target angle: `angle = clamp((rightTorque - leftTorque) / 10, -30, 30)`
- The plank moves smoothly using a simple spring-damper (physics-like) integrator toward the target angle.
- State (objects) is saved in `localStorage` so refreshing the page restores the scenario.

## Files
- `index.html` — markup and UI
- `style.css` — styles
- `script.js` — all logic: click handling, torque calculations, animation loop, persistence

## Design choices & trade-offs
- Distances are measured in pixels rather than physical meters. This keeps the mapping simple and deterministic given a fixed plank pixel length (400px).
- A spring-damper model was used for motion to make the tilt feel organic and continuous (instead of instant CSS transitions).
- The torque-to-angle scaling uses the provided formula; changing `ANGLE_SCALE` in `script.js` controls sensitivity.
- Accessibility: the plank has an ARIA label but the objects are mainly visual; further keyboard/assistive support can be added.
- No third-party libs are used (requirement).

## What I would add with more time
- Drag-to-move objects after placing them.
- Proper physical units (meters) and a scale ruler.
- Undo stack and replay.
- Sounds and small particle effects when heavy weights land.
- Export/import scenario JSON.


## How to run locally
Just open `index.html` in a browser.

## License
MIT
