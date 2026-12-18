import {addSceneControlButton} from "/scripts/foundry/SceneControls.js"

// Foundry adds a waypoint to a token's move with Ctrl+click, which a finger that holds the token can't do. Here a waypoint is added
// where the dragged token is now: by a tap of another finger on the canvas (see CanvasTouchPointerEventsManager), or by a button in
// the token controls.

export const WAYPOINT_TOOL = "touchWaypoint"

// `owner` is the mouse interaction manager of the touch drag. (Foundry drops a waypoint that is the same as the last one)
export function addDragWaypoint(owner) {
  const token = owner?.object
  if (!(token instanceof foundry.canvas.placeables.Token) || !token.ruler) return
  const {origin, destination} = owner.interactionData
  if (!origin || !destination) return
  // Where the token's center is now: where it started, moved as far as the finger has (snapped like the drag, see SnapToGridTool)
  const start = token._getDragOrigin()
  token._addDragWaypoint({x: start.x + destination.x - origin.x, y: start.y + destination.y - origin.y}, {snap: true})
}

// Below the snap button. getOwner() gives the mouse interaction manager of the touch drag, if there is one.
export function installWaypointButton(menuStructure, getOwner) {
  addSceneControlButton(menuStructure, "tokens", {
    name: WAYPOINT_TOOL,
    title: "Add a waypoint (while a token is dragged)",
    icon: "fa-solid fa-location-dot",
    button: true,
    onChange: () => addDragWaypoint(getOwner()),
  })
}

// A finger that is pressed on the button while another one drags gets no click from every browser: the press is enough
export function installWaypointPress(getOwner) {
  document.addEventListener(
    "pointerdown",
    event => {
      if (event.pointerType === "touch" && event.target.closest?.(`#scene-controls [data-tool="${WAYPOINT_TOOL}"]`)) {
        addDragWaypoint(getOwner())
      }
    },
    true,
  )
}
