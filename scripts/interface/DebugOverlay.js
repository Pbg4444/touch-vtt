import {MODULE_DISPLAY_NAME, BUILD_TAG} from "/scripts/ModuleConstants.js"
import {getSetting, CORE_FUNCTIONALITY, DEBUG_MODE_SETTING, DEBUG_OVERLAY_SETTING} from "/scripts/settings/TouchSettings.js"

// With "Enable Debug Mode" on, the debug messages are also shown in a small overlay at the bottom of the screen (unless that
// is switched off), because there is no developer console on a phone or tablet. The overlay never receives touches.

const MAX_LINES = 14
const lines = []
let box = null
let statusProvider = null

// Only with the module on, and debug mode on
function enabled() {
  try {
    return !!getSetting(CORE_FUNCTIONALITY) && !!getSetting(DEBUG_MODE_SETTING)
  } catch {
    return false // settings are not registered yet
  }
}

function overlayEnabled() {
  try {
    return !!getSetting(DEBUG_OVERLAY_SETTING)
  } catch {
    return false
  }
}

function render() {
  if (!document.body) return
  if (!box) {
    box = document.createElement("div")
    box.id = "touch-vtt-debug-overlay"
    box.style.cssText =
      "position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:hidden;z-index:2147483000;" +
      "pointer-events:none;touch-action:none;user-select:none;margin:0;padding:4px 6px;font:11px/1.25 monospace;" +
      "color:#7CFC8A;background:rgba(0,0,0,.72);white-space:pre-wrap;word-break:break-all"
    document.body.append(box)
  }
  let status = ""
  try {
    status = statusProvider ? statusProvider() : ""
  } catch (e) {
    status = "(status failed: " + e.message + ")"
  }
  box.textContent = MODULE_DISPLAY_NAME + " " + BUILD_TAG + (status ? "\n" + status : "") + "\n" + lines.join("\n")
}

export function setDebugStatusProvider(fn) {
  statusProvider = fn
}

export function debugLog(message) {
  if (!enabled()) return
  console.log(MODULE_DISPLAY_NAME + ": " + message)
  if (!overlayEnabled()) return
  lines.push(message)
  while (lines.length > MAX_LINES) lines.shift()
  render()
}

// Registered at module load: logs every finger going down / up / being cancelled (before anything can stop the event), and any error
export function initDebugOverlay() {
  const describe = t => {
    if (!t || !t.tagName) return "?"
    return t.tagName.toLowerCase() + (t.id ? "#" + t.id : "")
  }
  ;["pointerdown", "pointerup", "pointercancel"].forEach(type => {
    window.addEventListener(
      type,
      evt => {
        if (!enabled() || !evt.isTrusted || evt.pointerType !== "touch") return
        debugLog(
          type.replace("pointer", "") +
            " #" +
            evt.pointerId +
            (evt.isPrimary ? " (primary)" : "") +
            " on " +
            describe(evt.target) +
            " at " +
            Math.round(evt.clientX) +
            "," +
            Math.round(evt.clientY),
        )
      },
      {capture: true, passive: true},
    )
  })
  window.addEventListener("error", evt => {
    if (enabled())
      debugLog(
        "ERROR " +
          evt.message +
          " @ " +
          String(evt.filename || "")
            .split("/")
            .pop() +
          ":" +
          evt.lineno,
      )
  })
  window.addEventListener("unhandledrejection", evt => {
    if (enabled()) debugLog("ERROR (promise) " + (evt.reason?.message ?? evt.reason))
  })
}

// Shows the overlay (if enabled) once the settings are available
export function showDebugOverlay() {
  debugLog("started")
}
