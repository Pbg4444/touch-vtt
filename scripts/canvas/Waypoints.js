import {debugLog} from "/scripts/interface/Debug.js"
import {getSetting, DOUBLE_TAP_DISTANCE} from "/scripts/settings/TouchSettings.js"

// Foundry adds a waypoint to a token's move with Ctrl+click and takes the last one away with a right click, which a finger that holds
// the token can't do. With "Tap to add waypoints" a tap of another finger adds one where the dragged token is now, and a double tap
// takes the last one away (see CanvasTouchPointerEventsManager).

const DOUBLE_TAP_MS = 400

let lastTap = null // {owner, x, y, time, added}

// `owner` is the mouse interaction manager of a touch drag
export const isTokenDrag = owner => owner?.object instanceof foundry.canvas.placeables.Token

// What Foundry knows of the drag of this token: its destination is where its preview is (snapped like the drag)
const dragContext = (token, owner) =>
  Object.values(owner.interactionData.contexts ?? {}).find(context => context.token?.document === token.document)

const waypointCount = owner => Object.values(owner.interactionData.contexts ?? {})[0]?.waypoints.length ?? 0

// A tap of another finger at a point of the screen
export function tapWaypoint(owner, x, y, time) {
  const token = owner?.object
  if (!isTokenDrag(owner) || !token.ruler || !dragContext(token, owner)?.destination) {
    debugLog("no waypoint: not a token drag with a ruler")
    return
  }
  const double =
    lastTap?.owner === owner &&
    time - lastTap.time < DOUBLE_TAP_MS &&
    Math.hypot(x - lastTap.x, y - lastTap.y) <= getSetting(DOUBLE_TAP_DISTANCE)
  if (double) {
    // The first tap of the two added a waypoint: that one goes, and the one before it
    const remove = lastTap.added ? 2 : 1
    lastTap = null
    for (let i = 0; i < remove; i++) removeWaypoint(token, owner)
    return
  }
  const before = waypointCount(owner)
  addWaypoint(token, owner)
  lastTap = {owner, x, y, time, added: waypointCount(owner) > before}
}

// Right where the token's preview is: the finger itself may be over the next square already. (Snapping it again leaves it where it is,
// and Foundry drops a waypoint that is the same as the last one)
function addWaypoint(token, owner) {
  token._addDragWaypoint(token.document.getCenterPoint(dragContext(token, owner).destination), {snap: true})
  debugLog("waypoint added")
}

// (Without waypoints Foundry would cancel the whole move)
function removeWaypoint(token, owner) {
  if (waypointCount(owner) === 0) return
  token._removeDragWaypoint()
  debugLog("waypoint removed")
}
