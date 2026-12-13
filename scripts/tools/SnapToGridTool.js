import {addSceneControlButton} from "../foundryvtt/FoundryUtils"
import {debugLog} from "../logic/DebugOverlay.js"
import {wrapMethod} from "../utils/Injection.js"

let isActive = true

// A token is being dragged with a finger while snapping is off (from the start of the drag until a moment after the drop)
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

const snapIsOff = () => dragging && !isActive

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

// While a token is dragged, Foundry's Token works out the destination of every move in _updateDragDestination (and of every waypoint in
// _addDragWaypoint) from the single place _getDragWaypointPosition, with snap taken from the shift key of the event. Those are told not to snap,
// whatever the event says, so a move can't be snapped by a pointer event that has not been through callbackForSnapToGrid.
export function installSnapSuppression() {
  const token = "foundry.canvas.placeables.Token.prototype"
  const withoutSnap = (wrapped, index) => function (...args) {
    if (snapIsOff()) args[index] = {...(args[index] ?? {}), snap: false}
    return wrapped.apply(this, args)
  }
  const wrapSnapOption = (method, index) => {
    try {
      wrapMethod(`${token}.${method}`, function (wrapped, ...args) {
        return withoutSnap(wrapped, index).apply(this, args)
      })
    } catch (e) {
      console.warn(`TouchVTT: ${method} of the tokens can't be told not to snap`, e)
    }
  }
  wrapSnapOption("_updateDragDestination", 1)   // (point, {snap})
  wrapSnapOption("_addDragWaypoint", 1)         // (point, {snap})
  wrapSnapOption("_getDragWaypointPosition", 2) // (current, changes, {snap})
}

// For the log, while a token is dragged without snapping: a move after which the planned destination is snapped anyway
let lastOddMove = 0
let oddMoves = 0
function checkMove(events) {
  try {
    const odd = []
    for (const context of Object.values(events[0]?.interactionData?.contexts ?? {})) {
      if (context.destination?.snapped) odd.push(`destination ${Math.round(context.destination.x)},${Math.round(context.destination.y)} snapped`)
    }
    if (odd.length && oddMoves < 5 && Date.now() - lastOddMove > 600) {
      lastOddMove = Date.now()
      oddMoves++
      debugLog(`snap off, odd move: ${odd.join("; ")}`)
    }
  } catch (e) {
    // only a log
  }
}

export function callbackForSnapToGrid(event, events) {
  if (!event.startsWith("dragLeft") || isActive) return
  if (event === "dragLeftStart") oddMoves = 0
  if (event === "dragLeftStart" && canvas.tokens?.active) {
    clearTimeout(draggingTimer)
    dragging = true
  }
  if (event === "dragLeftMove" && dragging) checkMove(events)
  events.forEach(forceShift)
  if (event === "dragLeftDrop" || event === "dragLeftCancel") {
    // The drop is worked out after this callback has returned: snapping stays off for a moment
    clearTimeout(draggingTimer)
    draggingTimer = setTimeout(() => { dragging = false }, 500)
  }
}

// Foundry asks the keyboard manager too (see isModifierActive in touch-vtt.js)
export function snapShiftActive(modifier) {
  const shift = foundry.helpers?.interaction?.KeyboardManager?.MODIFIER_KEYS?.SHIFT ?? "Shift"
  return snapIsOff() && (modifier === shift || modifier === "SHIFT")
}
