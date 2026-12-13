import {addSceneControlButton} from "../foundryvtt/FoundryUtils"
import {debugLog} from "../logic/DebugOverlay.js"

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

export function callbackForSnapToGrid(event, events) {
  if (!event.startsWith("dragLeft") || isActive) return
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
