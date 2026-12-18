import {debugLog} from "/scripts/interface/Debug.js"

// Foundry adds a waypoint to a token's move with Ctrl+click, which a finger that holds the token can't do. With "Tap to add waypoints"
// a tap of another finger adds one where the dragged token is now (see CanvasTouchPointerEventsManager).

// `owner` is the mouse interaction manager of a touch drag
export const isTokenDrag = owner => owner?.object instanceof foundry.canvas.placeables.Token

export function addDragWaypoint(owner) {
  const token = owner?.object
  const {origin, destination} = owner?.interactionData ?? {}
  if (!isTokenDrag(owner) || !token.ruler || !origin || !destination) {
    debugLog("no waypoint: not a token drag with a ruler")
    return
  }
  // Where the token's center is now: where it started, moved as far as the finger has (snapped like the drag, see SnapToGridTool).
  // (Foundry drops a waypoint that is the same as the last one)
  const start = token._getDragOrigin()
  token._addDragWaypoint({x: start.x + destination.x - origin.x, y: start.y + destination.y - origin.y}, {snap: true})
  debugLog("waypoint added")
}
