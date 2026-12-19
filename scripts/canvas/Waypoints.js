import {debugLog} from "/scripts/interface/Debug.js"
import {getSetting, DOUBLE_TAP_DISTANCE, DOUBLE_TAP_TIME, WAYPOINT_TAP} from "/scripts/settings/TouchSettings.js"

// "Tap to add waypoints": while a finger drags a token, a tap of another finger adds a waypoint where the token is and a double tap
// removes the last one, as Ctrl+click and right click do with a mouse. (CanvasTouchPointerEventsManager keeps those fingers from
// Foundry and passes their taps here.)

let lastTap = null // {owner, x, y, time, added}

// Does the touch drag of this mouse interaction manager take waypoint taps?
export const takesWaypointTaps = owner => getSetting(WAYPOINT_TAP) && owner?.object instanceof foundry.canvas.placeables.Token

// Foundry's state of the token's move: its destination is where the token's preview is
function dragOf(owner) {
  const token = owner.object
  const context = Object.values(owner.interactionData.contexts ?? {}).find(context => context.token?.document === token.document)
  return token.ruler && context?.destination ? {token, context} : null
}

// `tap` is {x, y, time} of a tap of another finger on the screen
export function tapWaypoint(owner, tap) {
  const drag = dragOf(owner)
  if (!drag) return
  const double =
    lastTap?.owner === owner &&
    tap.time - lastTap.time < getSetting(DOUBLE_TAP_TIME) &&
    Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) <= getSetting(DOUBLE_TAP_DISTANCE)
  if (double) {
    // (The first tap of the two added a waypoint too)
    const count = lastTap.added ? 2 : 1
    lastTap = null
    for (let i = 0; i < count; i++) removeWaypoint(drag)
  } else {
    lastTap = {owner, ...tap, added: addWaypoint(drag)}
  }
}

// Right where the preview is: the finger may be over the next square already. Snapped again it stays where it is. Returns false if
// Foundry dropped it for being the same as the last one.
function addWaypoint({token, context}) {
  const before = context.waypoints.length
  token._addDragWaypoint(token.document.getCenterPoint(context.destination), {snap: true})
  const added = context.waypoints.length > before
  debugLog(added ? "waypoint added" : "waypoint not added: the token is where the last one is")
  return added
}

// (Without waypoints Foundry would cancel the whole move)
function removeWaypoint({token, context}) {
  if (context.waypoints.length === 0) return
  token._removeDragWaypoint()
  debugLog("waypoint removed")
}
