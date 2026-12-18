import {getSetting, CORE_FUNCTIONALITY, DEBUG_MODE_SETTING, DEBUG_OVERLAY_SETTING} from "/scripts/settings/TouchSettings.js"

// Debug mode also shows the log at the bottom of the screen (a tablet has no console). The overlay never receives touches.

const MAX_LINES = 14
const lines = []
let box = null
let statusProvider = null

// (The listeners are there before `game` and the settings: nothing is logged until "ready")
function enabled() {
  return globalThis.game?.ready && getSetting(CORE_FUNCTIONALITY) && getSetting(DEBUG_MODE_SETTING)
}

function render() {
  if (!box) {
    box = document.createElement("div")
    box.id = "touch-vtt-debug-overlay"
    box.style.cssText =
      "position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:hidden;z-index:2147483000;" +
      "pointer-events:none;touch-action:none;user-select:none;margin:0;padding:4px 6px;font:11px/1.25 monospace;" +
      "color:#7CFC8A;background:rgba(0,0,0,.72);white-space:pre-wrap;word-break:break-all"
    document.body.append(box)
  }
  const status = statusProvider?.() ?? ""
  box.textContent = MODULE_DISPLAY_NAME + " " + BUILD_VERSION + (status ? "\n" + status : "") + "\n" + lines.join("\n")
}

export function setDebugStatusProvider(fn) {
  statusProvider = fn
}

export function debugLog(message) {
  if (!enabled()) return
  console.log(MODULE_DISPLAY_NAME + ": " + message)
  if (!getSetting(DEBUG_OVERLAY_SETTING)) return
  lines.push(message)
  while (lines.length > MAX_LINES) lines.shift()
  render()
}

// Registered at module load: logs every finger going down / up / being cancelled (before anything can stop the event), and any error
export function initDebugOverlay() {
  const describe = t => (t.tagName?.toLowerCase() ?? "?") + (t.id ? "#" + t.id : "")
  ;["pointerdown", "pointerup", "pointercancel"].forEach(type => {
    window.addEventListener(
      type,
      evt => {
        if (!enabled() || !evt.isTrusted || evt.pointerType !== "touch") return
        const where = `${describe(evt.target)} at ${Math.round(evt.clientX)},${Math.round(evt.clientY)}`
        debugLog(`${type.replace("pointer", "")} #${evt.pointerId}${evt.isPrimary ? " (primary)" : ""} on ${where}`)
      },
      {capture: true, passive: true},
    )
  })
  window.addEventListener("error", evt => {
    if (enabled()) debugLog(`ERROR ${evt.message} @ ${String(evt.filename).split("/").pop()}:${evt.lineno}`)
  })
  window.addEventListener("unhandledrejection", evt => {
    if (enabled()) debugLog("ERROR (promise) " + (evt.reason?.message ?? evt.reason))
  })
}

// Shows the overlay (if enabled) once the settings are available
export function showDebugOverlay() {
  debugLog("started")
}
