import {addSceneControlButton} from "../foundryvtt/FoundryUtils"
import {debugLog} from "../logic/DebugOverlay.js"
import {wrapMethod} from "../utils/Injection.js"

let isActive = true

// A token is being dragged with a finger while snapping is off. Foundry takes the snapping from the shift key, and reads that key in
// more than one place (the event that moves the token, the original event, the keyboard manager): all of them must say the same, or the
// token jumps between where it is dragged and the nearest square.
let dragging = false
let draggingTimer = null

export function installSnapToGrid(menuStructure) {
  addSceneControlButton(menuStructure, "tokens", {
    name: "snap",
    title: "Snap Tokens to Grid",
    icon: "fas fa-border-all",
    toggle: true,
    active: isActive,
    onChange: (event, active) => { isActive = active }
  })
}

// Makes an event (and the native event under it) say that shift is held
function forceShift(event) {
  if (!event || typeof event !== "object") return
  event.shiftKey = true
  const natives = [event.nativeEvent, event.originalEvent, event.interactionData?.originalEvent, event.interactionData?.originalEvent?.nativeEvent]
  for (const native of natives) {
    if (!native || typeof native !== "object" || native.shiftKey === true) continue
    try {
      // (on a native event shiftKey is a getter that can't be assigned: the instance gets a value of its own)
      Object.defineProperty(native, "shiftKey", {value: true, configurable: true})
    } catch (e) {
      // an event that can't be changed stays as it is
    }
  }
}

// For the log: what Foundry is told about shift and where the planned path of a dragged token ends, as the token is dropped
function describeDrop(events) {
  const point = waypoint => waypoint ? `${Math.round(waypoint.x)},${Math.round(waypoint.y)}${waypoint.snapped ? " snapped" : ""}${waypoint.explicit ? " explicit" : ""}${waypoint.intermediate ? " intermediate" : ""}` : "none"
  try {
    const event = events[0]
    const shift = foundry.helpers?.interaction?.KeyboardManager?.MODIFIER_KEYS?.SHIFT ?? "Shift"
    const flags = `shift: event ${event?.shiftKey}, original ${event?.interactionData?.originalEvent?.shiftKey}, keyboard ${game.keyboard.isModifierActive(shift)}`
    const contexts = Object.values(event?.interactionData?.contexts ?? {})
    const paths = contexts.map(context => {
      const path = context.foundPath ?? []
      return `path of ${path.length}: ${path.slice(-3).map(point).join(" > ")}`
    })
    debugLog(`snap off, drop: ${flags}; ${paths.join("; ") || "no path"}`)
  } catch (e) {
    debugLog("snap off, drop: could not be described (" + e.message + ")")
  }
}

// For the log, while a token is dragged: whether the planned movement is snapped (every so many moves, to not fill the log)
let moves = 0
function describeMove(events) {
  try {
    const event = events[0]
    const shift = foundry.helpers?.interaction?.KeyboardManager?.MODIFIER_KEYS?.SHIFT ?? "Shift"
    const flags = `shift: event ${event?.shiftKey}, keyboard ${game.keyboard.isModifierActive(shift)}`
    const contexts = Object.values(event?.interactionData?.contexts ?? {}).map(context => {
      const last = context.foundPath?.at?.(-1)
      return `destination snapped ${context.destination?.snapped}, searching ${context.searching}, found ${context.foundPath?.length ?? 0}` +
        (last ? `, last ${Math.round(last.x)},${Math.round(last.y)}${last.snapped ? " snapped" : ""}` : "")
    })
    debugLog(`snap off, move: ${flags}; ${contexts.join("; ") || "no context"}`)
  } catch (e) {
    debugLog("snap off, move: could not be described (" + e.message + ")")
  }
}

// Whatever asks for the movement path of a token while it is dragged without snapping gets a free destination: the search for the path
// (it runs a moment after the move that asked for it, and its result moves the dragged token) must not snap it to the grid again.
export function installSnapSuppression() {
  try {
    wrapMethod("foundry.canvas.placeables.Token.prototype.findMovementPath", function (wrapped, waypoints, ...rest) {
      if (dragging && !isActive && Array.isArray(waypoints)) {
        waypoints = waypoints.map(waypoint => waypoint && typeof waypoint === "object" ? {...waypoint, snapped: false} : waypoint)
      }
      return wrapped.call(this, waypoints, ...rest)
    })
  } catch (e) {
    console.warn("TouchVTT: dragging tokens without snapping can't be made free of snapping in the path search", e)
  }
}

export function callbackForSnapToGrid(event, events) {
  if (!event.startsWith("dragLeft") || isActive) return
  if (event === "dragLeftMove" && canvas.tokens?.active && moves++ % 12 === 0) describeMove(events)
  if (event === "dragLeftStart") moves = 0
  if (event === "dragLeftDrop" && canvas.tokens?.active) describeDrop(events)
  if (event === "dragLeftStart" && canvas.tokens?.active) {
    clearTimeout(draggingTimer)
    dragging = true
  }
  events.forEach(forceShift)
  if (event === "dragLeftDrop" || event === "dragLeftCancel") {
    // The drop is worked out after this callback has returned: shift stays held for a moment
    clearTimeout(draggingTimer)
    draggingTimer = setTimeout(() => { dragging = false }, 500)
  }
}

// Foundry asks the keyboard manager too (see isModifierActive in touch-vtt.js)
export function snapShiftActive(modifier) {
  const shift = foundry.helpers?.interaction?.KeyboardManager?.MODIFIER_KEYS?.SHIFT ?? "Shift"
  return dragging && !isActive && (modifier === shift || modifier === "SHIFT")
}
